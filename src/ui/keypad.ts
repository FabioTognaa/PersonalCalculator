import { ch, type Node } from '../engine/expr.ts'
import { h, store } from './dom.ts'
import type { Editor } from './editor.ts'

type Key = [label: string, run: (e: Editor) => void, cls?: string, aria?: string]
const t = (v: string, cls = ''): Key => [v, e => e.type(v), cls]
const f = (v: string): Key => [v, e => e.build('fn', 1, { v }), 'sm']
const pow = (n?: string): Node => ({ k: 'pow', s: [n ? [ch(n)] : []] })

const sci = (equation = false): Key[] => [
  ['a/b', e => e.build('frac', 2, { take: true }), 'sm', 'Frazione'],
  ['x²', e => e.insert(pow('2')), 'sm', 'Al quadrato'],
  ['xⁿ', e => e.build('pow', 1), 'sm', 'Potenza'],
  ['√', e => e.build('sqrt', 1), 'sm', 'Radice quadrata'],
  ['ⁿ√', e => e.build('root', 2), 'sm', 'Radice ennesima'],
  ['|x|', e => e.build('abs', 1), 'sm', 'Valore assoluto'],
  f('sin'), f('cos'), f('tan'), f('ln'), f('log'),
  ['logₐ', e => e.build('log', 2), 'sm', 'Logaritmo in base a'],
  f('sin⁻¹'), f('cos⁻¹'), f('tan⁻¹'), t('π', 'sm'), t('e', 'sm var'), t('!', 'sm'),
  f('sinh'), f('cosh'), f('tanh'),
  ['eⁿ', e => { e.insert(ch('e')); e.build('pow', 1) }, 'sm', 'e elevato a'],
  ['10ⁿ', e => { e.insert(ch('1'), ch('0')); e.build('pow', 1) }, 'sm', '10 elevato a'],
  equation ? t('%', 'sm') : t('Ans', 'sm'),
  f('sinh⁻¹'), f('cosh⁻¹'), f('tanh⁻¹'),
]

export interface PadOptions {
  equation?: boolean
  enter: () => void
  /** Chiamata prima di ogni tasto di scrittura: `op` è vero per operatori ed esponenti. */
  before?: (op: boolean) => void
  /** Chiamata quando si sposta il cursore: si torna a modificare la formula. */
  resume?: () => void
  onresize?: () => void
}

export function keypad(ed: Editor, o: PadOptions): HTMLElement {
  const button = ([label, run, cls = '', aria]: Key) => {
    const op = '+−×÷%!'.includes(label) || ['x²', 'xⁿ', 'a/b'].includes(label)
    return h('button', { class: 'key ' + cls, 'aria-label': aria, onclick: () => { o.before?.(op); run(ed) } }, label)
  }
  const move = (d: 1 | -1) => () => { o.resume?.(); ed.move(d) }
  const act = (label: string, aria: string, run: () => void, cls = 'fnk') => h('button', { class: 'key ' + cls, 'aria-label': aria, onclick: run }, label)

  const more = h('div', { class: 'sci', id: 'sci' }, sci(o.equation).map(button))
  let open = store.get('sci', false)
  const toggle = act('ƒx', 'Funzioni scientifiche', () => { open = !open; store.set('sci', open); sync() })
  toggle.setAttribute('aria-controls', 'sci')
  const sync = () => {
    more.hidden = !open
    toggle.classList.toggle('on', open)
    toggle.setAttribute('aria-expanded', String(open))
    o.onresize?.()
  }

  const pad = h('div', { class: 'pad' },
    toggle,
    act('◀', 'Cursore a sinistra', move(-1)),
    act('▶', 'Cursore a destra', move(1)),
    act('⌫', 'Cancella', () => ed.back()),
    act('AC', 'Cancella tutto', () => ed.clear()),
    button(['(', e => e.build('par', 1), 'fnk']),
    act(')', 'Chiudi parentesi', () => ed.exit()),
    button(t('÷', 'opk')),
    ...['7', '8', '9'].map(v => button(t(v))), button(t('×', 'opk')),
    ...['4', '5', '6'].map(v => button(t(v))), button(t('−', 'opk')),
    ...['1', '2', '3'].map(v => button(t(v))), button(t('+', 'opk')),
    button(t('0')), button(t(',')),
    ...(o.equation
      ? [button(t('x', 'var')), button(t('=', 'opk'))]
      : [button(t('%')), act('=', 'Calcola', o.enter, 'eq')]),
  )
  sync()
  return h('div', { class: 'keys' }, more, pad)
}

/** Tastiera fisica, utile da computer. */
export function typeKey(e: KeyboardEvent, ed: Editor, o: PadOptions): void {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  // Invio o spazio su un pulsante a fuoco devono attivare quel pulsante
  const el = e.target instanceof HTMLElement ? e.target : null
  if (el?.closest('input, select') || (el?.closest('button') && (e.key === 'Enter' || e.key === ' '))) return
  const map: Record<string, string> = { '*': '×', '/': '÷', '-': '−', '.': ',' }
  const k = map[e.key] ?? e.key
  const run = (op: boolean, fn: () => void) => { e.preventDefault(); o.before?.(op); fn() }
  if (/^[\d,]$/.test(k)) run(false, () => ed.type(k))
  else if (/^[+−×÷%!]$/.test(k)) run(true, () => ed.type(k))
  else if (k === '(') run(false, () => ed.build('par', 1))
  else if (k === '^') run(true, () => ed.build('pow', 1))
  else if (o.equation && (k === 'x' || k === '=')) run(false, () => ed.type(k))
  else {
    const go: Record<string, () => void> = {
      ')': () => ed.exit(), ArrowLeft: () => { o.resume?.(); ed.move(-1) }, ArrowRight: () => { o.resume?.(); ed.move(1) },
      Backspace: () => ed.back(), Escape: () => ed.clear(), Enter: o.enter, '=': o.enter,
    }
    if (go[k]) { e.preventDefault(); go[k]() }
  }
}
