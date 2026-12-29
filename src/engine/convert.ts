import { CPI, type Currency } from '../data/cpi.ts'

// ---------- Numeri romani ----------
const ROMAN: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]

export function toRoman(n: number): string | null {
  if (!Number.isInteger(n) || n < 1 || n > 3999) return null
  let s = ''
  for (const [v, r] of ROMAN) while (n >= v) { s += r; n -= v }
  return s
}

export function fromRoman(text: string): number | null {
  const s = text.trim().toUpperCase()
  let n = 0, i = 0
  for (const [v, r] of ROMAN) while (s.startsWith(r, i)) { n += v; i += r.length }
  // Riconvertire e confrontare scarta le forme non valide, come IIII
  return i === s.length && toRoman(n) === s ? n : null
}

// ---------- Combinatoria ----------
export const LIMIT = 1000
const fallingB = (n: number, k: number) => { let r = 1n; for (let i = 0; i < k; i++) r *= BigInt(n - i); return r }
export const factB = (n: number) => fallingB(n, n)
export const dispositions = (n: number, k: number) => (k > n ? 0n : fallingB(n, k))
export const dispositionsRep = (n: number, k: number) => BigInt(n) ** BigInt(k)
export const combinations = (n: number, k: number) => (k > n ? 0n : fallingB(n, k) / factB(k))
export const combinationsRep = (n: number, k: number) => (n === 0 ? (k === 0 ? 1n : 0n) : combinations(n + k - 1, k))
export const permutationsRep = (n: number, groups: number[]) => groups.reduce((r, g) => r / factB(g), factB(n))

// ---------- Interessi ----------
export function simpleInterest(c: number, ratePct: number, years: number) {
  const interest = (c * ratePct * years) / 100
  return { total: c + interest, interest, paid: c }
}

/** Versamenti a fine periodo; una frazione di periodo matura interessi ma non riceve versamenti. */
export function compoundInterest(c: number, ratePct: number, years: number, perYear: number, deposit = 0) {
  const i = ratePct / 100 / perYear
  const n = Number((years * perYear).toPrecision(12))
  const m = Math.floor(n)
  const fv = i === 0 ? m : ((1 + i) ** m - 1) / i
  const total = c * (1 + i) ** n + deposit * fv * (1 + i) ** (n - m)
  const paid = c + deposit * m
  return { total, interest: total - paid, paid }
}

// ---------- Inflazione ----------
export const LIRE = 1936.27
export const cpiRange = (c: Currency): [number, number] => [CPI[c].start, CPI[c].start + CPI[c].v.length - 1]
export const isLire = (c: Currency, year: number) => c === 'EUR' && year < 2002

export function inflation(amount: number, c: Currency, from: number, to: number) {
  const { start, v } = CPI[c]
  const ratio = v[to - start] / v[from - start]
  let value = amount * ratio
  if (isLire(c, from)) value /= LIRE
  if (isLire(c, to)) value *= LIRE
  const years = Math.abs(to - from)
  // La media è sempre letta dal passato verso il futuro
  const forward = to >= from ? ratio : 1 / ratio
  return { value, total: (forward - 1) * 100, yearly: years ? (forward ** (1 / years) - 1) * 100 : 0 }
}

// ---------- Scarpe ----------
export type Who = 'uomo' | 'donna' | 'bambino'
export interface Shoe { eu: string; uk: string; us: string; cm: string }
const half = (n: number) => Math.round(n * 2) / 2
const it = (n: number) => String(n).replace('.', ',')

/**
 * Tabella calcolata dalle definizioni dei sistemi: punto parigino (2/3 di cm) e barleycorn (1/3 di pollice),
 * con forma più lunga del piede di 1,5 cm.
 */
export function shoeTable(who: Who): Shoe[] {
  const [lo, hi] = { uomo: [38, 50], donna: [34, 44], bambino: [16, 38] }[who]
  const out: Shoe[] = []
  for (let eu = lo; eu <= hi; eu += 0.5) {
    const last = eu / 1.5, inch = last / 2.54
    let uk: string, us: string
    if (who === 'bambino') {
      const size = half(inch * 3 - 12)
      // Dopo il 13 la numerazione bambino riparte da 1
      const kid = (n: number) => (n > 13.5 ? it(n - 13) : it(n) + 'C')
      uk = kid(size); us = kid(size + 1)
    } else {
      const size = half(inch * 3 - 25)
      uk = it(size); us = it(size + (who === 'uomo' ? 1 : 2))
    }
    out.push({ eu: it(eu), uk, us, cm: it(Math.round((last - 1.5) * 10) / 10) })
  }
  return out
}

// ---------- Date (sempre in UTC, così l'ora legale non sposta i giorni) ----------
export const DAY = 86400000
export function parseDate(iso: string): number | null {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso)
  if (!m) return null
  const d = new Date(0)
  d.setUTCFullYear(+m[1], +m[2] - 1, +m[3])
  return d.getTime()
}

export function dateDiff(a: number, b: number) {
  if (a > b) [a, b] = [b, a]
  const A = new Date(a), B = new Date(b)
  let months = (B.getUTCFullYear() - A.getUTCFullYear()) * 12 + B.getUTCMonth() - A.getUTCMonth()
  if (addMonths(a, months) > b) months--
  return { days: Math.round((b - a) / DAY), y: Math.floor(months / 12), m: months % 12, d: Math.round((b - addMonths(a, months)) / DAY) }
}

/** Aggiunge mesi fermandosi all'ultimo giorno utile: 31 gennaio + 1 mese = 28 febbraio. */
export function addMonths(t: number, n: number): number {
  const d = new Date(t), day = d.getUTCDate()
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() + n)
  const last = new Date(d)
  last.setUTCMonth(last.getUTCMonth() + 1, 0)
  d.setUTCDate(Math.min(day, last.getUTCDate()))
  return d.getTime()
}
