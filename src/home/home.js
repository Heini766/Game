import domrender from "../main.js";

const home = await domrender.newPage('home')

home.make('link', {rel: 'icon', type: 'image/x-icon' , href: './favicon.png'}).place('head')
home.make('link', {rel: 'stylesheet', href: './src/home/styles.css'}).place('head')
home.make('script', {defer: '', src: './src/home/script.js', type: 'module'}).place('head')

home.make('section', {id: 'mainSection', class: 'main-section'}).place('body')
.add(home.make('button', {id: 'startBtn', class: 'btn start'}).content('start'))

home.get('startBtn').on('click', () => {

const { home } = document
import('../game.js')
.then(v => { new v.default(); home.get('startBtn').remove() })
    
})

export default home