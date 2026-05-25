class Game {

orbs = new Map()
#orbSpawnCount = 0

constructor() {
    const { home } = document
    document.game = this

    this.size = [500, 500]
    this.display = home.make('svg', {id: 'display', class: 'display', viewBox: `0 0 ${this.size[0]} ${this.size[1]}`})
    this.timeDisplay = home.make('div', {id: 'timerContainer', class: 'timer-container'})
    .add(home.make('h2', {id: 'time', class: 'time'}).content('0.00'))
    .add(home.make('h2', {id: 'timerUnits', class: 'timer-units'}).content('s'))
    this.collectionCounter = home.make('text', {id: 'collectionCounter', class: 'collection-counter', style: `transform: translate(0px, ${this.size[1]}px)`})
    this.hero = new Hero()
    this.start('mainSection')
}

start(container) {
    const { home, domrender } = document
    const { createTimer, utils, animate } = anime

    this.completedTime = false
    this.collectionCounter.content('0')
    
    this.timeDisplay.place(container)
    this.display.place(container)
    this.collectionCounter.place('display')
    this.hero.spawn()

    this.#spawnOrb()

    this.timer = createTimer({
        duration: 30000,
        onUpdate: timer => { 
        this.time = utils.roundPad(timer.currentTime/1000, 1)
        home.get('time').content(`${this.time}`)
        }
    })
    this.timer.then(() => {
        if (!this.completedTime) this.completedTime = 30.0
        home.get('time').content(`${this.completedTime}`)
        this.hero.deSpawn()

        domrender.request('resetBtn').then(btn => {
            btn[0].place('mainSection')
            btn[0].node.disabled = true
            utils.set('#resetBtn', {opacity: 0})
            animate('#resetBtn', {
                delay: 1000, opacity: 1, duration: 3000, ease: 'linear'
            }).then(() => btn[0].node.disabled = false)
        })
    })
}

#spawnOrb() {
    if (this.completedTime) return
    
    const { home } = document
    const { utils } = anime
    
    const newOrb = new Orb()
    this.#orbSpawnCount ++
    const id = `orb_${this.#orbSpawnCount}`
    this.orbs.set(id, newOrb)
    newOrb.spawn().then(orb => {
        orb.deSpawn()
        if (this.hero.collectOrb(orb)) {
            this.completedTime = this.time
            this.timer.complete()
        }
    }).catch(orb => {
        orb.deSpawn()
    })
    .finally(() => {this.orbs.delete(id); this.#spawnOrb()})
}
    
}

class Hero {

speed = 80

collectCount = 0
orbCollection = new Map()

constructor() {
    const { home, game } = document
    const { utils, createAnimatable } = anime

    this.size = [50, 50]
    this.node = home.make('g', {id: 'heroG', class: 'hero-g'})
    .add(home.make('rect', {id: 'hero', class: 'hero', width: this.size[0], height: this.size[1]}))
    .add(home.make('g', {id: 'heroEyes'}))
    home.get('heroEyes').add([home.make('circle', {id: 'eyeRight', class: 'eye', r: this.size[1] * .1, cx: -this.size[1] * .15}), home.make('circle', {id: 'eyeLeft', class: 'eye', r: this.size[1] * .1, cx: this.size[1] * .15})])
    utils.set(home.get('heroG').node, {x: game.size[0]/2, y: game.size[1]/2})
    utils.set(home.get('hero').node, {x: -this.size[0]/2, y: -this.size[1]/2})

    this.ani = createAnimatable(home.get('heroG').node, {
        x: {duration: 200, modifier: x => utils.clamp(x, this.size[0]/2, game.size[0] - this.size[0]/2) },
        y: {duration: 200, modifier: y => utils.clamp(y, this.size[1]/2, game.size[1] - this.size[1]/2) },
    })
    this.aniEyes = createAnimatable(home.get('heroEyes').node, {x: 150, y: 150, ease: 'outSine'})
}

_moves = {
    w: hero => {
        const { ani, aniEyes } = hero
        ani.y(ani.y() - this.speed)
        aniEyes.y(-hero.size[1] * .15); aniEyes.x(0)
    },
    a: hero => {
        const { ani, aniEyes } = hero
        ani.x(ani.x() - this.speed)
        aniEyes.x(-hero.size[0] * .15); aniEyes.y(0)
    },
    s: hero => {
        const { ani, aniEyes } = hero
        ani.y(ani.y() + this.speed)
        aniEyes.y(hero.size[1] * .15); aniEyes.x(0)
    },
    d: hero => {
        const { ani, aniEyes } = hero
        ani.x(ani.x() + this.speed)
        aniEyes.x(hero.size[0] * .15); aniEyes.y(0)
    },
}

#moveFunc(e) {
    const { hero } = document.game
    const { _moves } = hero
    if (!_moves[e.key]) return
    _moves[e.key](hero)
}

spawn() {
    const { game } = document
    
    this.ani.x(game.size[0]/2)
    this.ani.y(game.size[1]/2)
    this.node.place('display')
    document.body.addEventListener('keydown', this.#moveFunc)
}

deSpawn() {
    this.node.remove('display')
    this.orbCollection = new Map()
    document.body.removeEventListener('keydown', this.#moveFunc)
}

collectOrb(orb) {
    const { home } = document
    const { animate } = anime
    const [body] = Array.from(this.node.childElements.values())
    
    this.collectCount ++
    this.orbCollection.set(`Orb_${this.collectCount}`, orb)
    home.get('collectionCounter').content(`${this.orbCollection.size}`)
    if (this.orbCollection.size === 10) return true
    if (this.scaleAni && !this.scaleAni.completed) return
    this.scaleAni = animate(body.node, {
        scale: .8, alternate: true, loop: 1, duration: 100, ease: 'inOutSine'
    })
}

getPos() {
    return [this.ani.x(), this.ani.y()]
}
    
}

class Orb {

constructor() {
    const { home, game } = document

    this.size  = 30
    this.node = home.make('g', {id: 'orbG', style: `transform: translate(${game.size[0]/2}px, ${game.size[1]/2}px)`})
    .add(home.make('circle', {id: 'orb', class: 'orb', r: this.size/2}))

    this.curve = this.#genPath()
}

async spawn() {
    const { hero } = document.game
    const { animate, utils } = anime
    const [child] = Array.from(this.node.childElements.values())
    return this.curve.then(path => {
        this.node.place('display')

        return new Promise((res, rej) => {
            animate([{t: 0}, child.node], {
                ease: 'linear', duration: 5000,
                keyframes: {
                    '0%': {opacity: 0}, '10%': {opacity: 1}, '50%': {opacity: 1}, '100%': {opacity: 0}
                },
                t: 1,
                onUpdate: ani => {
                    const [target] = ani.targets
                    const { t } = target
                    const [newPos, heroPos] = [path.get(t), hero.getPos()];
                    if (euclideanDistance([newPos.x, newPos.y], heroPos) <= hero.size[0]/2) {
                        ani.revert()
                        res(this)
                    }
                    utils.set(this.node.node, {x: newPos.x, y: newPos.y})
                },
            }).then(() => rej(this))
        })
    })
}

deSpawn() {
    const { home } = document
    home.delete(this.node)
}

#genPath() {
    const { game } = document
    const [start, tangent, end] = [this.#getRPos(1), this.#getRPos(3), this.#getRPos(1)]

    return new Promise((res, rej) => {

        import('./bezier/bezier.js')
        .then(v => {
            const { Bezier } = v
            res(new Bezier(start[0], start[1], tangent[0], tangent[1], end[0], end[1]))
        })
        .catch(err => rej(err))
    })
}

#getRPos(decimals) {
    const { game } = document
    const des = decimals ? 10 ** decimals : 100
    
    return [Math.round(Math.random() * game.size[0] * des)/ des, Math.round(Math.random() * game.size[1] * des)/ des]
}
    
}

// utilities

export function euclideanDistance(pointA, pointB) {
    const deltaX = pointB[0] - pointA[0]
    const deltaY = pointB[1] - pointA[1]

    return Math.hypot(deltaX, deltaY)
}

export default Game