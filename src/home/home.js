import domrender from "../main.js";

const home = await domrender.newPage('home')

home.make('link', {rel: 'icon', type: 'image/x-icon' , href: './favicon.png'}).place('head')
home.make('link', {rel: 'stylesheet', href: './src/home/styles.css'}).place('head')
home.make('script', {defer: '', src: './src/home/script.js', type: 'module'}).place('head')

home.make('section', {id: 'mainSection', class: 'main-section'}).place('body')
.add(home.make('button', {id: 'startBtn', class: 'btn start'}).content('start'))

home.make('button', {id: 'resetBtn', class: 'btn reset'}).content('Reset')
home.get('resetBtn').on('click', () => {
    const { home } = document
    
    document.game.start()
    home.get('resetBtn').remove()
})

home.get('startBtn').on('click', () => {

const { home } = document
import('../game.js')
.then(v => {
    new v.default();
    home.get('startBtn').remove()
})
    
})

export default home