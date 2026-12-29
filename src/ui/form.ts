import { parseNum } from '../engine/num.ts'
import { h } from './dom.ts'

let uid = 0

export interface Field { el: HTMLElement; input: HTMLInputElement; value: () => number | null; set: (v: string) => void }

/** Campo numerico con tastierino di sistema. `neg` aggiunge ±, che su iPhone nel tastierino manca. */
export function num(label: string, o: { value?: string; unit?: string; neg?: boolean; int?: boolean; on?: () => void } = {}): Field {
  const id = 'f' + uid++
  const input = h('input', {
    id, type: 'text', inputmode: o.int ? 'numeric' : 'decimal', autocomplete: 'off', placeholder: '0', value: o.value ?? '',
    oninput: () => { mark(); o.on?.() }, onfocus: () => input.select(),
  })
  const mark = () => {
    const v = parseNum(input.value)
    input.setAttribute('aria-invalid', String(input.value.trim() !== '' && (v === null || (!o.neg && v < 0) || (!!o.int && !Number.isInteger(v)))))
  }
  const set = (v: string) => { input.value = v; mark() }
  const flip = () => { set(/^[-−]/.test(input.value) ? input.value.slice(1) : '−' + input.value); o.on?.() }
  const el = h('div', { class: 'field' }, h('label', { for: id }, label),
    h('div', { class: 'box' }, o.neg && h('button', { class: 'pm', 'aria-label': 'Cambia segno di ' + label, onclick: flip }, '±'), input, o.unit !== undefined && h('span', { class: 'unit' }, o.unit)))
  return { el, input, set, value: () => (input.getAttribute('aria-invalid') === 'true' ? null : parseNum(input.value)) }
}

export function select<T extends string>(label: string, opts: [T, string][], value: T, on: (v: T) => void) {
  const id = 'f' + uid++
  const s = h('select', { id, onchange: () => on(s.value as T) }, opts.map(([v, l]) => h('option', { value: v, selected: v === value }, l)))
  return { el: h('div', { class: 'field' }, h('label', { for: id }, label), h('div', { class: 'box' }, s)), select: s, get: () => s.value as T }
}

/** Scelta tra poche opzioni affiancate. */
export function tabs<T extends string>(label: string, opts: [T, string][], value: T, on: (v: T) => void) {
  let cur = value
  const btns = opts.map(([v, l]) => h('button', { 'aria-pressed': String(v === value), onclick: () => pick(v) }, l))
  const pick = (v: T) => { cur = v; btns.forEach((b, i) => b.setAttribute('aria-pressed', String(opts[i][0] === v))); on(v) }
  return { el: h('div', { class: 'tabs', role: 'group', 'aria-label': label }, btns), get: () => cur }
}

export type Line = [label: string, value: string, note?: string]
export const lines = () => {
  const el = h('dl', { class: 'lines', 'aria-live': 'polite' })
  return {
    el,
    set: (ls: Line[]) => el.replaceChildren(...ls.map(([l, v, n]) => h('div', {}, h('dt', {}, l, n && h('small', {}, n)), h('dd', {}, v)))),
    message: (m: string) => el.replaceChildren(h('p', { class: 'msg' }, m)),
  }
}

export const note = (t: string) => h('p', { class: 'note' }, t)
export const title = (t: string) => h('h2', {}, t)
