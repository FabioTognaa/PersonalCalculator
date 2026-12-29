import { ch, evaluate, freezeAns, Incomplete, numberToRow, type AngleMode, type Row } from '../engine/expr.ts'
import { fmt } from '../engine/num.ts'
import { h, store } from '../ui/dom.ts'
import { Editor, liftPowers, view } from '../ui/editor.ts'
import { keypad, typeKey, type PadOptions } from '../ui/keypad.ts'
import type { Mode } from './index.ts'

interface Entry { row: Row; v: number; t: number; m: AngleMode }
const MAX = 50, WEEK = 7 * 86400000

/** La pulizia avviene a ogni lettura, quindi alla prima apertura dopo la scadenza. */
export function loadHistory(now = Date.now()): Entry[] {
  const all = store.get<Entry[]>('history', [])
  const ok = Array.isArray(all) ? all.filter(e => now - e.t < WEEK && e.t <= now + WEEK).slice(-MAX) : []
  if (ok.length !== all.length) store.set('history', ok)
  return ok
}

export function angleToggle(key: string, initial: AngleMode, onchange: (m: AngleMode) => void) {
  let m = store.get<AngleMode>(key, initial)
  const b = h('button', { class: 'chip', 'aria-label': 'Unità degli angoli', onclick: () => { set(m === 'DEG' ? 'RAD' : 'DEG'); onchange(m) } })
  const set = (v: AngleMode) => { m = v; b.textContent = v; store.set(key, v) }
  set(m)
  return { el: b, get: () => m, set }
}

export const calc: Mode = {
  id: 'calc', name: 'Calcolatrice', icon: '±',
  mount(root, head) {
    let ans = store.get('ans', 0)
    let done = false
    const ed = new Editor()
    const out = h('output', { class: 'result', 'aria-live': 'polite' })
    const list = h('div', { class: 'history' })
    const angle = angleToggle('angle', 'DEG', () => { done = false; preview() })
    head.append(angle.el)

    const compute = () => evaluate(ed.row, { mode: angle.get(), ans })
    const say = (text: string, cls = '') => { out.textContent = text; out.className = 'result ' + cls }

    function preview() {
      if (ed.empty) return say('')
      try { say('= ' + fmt(compute()), 'dim') } catch { say('') }
    }

    function history() {
      const items = loadHistory()
      list.replaceChildren(...(items.length ? [h('button', { class: 'link', onclick: () => { store.set('history', []); history() } }, 'Cancella tutto')] : []),
        ...items.map(e => h('div', { class: 'entry' },
          h('button', { class: 'expr', 'aria-label': 'Riprendi la formula', onclick: () => { angle.set(e.m); done = false; ed.set(e.row) } }, view(e.row)),
          h('button', { class: 'val', 'aria-label': 'Usa il risultato ' + fmt(e.v), onclick: () => { before(false); ed.insert(...numberToRow(e.v)) } }, '= ' + fmt(e.v)))))
      liftPowers(list)
      list.scrollTop = list.scrollHeight
    }

    /** Dopo "=", una cifra inizia un nuovo calcolo e un operatore prosegue dal risultato. */
    function before(op: boolean) {
      if (!done) return
      done = false
      ed.set(op ? [ch('Ans')] : [])
    }

    function enter() {
      if (ed.empty || done) return
      try {
        const v = compute()
        // Da qui Ans cambia: nella formula resta il valore usato
        const row = freezeAns(ed.row, ans)
        ed.set(row)
        store.set('history', [...loadHistory(), { row, v, t: Date.now(), m: angle.get() }].slice(-MAX))
        ans = v
        store.set('ans', v)
        done = true
        say('= ' + fmt(v))
        history()
      } catch (e) {
        say(e instanceof Incomplete ? 'Formula incompleta' : e instanceof Error ? e.message : 'Errore', 'err')
      }
    }

    ed.onchange = () => { done = false; preview() }
    const resume = () => { done = false }
    ed.el.addEventListener('click', resume)
    const opts: PadOptions = { enter, before, resume, onresize: () => ed.place() }
    root.classList.add('fixed')
    root.append(list, h('div', { class: 'display' }, ed.el, out), keypad(ed, opts))
    history()
    ed.place()
    // Quando la formula cresce la cronologia si accorcia: l'ultimo calcolo resta visibile
    const watch = new ResizeObserver(() => { list.scrollTop = list.scrollHeight })
    watch.observe(list)
    const onkey = (e: KeyboardEvent) => typeKey(e, ed, opts)
    addEventListener('keydown', onkey)
    return () => { watch.disconnect(); removeEventListener('keydown', onkey) }
  },
}
