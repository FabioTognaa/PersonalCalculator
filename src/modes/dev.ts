import { apply, pop, push, show, wrap, type Base, type BitOp, type Bits } from '../engine/bits.ts'
import { group } from '../engine/num.ts'
import { h } from '../ui/dom.ts'
import { tabs } from '../ui/form.ts'
import type { Mode } from './index.ts'

const BASES: [Base, string][] = [[10, 'DEC'], [16, 'HEX'], [8, 'OCT'], [2, 'BIN']]
const chunks = (s: string, n: number) => s.replace(new RegExp(`\\B(?=(.{${n}})+$)`, 'g'), ' ')

export const dev: Mode = {
  id: 'dev', name: 'Sviluppatore', icon: '0x',
  mount(root) {
    let v = 0n, base: Base = 10, bits: Bits = 32
    let pending: { a: bigint; op: BitOp } | null = null
    let fresh = true, msg = ''
    const rows = BASES.map(([b, l]) => {
      const val = h('span', { class: 'v' })
      const el = h('button', { class: 'base', onclick: () => { base = b; fresh = true; draw() } }, h('b', {}, l), val)
      return { b, el, val }
    })
    const status = h('p', { class: 'status', 'aria-live': 'polite' })
    const keys: HTMLButtonElement[] = []

    const digit = (d: string) => {
      const r = push(fresh ? 0n : v, d, base, bits)
      if (r === null) { msg = `Oltre ${bits} bit`; return }
      v = r; fresh = false
    }
    const resolve = () => {
      if (!pending) return true
      const r = apply(pending.a, pending.op, v, bits)
      if (r === null) { msg = `Lo spostamento va da 0 a ${bits - 1}`; return false }
      v = r; pending = null; fresh = true
      return true
    }
    const op = (o: BitOp) => {
      // Due operatori di fila: vale l'ultimo
      if (pending && fresh) { pending.op = o; return }
      if (resolve()) { pending = { a: v, op: o }; fresh = true }
    }
    const key = (label: string, run: () => void, cls = '', aria?: string) => {
      const b = h('button', { class: 'key ' + cls, 'aria-label': aria, onclick: () => { msg = ''; run(); draw() } }, label)
      keys.push(b)
      return b
    }
    const D = (d: string, cls = '') => key(d, () => digit(d), 'digit' + cls)
    const O = (o: BitOp, aria?: string) => key(o, () => op(o), 'opk ' + (o.length > 1 ? 'sm' : ''), aria)

    const pad = h('div', { class: 'pad six' },
      key('AC', () => { v = 0n; pending = null; fresh = true }, 'fnk sm', 'Cancella tutto'),
      key('⌫', () => { v = fresh ? 0n : pop(v, base, bits) }, 'fnk', 'Cancella'),
      key('±', () => { v = wrap(-v, bits) }, 'fnk', 'Cambia segno'),
      key('NOT', () => { v = wrap(~v, bits); fresh = !pending }, 'opk sm'),
      O('≪', 'Sposta a sinistra'), O('≫', 'Sposta a destra'),
      D('A'), D('B'), D('7'), D('8'), D('9'), O('AND'),
      D('C'), D('D'), D('4'), D('5'), D('6'), O('OR'),
      D('E'), D('F'), D('1'), D('2'), D('3'), O('XOR'),
      h('span'), h('span'), D('0', ' wide'),
      key('=', () => { resolve(); fresh = true }, 'eq', 'Calcola'))

    const size = tabs<string>('Dimensione', [['8', '8 bit'], ['16', '16 bit'], ['32', '32 bit'], ['64', '64 bit']], '32', n => {
      bits = +n as Bits
      v = wrap(v, bits)
      if (pending) pending.a = wrap(pending.a, bits)
      msg = ''
      draw()
    })

    function draw() {
      for (const r of rows) {
        const s = show(v, r.b, bits)
        r.val.textContent = r.b === 10 ? s.replace('-', '−').replace(/\d+/, group) : chunks(s, r.b === 8 ? 3 : 4)
        r.el.setAttribute('aria-pressed', String(r.b === base))
      }
      for (const k of keys) if (k.classList.contains('digit')) k.disabled = parseInt(k.textContent!, 16) >= base
      status.textContent = msg || (pending ? `${show(pending.a, base, bits).replace('-', '−')} ${pending.op}` : 'Interi con segno. Tocca una base per scrivere in quella.')
    }
    draw()
    root.classList.add('fixed')
    root.append(size.el, h('div', { class: 'bases' }, rows.map(r => r.el), status), h('div', { class: 'keys' }, pad))

    const onkey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const k = e.key.toUpperCase()
      const label = /^[0-9A-F]$/.test(k) ? k : ({ BACKSPACE: '⌫', ENTER: '=', '=': '=', ESCAPE: 'AC', '&': 'AND', '|': 'OR', '^': 'XOR', '~': 'NOT', '<': '≪', '>': '≫' } as Record<string, string>)[k]
      const b = keys.find(x => x.textContent === label)
      if (b && !b.disabled) { e.preventDefault(); b.click() }
    }
    addEventListener('keydown', onkey)
    return () => removeEventListener('keydown', onkey)
  },
}
