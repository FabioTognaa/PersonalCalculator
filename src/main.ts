import './style.css'
import { MODES, type Mode } from './modes/index.ts'
import { h, store } from './ui/dom.ts'

const app = document.getElementById('app')!
const name = h('h1')
const head = h('div', { class: 'head' })
const menuBtn = h('button', { class: 'menu', 'aria-label': 'Modalità', 'aria-expanded': 'false', onclick: () => toggle() }, '⠿')
const page = h('main')
const grid = h('nav', { class: 'grid', 'aria-label': 'Modalità', hidden: true })
app.append(h('header', {}, menuBtn, name, head), page, grid)

let current: Mode = MODES[0]
let cleanup: void | (() => void)

function open(m: Mode) {
  cleanup?.()
  current = m
  name.textContent = m.name
  head.replaceChildren()
  const root = h('div', { class: 'mode' })
  page.replaceChildren(root)
  page.scrollTop = 0
  cleanup = m.mount(root, head)
}

function drawGrid() {
  const favs = store.get<string[]>('favs', [])
  const star = (m: Mode) => {
    const on = favs.includes(m.id)
    return h('button', {
      class: 'star', 'aria-pressed': String(on), 'aria-label': `${m.name} tra i preferiti`,
      onclick: () => { store.set('favs', on ? favs.filter(f => f !== m.id) : [...favs, m.id]); drawGrid() },
    }, on ? '★' : '☆')
  }
  const sorted = [...MODES].sort((a, b) => Number(favs.includes(b.id)) - Number(favs.includes(a.id)))
  grid.replaceChildren(...sorted.map(m => h('div', { class: 'tile' },
    h('button', { class: 'go', 'aria-current': m === current ? 'page' : false, onclick: () => { toggle(false); open(m) } }, h('span', { class: 'ico' }, m.icon), m.name), star(m))))
}

function toggle(show = grid.hidden !== false) {
  if (show) drawGrid()
  grid.hidden = !show
  page.hidden = show
  head.hidden = show
  name.textContent = show ? 'Modalità' : current.name
  menuBtn.textContent = show ? '✕' : '⠿'
  menuBtn.setAttribute('aria-label', show ? 'Chiudi' : 'Modalità')
  menuBtn.setAttribute('aria-expanded', String(show))
}

open(MODES[0])
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => { /* resta usabile online */ })
