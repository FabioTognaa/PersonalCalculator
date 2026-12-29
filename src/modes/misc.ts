import * as c from '../engine/convert.ts'
import type { Currency } from '../data/cpi.ts'
import { fmt, fmtFixed, group, sup } from '../engine/num.ts'
import { h } from '../ui/dom.ts'
import { lines, note, num, select, tabs, title, type Line } from '../ui/form.ts'
import type { Mode } from './index.ts'

// ---------- Combinatoria ----------
function big(n: bigint): [string, string?] {
  const s = n.toString()
  if (s.length <= 24) return [group(s)]
  const r = (BigInt(s.slice(0, 8)) + 5n) / 10n
  const m = r.toString(), e = s.length - 1 + (m.length > 7 ? 1 : 0)
  return [`≈ ${m[0]},${m.slice(1, 7)} × 10${sup(e)}`, `${group(String(s.length))} cifre`]
}

export const combo: Mode = {
  id: 'combo', name: 'Combinatoria', icon: 'n!',
  mount(root) {
    const out = lines(), rep = lines()
    const line = (l: string, how: string, v: bigint): Line => { const [t, x] = big(v); return [l, t, x ? `${how} · ${x}` : how] }
    const run = () => {
      const N = n.value(), K = k.value()
      if (N === null || K === null) return out.message('Inserisci n e k interi, da 0 in su.')
      if (N > c.LIMIT || K > c.LIMIT) return out.message(`Valori fino a ${group(String(c.LIMIT))}.`)
      out.set([
        line('Permutazioni', 'ordine di tutti gli n: n!', c.factB(N)),
        line('Disposizioni', "l'ordine conta: n!/(n−k)!", c.dispositions(N, K)),
        line('Disposizioni con ripetizione', "l'ordine conta: nᵏ", c.dispositionsRep(N, K)),
        line('Combinazioni', "l'ordine non conta: n!/(k!(n−k)!)", c.combinations(N, K)),
        line('Combinazioni con ripetizione', "l'ordine non conta: (n+k−1)!/(k!(n−1)!)", c.combinationsRep(N, K)),
      ])
    }
    const runRep = () => {
      const g = groups.value.split(/[\s,;.]+/).filter(Boolean).map(Number)
      if (!g.length || g.some(v => !Number.isInteger(v) || v < 1)) return rep.message('Scrivi le quantità separate da spazi, per esempio 3 2 2 1.')
      const N = g.reduce((a, b) => a + b, 0)
      if (N > c.LIMIT) return rep.message(`Totale fino a ${group(String(c.LIMIT))}.`)
      rep.set([line(`Permutazioni di ${N} elementi`, 'n!/(a!·b!·…)', c.permutationsRep(N, g))])
    }
    const n = num('n, elementi totali', { value: '5', int: true, on: run }), k = num('k, elementi scelti', { value: '2', int: true, on: run })
    const groups = h('input', { id: 'groups', type: 'text', autocomplete: 'off', value: '3 2 2 1 1 1', oninput: runRep })
    root.append(h('div', { class: 'grid2' }, n.el, k.el), out.el, title('Permutazioni con elementi ripetuti'),
      h('div', { class: 'field' }, h('label', { for: 'groups' }, 'Quante volte compare ogni elemento'), h('div', { class: 'box' }, groups)), rep.el,
      note('Esempio: MATEMATICA ha 3 A, 2 M, 2 T e una E, I, C.'))
    run(); runRep()
  },
}

// ---------- Angoli ----------
type Ang = 'deg' | 'dms' | 'rad' | 'gon' | 'turn'
export function dms(deg: number): string {
  const t = Math.round(Math.abs(deg) * 3600 * 100) / 100
  const d = Math.floor(t / 3600), m = Math.floor((t - d * 3600) / 60)
  return `${deg < 0 && t ? '−' : ''}${group(String(d))}° ${m}′ ${fmt(t - d * 3600 - m * 60, 4)}″`
}

export const angles: Mode = {
  id: 'angles', name: 'Angoli', icon: '90°',
  mount(root) {
    const out = lines()
    const FACT: Record<Exclude<Ang, 'dms'>, number> = { deg: 1, rad: 180 / Math.PI, gon: 0.9, turn: 360 }
    const run = () => {
      let deg: number
      if (unit.get() === 'dms') {
        const [a, b, s] = [d.value(), m.value() ?? 0, sec.value() ?? 0]
        if (a === null || b >= 60 || s >= 60) return out.message('Inserisci i gradi; primi e secondi sotto 60.')
        const neg = /^[-−]/.test(d.input.value)
        deg = (neg ? -1 : 1) * (Math.abs(a) + b / 60 + s / 3600)
      } else {
        const v = one.value()
        if (v === null) return out.message('Inserisci un angolo.')
        deg = v * FACT[unit.get() as Exclude<Ang, 'dms'>]
      }
      deg = Number(deg.toPrecision(14))
      const norm = ((deg % 360) + 360) % 360
      out.set([
        ['Gradi decimali', fmt(deg, 10) + '°'], ['Gradi, primi, secondi', dms(deg)],
        ['Radianti', fmt((deg * Math.PI) / 180, 10), `${fmt(deg / 180, 8)} π`], ['Gradianti', fmt(deg / 0.9, 10)], ['Giri', fmt(deg / 360, 10)],
        ['Tra 0° e 360°', fmt(norm, 10) + '°'],
        ['Complementare', deg >= 0 && deg <= 90 ? fmt(90 - deg, 10) + '°' : '—', 'fino a 90°'],
        ['Supplementare', deg >= 0 && deg <= 180 ? fmt(180 - deg, 10) + '°' : '—', 'fino a 180°'],
      ])
    }
    const one = num('Angolo', { value: '45', neg: true, on: run })
    const d = num('Gradi', { value: '45', neg: true, int: true, on: run }), m = num('Primi', { value: '30', int: true, on: run }), sec = num('Secondi', { value: '0', on: run })
    const triple = h('div', { class: 'grid3' }, d.el, m.el, sec.el)
    const swap = () => { const x = unit.get() === 'dms'; one.el.hidden = x; triple.hidden = !x; run() }
    const unit = select<Ang>('Unità di partenza', [['deg', 'Gradi decimali'], ['dms', 'Gradi, primi, secondi'], ['rad', 'Radianti'], ['gon', 'Gradianti'], ['turn', 'Giri']], 'deg', swap)
    root.append(unit.el, one.el, triple, out.el)
    swap()
  },
}

// ---------- Numeri romani ----------
export const roman: Mode = {
  id: 'roman', name: 'Numeri romani', icon: 'XIV',
  mount(root) {
    const msg = h('p', { class: 'msg', 'aria-live': 'polite' })
    const n = num('Numero', {
      int: true, value: '2026', on: () => {
        const v = n.value(), r = v === null ? null : c.toRoman(v)
        text.value = r ?? ''
        msg.textContent = r || !n.input.value ? '' : 'Inserisci un intero da 1 a 3999.'
      },
    })
    const text = h('input', {
      id: 'roman', type: 'text', autocomplete: 'off', autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false', value: 'MMXXVI', class: 'upper',
      oninput: () => {
        const v = c.fromRoman(text.value)
        n.set(v === null ? '' : String(v))
        msg.textContent = v !== null || !text.value.trim() ? '' : 'Numero romano non valido.'
      },
    })
    root.append(n.el, h('div', { class: 'field' }, h('label', { for: 'roman' }, 'Romano'), h('div', { class: 'box' }, text)), msg,
      note('I V X L C D M valgono 1, 5, 10, 50, 100, 500, 1000.'))
  },
}

// ---------- Scarpe ----------
export const shoes: Mode = {
  id: 'shoes', name: 'Taglie di scarpe', icon: '42',
  mount(root) {
    const NAMES: [keyof c.Shoe, string][] = [['eu', 'EU'], ['uk', 'UK'], ['us', 'US'], ['cm', 'cm']]
    let who: c.Who = 'uomo', sys: keyof c.Shoe = 'eu', at = 8
    const box = h('div'), out = lines()
    const draw = () => {
      const t = c.shoeTable(who)
      const seen = new Set<string>()
      const opts = t.flatMap((s, i): [string, string][] => (seen.has(s[sys]) ? [] : (seen.add(s[sys]), [[String(i), s[sys]]])))
      // Passando a un altro sistema si resta sulla stessa misura
      const cur = opts.find(o => o[1] === t[at][sys])!
      const show = () => out.set(NAMES.filter(x => x[0] !== sys).map(([key, l]): Line => [key === 'cm' ? 'Lunghezza del piede' : l, t[at][key] + (key === 'cm' ? ' cm' : '')]))
      box.replaceChildren(select('Misura', opts, cur[0], v => { at = +v; show() }).el)
      show()
    }
    root.append(tabs<c.Who>('Per chi', [['uomo', 'Uomo'], ['donna', 'Donna'], ['bambino', 'Bambino']], who, w => { who = w; at = { uomo: 8, donna: 8, bambino: 28 }[w]; draw() }).el,
      tabs<keyof c.Shoe>('Sistema di partenza', NAMES, sys, s => { sys = s; draw() }).el, box, out.el,
      note('Valori indicativi: ogni marca ha la sua calzata. Per i bambini, C indica la numerazione piccola (fino a 13,5), poi si riparte da 1.'))
    draw()
  },
}

// ---------- Interessi ----------
export const interest: Mode = {
  id: 'interest', name: 'Interessi', icon: '%↑',
  mount(root) {
    const out = lines()
    const run = () => {
      const C = cap.value(), r = rate.value(), y = years.value(), d = dep.input.value.trim() ? dep.value() : 0
      if (C === null || r === null || y === null || d === null) return out.message('Inserisci capitale, tasso e durata.')
      const comp = kind.get() === 'c'
      const x = comp ? c.compoundInterest(C, r, y, +freq.get(), d) : c.simpleInterest(C, r, y)
      out.set([['Montante finale', fmtFixed(x.total)], ['Interessi', fmtFixed(x.interest)], ['Totale versato', fmtFixed(x.paid)]])
    }
    const swap = () => { more.hidden = kind.get() !== 'c'; run() }
    const kind = tabs('Tipo', [['c', 'Composto'], ['s', 'Semplice']], 'c', swap)
    const cap = num('Capitale iniziale', { value: '1000', on: run }), rate = num('Tasso annuo', { value: '5', unit: '%', neg: true, on: run }), years = num('Durata', { value: '10', unit: 'anni', on: run })
    const freq = select('Capitalizzazione', [['1', 'Annuale'], ['2', 'Semestrale'], ['4', 'Trimestrale'], ['12', 'Mensile'], ['365', 'Giornaliera']], '1', run)
    const dep = num('Versamento a ogni periodo', { on: run })
    const more = h('div', {}, freq.el, dep.el, note('Il versamento è facoltativo e avviene alla fine di ogni periodo di capitalizzazione.'))
    root.append(kind.el, cap.el, h('div', { class: 'grid2' }, rate.el, years.el), more, out.el, note('Importi lordi, senza tasse né costi.'))
    swap()
  },
}

// ---------- Inflazione ----------
const CUR: [Currency, string, string][] = [['EUR', 'Euro / lira (Italia)', '€'], ['USD', 'Dollaro USA', '$'], ['GBP', 'Sterlina britannica', '£'], ['JPY', 'Yen giapponese', '¥'], ['CHF', 'Franco svizzero', 'CHF'], ['CAD', 'Dollaro canadese', 'CA$'], ['AUD', 'Dollaro australiano', 'A$']]

export const inflation: Mode = {
  id: 'inflation', name: 'Inflazione', icon: '€↓',
  mount(root) {
    const out = lines(), info = note(''), box = h('div', { class: 'grid2' })
    let cur: Currency = 'EUR', from = 1975, to = 2025
    const unit = (y: number) => (c.isLire(cur, y) ? 'lire' : CUR.find(x => x[0] === cur)![2])
    const run = () => {
      amount.el.querySelector('.unit')!.textContent = unit(from)
      const v = amount.value()
      if (v === null) return out.message('Inserisci un importo.')
      const r = c.inflation(v, cur, from, to)
      const pct = (n: number) => fmtFixed(n, 2) + ' %'
      const [a, b] = [Math.min(from, to), Math.max(from, to)]
      out.set([[`Equivale, nel ${to}, a`, `${fmtFixed(r.value)} ${unit(to)}`], [`Inflazione ${a}–${b}`, pct(r.total)], ['Media annua', pct(r.yearly)]])
    }
    const amount = num('Importo', { value: '100000', unit: '', on: run })
    const draw = () => {
      const [lo, hi] = c.cpiRange(cur)
      from = Math.max(from, lo); to = Math.max(to, lo)
      const ys = Array.from({ length: hi - lo + 1 }, (_, i): [string, string] => [String(hi - i), String(hi - i)])
      box.replaceChildren(select('Anno di partenza', ys, String(from), v => { from = +v; run() }).el, select('Anno di arrivo', ys, String(to), v => { to = +v; run() }).el)
      info.textContent = `Dati ${lo}–${hi}, media annua dei prezzi al consumo. Fonte: ${cur === 'EUR' ? 'ISTAT, prezzi italiani (indice FOI); lire fino al 2001 a 1.936,27 per euro' : 'BIS Data Portal, serie nazionale'}. Valori indicativi, soprattutto per gli anni più lontani.`
      run()
    }
    root.append(select('Valuta', CUR.map(([v, l]) => [v, l]), cur, v => { cur = v; draw() }).el, amount.el, box, out.el, info)
    draw()
  },
}

// ---------- Percentuali ----------
export const percent: Mode = {
  id: 'percent', name: 'Percentuali', icon: '%',
  mount(root) {
    const body = h('div')
    type K = 'of' | 'off' | 'vat' | 'var'
    const DEF: Record<K, [string, string, string, string, (a: number, b: number) => Line[]]> = {
      of: ['Valore', '200', 'Percentuale', '15', (a, p) => [[`${fmt(p)}% di ${fmt(a)}`, fmt((a * p) / 100)], ['Valore + percentuale', fmt(a * (1 + p / 100))], ['Valore − percentuale', fmt(a * (1 - p / 100))]]],
      off: ['Prezzo pieno', '80', 'Sconto', '30', (a, p) => [['Prezzo scontato', fmtFixed(a * (1 - p / 100))], ['Risparmi', fmtFixed((a * p) / 100)]]],
      vat: ['Importo', '100', 'Aliquota IVA', '22', (a, p) => {
        const net = a / (1 + p / 100)
        return [['Con IVA aggiunta', fmtFixed(a * (1 + p / 100)), `IVA ${fmtFixed((a * p) / 100)}`], ['Scorporo: imponibile', fmtFixed(net), `IVA ${fmtFixed(a - net)}`]]
      }],
      var: ['Da', '80', 'A', '100', (a, b) => (a === 0 ? [['Variazione', '—', 'il valore di partenza è 0']] : [['Variazione', `${b > a ? '+' : ''}${fmt(((b - a) / Math.abs(a)) * 100, 8)} %`], ['Differenza', fmt(b - a)]])],
    }
    const show = (k: K) => {
      const [la, va, lb, vb, f] = DEF[k]
      const out = lines()
      const run = () => { const x = a.value(), y = b.value(); if (x === null || y === null) out.message('Inserisci entrambi i valori.'); else out.set(f(x, y)) }
      const a = num(la, { value: va, neg: k === 'var', on: run }), b = num(lb, { value: vb, neg: k === 'var', unit: k === 'var' ? undefined : '%', on: run })
      body.replaceChildren(h('div', { class: 'grid2' }, a.el, b.el), out.el)
      run()
    }
    root.append(tabs<K>('Calcolo', [['of', '% di'], ['off', 'Sconto'], ['vat', 'IVA'], ['var', 'Variazione']], 'of', show).el, body)
    show('of')
  },
}

// ---------- Date ----------
export const dates: Mode = {
  id: 'dates', name: 'Date', icon: '31',
  mount(root) {
    const now = new Date()
    const p = (n: number, l = 2) => String(n).padStart(l, '0')
    const today = `${p(now.getFullYear(), 4)}-${p(now.getMonth() + 1)}-${p(now.getDate())}`
    const date = (label: string, on: () => void) => {
      const id = 'd' + label.replace(/\W/g, '')
      const input = h('input', { id, type: 'date', value: today, oninput: on })
      return { input, el: h('div', { class: 'field' }, h('label', { for: id }, label), h('div', { class: 'box' }, input)) }
    }
    const pl = (n: number, one: string, many: string) => `${fmt(n)} ${n === 1 ? one : many}`
    const o1 = lines(), o2 = lines()
    const diff = () => {
      const x = c.parseDate(a.input.value), y = c.parseDate(b.input.value)
      if (x === null || y === null) return o1.message('Scegli due date.')
      const r = c.dateDiff(x, y)
      const parts = [r.y && pl(r.y, 'anno', 'anni'), r.m && pl(r.m, 'mese', 'mesi'), r.d && pl(r.d, 'giorno', 'giorni')].filter(Boolean)
      o1.set([['Differenza', pl(r.days, 'giorno', 'giorni')], ['Pari a', parts.join(', ') || '—'], ['Settimane', `${fmt(Math.floor(r.days / 7))} e ${pl(r.days % 7, 'giorno', 'giorni')}`]])
    }
    const add = () => {
      const t = c.parseDate(s.input.value), v = n.value()
      if (t === null || v === null) return o2.message('Scegli una data e un numero intero.')
      const u = unit.get()
      const r = new Date(u === 'm' ? c.addMonths(t, v) : t + v * c.DAY * (u === 'w' ? 7 : 1))
      const ok = !Number.isNaN(r.getTime()) && Math.abs(r.getUTCFullYear()) < 10000
      o2.set([['Risultato', ok ? r.toLocaleDateString('it-IT', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'fuori intervallo']])
    }
    const a = date('Dal', diff), b = date('Al', diff), s = date('Data di partenza', add)
    const n = num('Aggiungi', { value: '30', neg: true, int: true, on: add })
    const unit = select('Unità', [['d', 'giorni'], ['w', 'settimane'], ['m', 'mesi']], 'd', add)
    root.append(title('Tra due date'), h('div', { class: 'grid2' }, a.el, b.el), o1.el, title('Data ± tempo'), s.el, h('div', { class: 'grid2' }, n.el, unit.el), o2.el)
    diff(); add()
  },
}
