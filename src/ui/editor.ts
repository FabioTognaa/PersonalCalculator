import { ch, type Node, type Row } from '../engine/expr.ts'
import { h } from './dom.ts'

const OPS = new Set(['+', '−', '×', '÷', '='])
const isNum = (n?: Node) => n?.k === 'c' && /^[\d,]$/.test(n.v!)

/** Un punto della formula: la riga e la posizione tra i suoi nodi. */
interface Caret { row: Row; i: number }
interface Owner { row: Row; i: number; slot: number }

/** Disegna una riga. `spots` raccoglie gli elementi per collocare il cursore. */
function draw(row: Row, spots?: Map<HTMLElement, Row>, root = false): HTMLElement {
  const el = h('span', { class: root ? 'row' : 'row slot' })
  spots?.set(el, row)
  if (!row.length) el.classList.add('empty')
  row.forEach((n, i) => {
    const kids = () => n.s!.map(r => draw(r, spots))
    let e: HTMLElement
    switch (n.k) {
      case 'c': {
        const op = OPS.has(n.v!) && (n.v === '=' || (i > 0 && !(row[i - 1].k === 'c' && OPS.has(row[i - 1].v!))))
        e = h('span', { class: op ? 'op' : n.v === 'x' || n.v === 'e' ? 'var' : 'ch' }, n.v!)
        if (gap(row, i)) e.classList.add('gap')
        break
      }
      case 'frac': e = h('span', { class: 'frac' }, kids()); break
      case 'pow': e = h('span', { class: 'pow' }, kids()); break
      case 'par': e = h('span', { class: 'paren' }, kids()); break
      case 'abs': e = h('span', { class: 'abs' }, kids()); break
      case 'sqrt': e = h('span', { class: 'sqrt' }, h('span', { class: 'rad' }), kids()); break
      case 'root': { const [a, b] = kids(); e = h('span', { class: 'sqrt' }, h('span', { class: 'idx' }, a), h('span', { class: 'rad' }), b); break }
      case 'log': { const [a, b] = kids(); e = h('span', { class: 'fn' }, 'log', h('span', { class: 'sub' }, a), h('span', { class: 'paren' }, b)); break }
      case 'fn': e = h('span', { class: 'fn' }, n.v!, h('span', { class: 'paren' }, kids())); break
    }
    el.append(e)
  })
  return el
}

/** Vero prima di ogni gruppo di tre cifre intere, per separare le migliaia. */
function gap(row: Row, i: number): boolean {
  if (!/^\d$/.test(row[i].v ?? '') || !isNum(row[i - 1])) return false
  let a = i
  while (isNum(row[a - 1])) a--
  let b = i
  while (/^\d$/.test(row[b]?.v ?? '')) b++
  return !row.slice(a, i).some(n => n.v === ',') && (b - i) % 3 === 0
}

/** L'esponente si alza in base all'altezza di ciò che ha davanti. Vale solo a elemento già nella pagina. */
export function liftPowers(root: HTMLElement) {
  for (const p of root.querySelectorAll<HTMLElement>('.pow')) {
    const prev = p.previousElementSibling as HTMLElement | null
    if (!prev) continue
    const em = parseFloat(getComputedStyle(p.parentElement!).fontSize)
    const extra = prev.getBoundingClientRect().height - 1.5 * em
    if (extra > 0) p.style.verticalAlign = `${0.42 * em + extra * 0.5}px`
  }
}

export const view = (row: Row) => h('span', { class: 'math' }, draw(row, undefined, true))

export class Editor {
  row: Row = []
  private at: Caret = { row: this.row, i: 0 }
  private spots = new Map<HTMLElement, Row>()
  private caret = h('i', { class: 'caret' })
  readonly el = h('div', { class: 'editor math', role: 'textbox', 'aria-label': 'Formula', 'aria-readonly': 'true' })
  onchange = () => {}

  constructor() {
    this.el.addEventListener('click', e => this.tap(e.clientX, e.clientY))
    this.render()
  }

  set(row: Row) {
    this.row = structuredClone(row)
    this.at = { row: this.row, i: this.row.length }
    this.changed()
  }
  clear() { this.set([]) }
  get empty() { return !this.row.length }

  insert(...nodes: Node[]) {
    this.at.row.splice(this.at.i, 0, ...structuredClone(nodes))
    this.at.i += nodes.length
    this.changed()
  }

  type(v: string) {
    const { row, i } = this.at
    const prev = row[i - 1]
    // Un secondo operatore di fila sostituisce il primo, tranne il meno: 2 × −3
    if ('+×÷'.includes(v) || (v === '−' && prev?.k === 'c' && '+−'.includes(prev.v!))) {
      let j = i
      while (j > 0 && row[j - 1].k === 'c' && '+−×÷'.includes(row[j - 1].v!)) j--
      if (j === 0 && v !== '−') return
      row.splice(j, i - j)
      this.at.i = j
    }
    if (v === ',') {
      let a = i
      while (isNum(row[a - 1])) a--
      let b = i
      while (isNum(row[b])) b++
      if (row.slice(a, b).some(n => n.v === ',')) return
      if (a === i) { this.insert(ch('0'), ch(',')); return }
    }
    this.insert(ch(v))
  }

  /** Inserisce una struttura; `take` porta nella prima casella ciò che precede il cursore. */
  build(k: Node['k'], slots: number, opts: { v?: string; take?: boolean; fill?: Row[]; focus?: number } = {}) {
    const { row, i } = this.at
    const s: Row[] = Array.from({ length: slots }, (_, j) => structuredClone(opts.fill?.[j] ?? []))
    let start = i
    if (opts.take) {
      start = this.operandStart(row, i)
      s[0] = row.slice(start, i)
      if (s[0].length === 1 && s[0][0].k === 'par') s[0] = s[0][0].s![0]
    }
    row.splice(start, i - start, { k, s, ...(opts.v ? { v: opts.v } : {}) })
    const focus = opts.focus ?? s.findIndex(r => !r.length)
    this.at = focus < 0 ? { row, i: start + 1 } : { row: s[focus], i: s[focus].length }
    this.changed()
  }

  private operandStart(row: Row, i: number): number {
    let j = i
    while (j > 0 && (row[j - 1].k === 'pow' || ['!', '%'].includes(row[j - 1].v ?? ''))) j--
    if (isNum(row[j - 1])) { while (isNum(row[j - 1])) j--; return j }
    const p = row[j - 1]
    return p && !(p.k === 'c' && OPS.has(p.v!)) ? j - 1 : i
  }

  private owner(target: Row, row: Row = this.row): Owner | null {
    for (let i = 0; i < row.length; i++) {
      const s = row[i].s
      if (!s) continue
      for (let slot = 0; slot < s.length; slot++) {
        if (s[slot] === target) return { row, i, slot }
        const deep = this.owner(target, s[slot])
        if (deep) return deep
      }
    }
    return null
  }

  move(d: 1 | -1) {
    const { row, i } = this.at
    const next = row[d > 0 ? i : i - 1]
    if (next) {
      if (next.s) { const r = next.s[d > 0 ? 0 : next.s.length - 1]; this.at = { row: r, i: d > 0 ? 0 : r.length } }
      else this.at.i += d
    } else {
      const o = this.owner(row)
      if (!o) return
      const r = o.row[o.i].s![o.slot + d]
      this.at = r ? { row: r, i: d > 0 ? 0 : r.length } : { row: o.row, i: o.i + (d > 0 ? 1 : 0) }
    }
    this.render()
  }

  /** Tasto ")": esce dalla parentesi più vicina, o in mancanza dalla casella. */
  exit() {
    let o = this.owner(this.at.row)
    const first = o
    while (o && !['par', 'fn', 'log', 'abs'].includes(o.row[o.i].k)) o = this.owner(o.row)
    o ??= first
    if (o) { this.at = { row: o.row, i: o.i + 1 }; this.render() }
  }

  back() {
    const { row, i } = this.at
    const prev = row[i - 1]
    if (prev?.s?.some(r => r.length)) { const r = prev.s[prev.s.length - 1]; this.at = { row: r, i: r.length }; this.render(); return }
    if (prev) { row.splice(i - 1, 1); this.at.i-- }
    else {
      const o = this.owner(row)
      if (!o) return
      const node = o.row[o.i]
      if (o.slot > 0) { const r = node.s![o.slot - 1]; this.at = { row: r, i: r.length }; if (node.s!.some(x => x.length)) { this.render(); return } }
      // All'inizio della prima casella la struttura si scioglie e resta il contenuto
      o.row.splice(o.i, 1, ...node.s!.flat())
      this.at = { row: o.row, i: o.i }
    }
    this.changed()
  }

  private changed() { this.render(); this.onchange() }

  render() {
    this.spots.clear()
    this.el.replaceChildren(draw(this.row, this.spots, true))
    this.place()
  }

  /** Da richiamare quando l'elemento entra nella pagina o cambia dimensione. */
  place() {
    if (!this.el.isConnected) return
    this.caret.remove()
    liftPowers(this.el)
    for (const [el, row] of this.spots) {
      if (row !== this.at.row) continue
      el.classList.add('active')
      const kids = [...el.children]
      const ref = kids[this.at.i] ?? null
      el.insertBefore(this.caret, ref)
      const box = this.el.getBoundingClientRect(), c = this.caret.getBoundingClientRect()
      if (c.right > box.right - 16) this.el.scrollLeft += c.right - box.right + 24
      if (c.left < box.left + 16) this.el.scrollLeft -= box.left - c.left + 24
    }
  }

  private tap(x: number, y: number) {
    let best: { c: Caret; score: number } | null = null
    for (const [el, row] of this.spots) {
      const box = el.getBoundingClientRect()
      const dy = Math.max(box.top - y, y - box.bottom, 0)
      const kids = [...el.children].filter(k => k !== this.caret)
      for (let i = 0; i <= kids.length; i++) {
        const px = kids[i]?.getBoundingClientRect().left ?? kids[i - 1]?.getBoundingClientRect().right ?? (box.left + box.right) / 2
        // A parità di distanza vince la riga più interna, che è la più bassa
        const score = Math.abs(px - x) + dy * 3 + box.height * 0.05
        if (!best || score < best.score) best = { c: { row, i }, score }
      }
    }
    if (best) { this.at = best.c; this.render() }
  }
}
