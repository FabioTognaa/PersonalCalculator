import { fmt } from '../engine/num.ts'
import { h, store } from '../ui/dom.ts'
import { lines, note, num, select, title, type Field } from '../ui/form.ts'
import type { Mode } from './index.ts'

export interface Unit { name: string; sym: string; to: (v: number) => number; from: (v: number) => number; min?: number }
const k = (name: string, sym: string, f: number): Unit => ({ name, sym, to: v => v * f, from: v => v / f })

/** Campi collegati: se ne modifica uno e gli altri si aggiornano. */
export function linked(units: Unit[], start: number, startValue: string, o: { neg?: boolean } = {}): HTMLElement {
  const msg = h('p', { class: 'msg', 'aria-live': 'polite' })
  const update = (i: number) => {
    const v = fields[i].value()
    const low = v !== null && units[i].min !== undefined && v < units[i].min! - 1e-9
    msg.textContent = low ? 'Sotto lo zero assoluto.' : ''
    fields.forEach((f, j) => {
      if (j === i) return
      f.set(v === null || low ? '' : plain(units[j].from(units[i].to(v))))
    })
  }
  const fields: Field[] = units.map((u, i) => num(u.name, { unit: u.sym, neg: o.neg, on: () => update(i) }))
  fields[start].set(startValue)
  update(start)
  return h('div', { class: 'linked' }, fields.map(f => f.el), msg)
}

/** Come fmt, ma rileggibile dal campo: senza migliaia, che con un solo punto sarebbero ambigue. */
function plain(n: number): string {
  const s = fmt(n, 10)
  return s.includes('×') ? n.toExponential(6).replace('.', ',') : s.replaceAll('.', '')
}

const abs0 = -273.15
export const temperature: Mode = {
  id: 'temp', name: 'Temperature', icon: '°C',
  mount(root) {
    root.append(linked([
      { name: 'Celsius', sym: '°C', to: v => v, from: v => v, min: abs0 },
      { name: 'Fahrenheit', sym: '°F', to: v => ((v - 32) * 5) / 9, from: v => (v * 9) / 5 + 32, min: -459.67 },
      { name: 'Kelvin', sym: 'K', to: v => v + abs0, from: v => Number((v - abs0).toPrecision(12)), min: 0 },
    ], 0, '20', { neg: true }))
  },
}

const GROUPS: Record<string, Unit[]> = {
  Lunghezza: [k('Millimetri', 'mm', 0.001), k('Centimetri', 'cm', 0.01), k('Metri', 'm', 1), k('Chilometri', 'km', 1000), k('Pollici', 'in', 0.0254), k('Piedi', 'ft', 0.3048), k('Iarde', 'yd', 0.9144), k('Miglia', 'mi', 1609.344), k('Miglia nautiche', 'nmi', 1852)],
  Peso: [k('Milligrammi', 'mg', 1e-6), k('Grammi', 'g', 0.001), k('Etti', 'hg', 0.1), k('Chilogrammi', 'kg', 1), k('Quintali', 'q', 100), k('Tonnellate', 't', 1000), k('Once', 'oz', 0.028349523125), k('Libbre', 'lb', 0.45359237)],
  Volume: [k('Millilitri', 'ml', 0.001), k('Centilitri', 'cl', 0.01), k('Litri', 'l', 1), k('Metri cubi', 'm³', 1000), k('Once liquide USA', 'fl oz', 0.0295735295625), k('Tazze USA', 'cup', 0.2365882365), k('Pinte USA', 'pt', 0.473176473), k('Galloni USA', 'gal', 3.785411784), k('Pinte UK', 'pt', 0.56826125), k('Galloni UK', 'gal', 4.54609)],
  Area: [k('Centimetri quadrati', 'cm²', 1e-4), k('Metri quadrati', 'm²', 1), k('Ettari', 'ha', 1e4), k('Chilometri quadrati', 'km²', 1e6), k('Piedi quadrati', 'ft²', 0.09290304), k('Acri', 'ac', 4046.8564224), k('Miglia quadrate', 'mi²', 2589988.110336)],
  Velocità: [k('Chilometri orari', 'km/h', 1 / 3.6), k('Metri al secondo', 'm/s', 1), k('Miglia orarie', 'mph', 0.44704), k('Nodi', 'kn', 1852 / 3600), k('Piedi al secondo', 'ft/s', 0.3048)],
}

export const units: Mode = {
  id: 'units', name: 'Unità di misura', icon: 'kg',
  mount(root) {
    const box = h('div')
    const names = Object.keys(GROUPS)
    const saved = store.get('unit', names[0])
    const first = names.includes(saved) ? saved : names[0]
    const show = (g: string) => {
      store.set('unit', g)
      box.replaceChildren(linked(GROUPS[g], GROUPS[g].findIndex(u => u.from(1) === 1), '1'))
    }
    root.append(select('Grandezza', names.map(n => [n, n]), first, show).el, box)
    show(first)
  },
}

const SIZES: Unit[] = [k('Bit', 'bit', 1 / 8), k('Byte', 'B', 1),
  ...['Kilo', 'Mega', 'Giga', 'Tera'].flatMap((n, i) => [k(n + 'byte', n[0] + 'B', 1000 ** (i + 1))]),
  ...['Kibi', 'Mebi', 'Gibi', 'Tebi'].flatMap((n, i) => [k(n + 'byte', n[0] + 'iB', 1024 ** (i + 1))])]

export function duration(s: number): string {
  if (s < 60) return fmt(s, 3) + ' s'
  const t = Math.round(s)
  const parts: [number, string][] = [[Math.floor(t / 86400), 'g'], [Math.floor(t / 3600) % 24, 'h'], [Math.floor(t / 60) % 60, 'min'], [t % 60, 's']]
  return parts.filter(p => p[0]).map(([v, u]) => `${fmt(v)} ${u}`).join(' ')
}

export const data: Mode = {
  id: 'data', name: 'Dati', icon: 'GB',
  mount(root) {
    const out = lines()
    const run = () => {
      const s = size.value(), v = speed.value()
      const f = SIZES.find(u => u.sym === unit.get())!
      if (s === null || !v) return out.message('Inserisci dimensione e velocità.')
      out.set([['Tempo di download', duration((f.to(s) * 8) / (v * 1e6))], ['Velocità effettiva', fmt(v / 8, 6) + ' MB/s']])
    }
    const size = num('Dimensione', { value: '10', on: run }), speed = num('Velocità', { value: '100', unit: 'Mbit/s', on: run })
    const unit = select('Unità', SIZES.map(u => [u.sym, u.sym]), 'GB', run)
    root.append(title('Tempo di download'), h('div', { class: 'grid2' }, size.el, unit.el), speed.el, out.el,
      title('Conversione'), linked(SIZES, 4, '1'), note('KB, MB, GB valgono 1000 alla volta; KiB, MiB, GiB 1024.'))
    run()
  },
}
