import { ch, compile, Incomplete, type Row } from '../engine/expr.ts'
import { fmt } from '../engine/num.ts'
import { findRoots, polyRoots, rootText, solveSystem, type System } from '../engine/solve.ts'
import { h } from '../ui/dom.ts'
import { Editor } from '../ui/editor.ts'
import { lines, note, num, tabs, type Field, type Line } from '../ui/form.ts'
import { keypad, typeKey, type PadOptions } from '../ui/keypad.ts'
import { angleToggle } from './calc.ts'
import type { Mode } from './index.ts'

type Kind = '1' | '2' | '3' | 's2' | 's3' | 'x'
const approx = (exact: string | undefined, dec: string): [string, string?] => (!exact || exact === dec ? [dec] : [exact, '≈ ' + dec])

export const equations: Mode = {
  id: 'eq', name: 'Equazioni', icon: 'x=',
  mount(root, head) {
    const body = h('div', { class: 'body' })
    let stop = () => {}
    const show = (k: Kind) => {
      stop(); stop = () => {}
      head.replaceChildren()
      body.replaceChildren()
      root.classList.toggle('fixed', k === 'x')
      if (k === 'x') stop = free(body, head)
      else if (k[0] === 's') system(body, +k[1])
      else poly(body, +k)
    }
    const kind = tabs<Kind>('Tipo di equazione', [['1', '1°'], ['2', '2°'], ['3', '3°'], ['s2', '2×2'], ['s3', '3×3'], ['x', 'Libera']], '2', show)
    root.append(kind.el, body)
    show('2')
    return () => stop()
  },
}

function poly(body: HTMLElement, deg: number) {
  const names = ['a', 'b', 'c', 'd'].slice(0, deg + 1)
  const out = lines()
  const run = () => {
    const c = fields.map(f => f.value())
    if (c.some(v => v === null)) return out.message('Inserisci tutti i coefficienti.')
    const co = c as number[]
    const roots = polyRoots(co)
    if (roots === 'all') return out.message('Sempre vera: ogni x è soluzione.')
    if (!roots.length) return out.message('Impossibile: nessuna soluzione.')
    const res: Line[] = roots.map((r, i) => {
      const [v, n] = approx(r.exact, rootText(r))
      return [roots.length > 1 ? 'x' + '₁₂₃'[i] : 'x', v, n]
    })
    if (deg === 2 && co[0]) res.push(['Discriminante Δ', fmt(co[1] ** 2 - 4 * co[0] * co[2])])
    if (roots.some(r => r.im)) res.push(['Soluzioni', roots.some(r => !r.im) ? 'reali e complesse' : 'complesse'])
    out.set(res)
  }
  const fields = names.map(n => num(n, { neg: true, on: run }))
  body.append(h('p', { class: 'formula' }, ['', 'ax + b = 0', 'ax² + bx + c = 0', 'ax³ + bx² + cx + d = 0'][deg]), h('div', { class: 'grid2' }, fields.map(f => f.el)), out.el)
  run()
}

function system(body: HTMLElement, n: number) {
  const vars = 'xyz'.slice(0, n)
  const out = lines()
  const run = () => {
    const m = rows.map(r => r.map(f => f.value()))
    if (m.some(r => r.some(v => v === null))) return out.message('Inserisci tutti i valori; usa 0 per le incognite assenti.')
    let s: System
    try { s = solveSystem(m as number[][]) } catch (e) { return out.message((e as Error).message + '.') }
    if (s.type === 'none') return out.message('Impossibile: nessuna soluzione.')
    if (s.type !== 'one') return out.message('Indeterminato: infinite soluzioni.')
    out.set(s.x.map((x, i): Line => { const [v, a] = approx(x.exact, fmt(x.v)); return [vars[i], v, a] }))
  }
  const rows: Field[][] = Array.from({ length: n }, (_, i) =>
    [...vars, '='].map(v => num(v, { neg: true, on: run })).map(f => { f.input.setAttribute('aria-label', `Riga ${i + 1}, ${f.el.querySelector('label')!.textContent}`); return f }))
  body.append(h('p', { class: 'formula' }, vars.split('').map((v, i) => 'abc'[i] + v).join(' + ') + ' = ' + 'abcd'[n]),
    ...rows.map(r => h('div', { class: 'sys n' + n }, r.map(f => f.el))), out.el)
  run()
}

function free(body: HTMLElement, head: HTMLElement): () => void {
  const ed = new Editor()
  const out = lines()
  const angle = angleToggle('angleEq', 'RAD', () => out.set([]))
  head.append(angle.el)
  const from = num('Da x =', { neg: true, value: '−100' }), to = num('a x =', { neg: true, value: '100' })

  /** Risolvendo, la tastiera lascia spazio ai risultati; toccando la formula torna. */
  const solve = () => { keys.hidden = true; note1.textContent = 'Tocca la formula per modificarla.'; search() }
  const edit = () => { keys.hidden = false; note1.textContent = HINT }
  const search = () => {
    const eqs = ed.row.flatMap((n, i) => (n.k === 'c' && n.v === '=' ? [i] : []))
    if (eqs.length > 1) return out.message('Usa un solo segno =.')
    const left: Row = eqs.length ? ed.row.slice(0, eqs[0]) : ed.row
    const right: Row = eqs.length ? ed.row.slice(eqs[0] + 1) : [ch('0')]
    const a = from.value(), b = to.value()
    if (a === null || b === null || a >= b) return out.message('Intervallo non valido.')
    try {
      const ctx = { mode: angle.get(), ans: 0 }
      const f = compile(left, ctx), g = compile(right, ctx)
      const r = findRoots(x => f(x) - g(x), a, b)
      const range = `tra ${fmt(a)} e ${fmt(b)}`
      if (r === 'all') return out.message(`Vera per ogni x ${range} in cui è definita.`)
      if (!r.length) return out.message(`Nessuna soluzione trovata ${range}.`)
      const shown = r.slice(0, 100)
      out.set(shown.map((x, i): Line => [r.length > 1 ? `x (${i + 1})` : 'x', fmt(x, 10)]))
      out.el.append(h('p', { class: 'note' }, (r.length > 100 ? `Mostrate 100 soluzioni su ${r.length}. ` : '') + 'Risultati approssimati: qualche soluzione può sfuggire.'))
    } catch (e) {
      out.message(e instanceof Incomplete ? 'Equazione incompleta.' : (e as Error).message + '.')
    }
  }
  const HINT = 'Esempio: sin(x) = x/2. Senza "=" si cerca dove vale 0.'
  const note1 = note(HINT)
  ed.el.addEventListener('click', edit)
  const opts: PadOptions = { equation: true, enter: solve, onresize: () => ed.place() }
  const keys = keypad(ed, opts)
  ed.onchange = () => { out.set([]); edit() }
  body.append(
    h('div', { class: 'scroll' }, h('div', { class: 'display eq' }, ed.el), h('div', { class: 'range' }, from.el, to.el, h('button', { class: 'solve', onclick: solve }, 'Risolvi')), out.el,
      note1),
    keys)
  ed.place()
  const onkey = (e: KeyboardEvent) => typeKey(e, ed, opts)
  addEventListener('keydown', onkey)
  return () => removeEventListener('keydown', onkey)
}
