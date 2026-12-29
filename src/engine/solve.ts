import { fmt } from './num.ts'
import type { Fn } from './expr.ts'

export interface Root { exact?: string; re: number; im: number }

const abs = (n: bigint) => (n < 0n ? -n : n)
const gcd = (a: bigint, b: bigint): bigint => { a = abs(a); b = abs(b); while (b) [a, b] = [b, a % b]; return a }
const it = (n: bigint) => String(n).replace('-', '−')

/** Riporta i coefficienti decimali a interi senza fattori comuni. */
export function toIntegers(c: number[]): bigint[] | null {
  let dec = 0
  for (const v of c) {
    const s = String(v)
    if (s.includes('e')) return null
    dec = Math.max(dec, s.split('.')[1]?.length ?? 0)
  }
  const ints = c.map(v => {
    const [i, d = ''] = String(v).split('.')
    return BigInt(i + d.padEnd(dec, '0'))
  })
  const g = ints.reduce(gcd, 0n)
  return g ? ints.map(v => v / g) : ints
}

function fraction(p: bigint, q: bigint): string {
  if (q < 0n) { p = -p; q = -q }
  const g = gcd(p, q) || 1n
  p /= g; q /= g
  return q === 1n ? it(p) : `${it(p)}/${it(q)}`
}

const rational = (p: bigint, q: bigint): Root => ({ exact: fraction(p, q), re: Number(p) / Number(q) + 0, im: 0 })

function isqrt(n: bigint): bigint {
  if (n < 2n) return n
  let x = BigInt(Math.floor(Math.sqrt(Number(n))))
  for (;;) {
    const y = (x + n / x) / 2n
    if (abs(y - x) <= 1n) { x = y; break }
    x = y
  }
  while (x * x > n) x--
  while ((x + 1n) * (x + 1n) <= n) x++
  return x
}

/** Radici di ax² + bx + c con forma esatta: (p ± s√r) / q. */
function quadInt(a: bigint, b: bigint, c: bigint): Root[] {
  const D = b * b - 4n * a * c
  if (D === 0n) return [rational(-b, 2n * a)]
  const neg = D < 0n
  let r = abs(D), s = 1n
  const whole = isqrt(r)
  if (whole * whole === r) { s = whole; r = 1n }
  else if (r < 10n ** 12n) for (let k = 2n; k * k <= r; k++) while (r % (k * k) === 0n) { r /= k * k; s *= k }
  if (!neg && r === 1n) {
    return [rational(-b - s, 2n * a), rational(-b + s, 2n * a)].sort((x, y) => x.re - y.re)
  }
  let p = -b, q = 2n * a
  if (q < 0n) { p = -p; q = -q }
  const g = gcd(gcd(p, s), q)
  p /= g; q /= g; s /= g
  const re = Number(p) / Number(q) + 0
  const half = (Number(s) * Math.sqrt(Number(r))) / Number(q)
  const mag = (s === 1n && (r !== 1n || neg) ? '' : it(s)) + (neg ? 'i' : '') + (r === 1n ? '' : `√${it(r)}`)
  const make = (sg: 1 | -1): Root => {
    const sign = sg < 0 ? '−' : '+'
    let exact = p === 0n ? (sg < 0 ? '−' : '') + mag : `${it(p)} ${sign} ${mag}`
    if (q !== 1n) exact = p === 0n ? `${exact}/${it(q)}` : `(${exact})/${it(q)}`
    if (neg) return { exact, re, im: sg * half }
    // Evita la cancellazione quando p e la radice quasi si annullano
    const big = re + (re < 0 ? -half : half)
    const v = p !== 0n && (sg < 0) !== (re < 0) ? Number(c) / Number(a) / big : re + sg * half
    return { exact, re: v, im: 0 }
  }
  return [make(-1), make(1)]
}

function quadNum(a: number, b: number, c: number): Root[] {
  const D = b * b - 4 * a * c
  if (D === 0) return [{ re: -b / (2 * a) + 0, im: 0 }]
  if (D < 0) {
    const re = -b / (2 * a) + 0, im = Math.sqrt(-D) / Math.abs(2 * a)
    return [{ re, im: -im }, { re, im }]
  }
  const q = -0.5 * (b + (b < 0 ? -1 : 1) * Math.sqrt(D))
  return [{ re: q / a, im: 0 }, { re: c / q, im: 0 }].sort((x, y) => x.re - y.re)
}

function cubicNum(a: number, b: number, c: number, d: number): Root[] {
  const f = (x: number) => ((a * x + b) * x + c) * x + d
  // Una radice reale c'è sempre: si isola per bisezione entro il limite di Cauchy
  let lo = -1 - Math.max(Math.abs(b), Math.abs(c), Math.abs(d)) / Math.abs(a), hi = -lo
  const up = f(hi) > 0
  for (let i = 0; i < 2000; i++) {
    const m = (lo + hi) / 2
    if (m === lo || m === hi) break
    if (f(m) > 0 === up) hi = m; else lo = m
  }
  const r = Math.abs(f(lo)) < Math.abs(f(hi)) ? lo : hi
  const p = b + a * r
  const rest = quadNum(a, p, c + p * r)
  return [{ re: r, im: 0 }, ...rest].sort((x, y) => Math.abs(x.im) - Math.abs(y.im) || x.re - y.re)
}

/** Radici di un polinomio di grado ≤ 3, coefficienti dal grado più alto. 'all' = sempre vera. */
export function polyRoots(coef: number[]): Root[] | 'all' {
  const c = [...coef]
  while (c.length && c[0] === 0) c.shift()
  if (!c.length) return 'all'
  if (c.length === 1) return []
  const n = toIntegers(c)
  if (c.length === 2) return n ? [rational(-n[1], n[0])] : [{ re: -c[1] / c[0] + 0, im: 0 }]
  if (c.length === 3) return n ? quadInt(n[0], n[1], n[2]) : quadNum(c[0], c[1], c[2])
  if (n) {
    // Radice razionale p/q, con q divisore di a: poi resta un secondo grado
    const [a, b, k, d] = n
    if (d === 0n) return merge(rational(0n, 1n), quadInt(a, b, k))
    for (const r of cubicNum(c[0], c[1], c[2], c[3])) {
      if (Math.abs(r.im) > 1e-3 * (1 + Math.abs(r.re))) continue
      for (let q = 1n; q <= abs(a) && q <= 2000n; q++) {
        if (a % q !== 0n) continue
        const p = BigInt(Math.round(r.re * Number(q)))
        if (a * p ** 3n + b * p * p * q + k * p * q * q + d * q ** 3n !== 0n) continue
        // (q·x − p)(a'x² + b'x + c')
        const a2 = a / q, b2 = (b + a2 * p) / q
        return merge(rational(p, q), quadInt(a2, b2, (k + b2 * p) / q))
      }
    }
  }
  return cubicNum(c[0], c[1], c[2], c[3])
}

function merge(r: Root, rest: Root[]): Root[] {
  return [r, ...rest.filter(x => x.exact !== r.exact)].sort((x, y) => Math.abs(x.im) - Math.abs(y.im) || x.re - y.re)
}

export function rootText(r: Root): string {
  if (!r.im) return fmt(r.re)
  const im = fmt(Math.abs(r.im))
  return `${r.re ? fmt(r.re) + ' ' : ''}${r.im < 0 ? '−' : r.re ? '+' : ''}${r.re ? ' ' : ''}${im === '1' ? '' : im}i`
}

export type System = { type: 'one'; x: { exact?: string; v: number }[] } | { type: 'none' | 'many' }

/** Sistema lineare; ogni riga contiene i coefficienti e il termine noto. Calcolo esatto con frazioni. */
export function solveSystem(rows: number[][]): System {
  const n = rows.length
  const m = rows.map(r => {
    const ints = toIntegers(r)
    if (!ints) throw new RangeError('Coefficienti troppo grandi o troppo piccoli')
    return ints
  })
  let rank = 0
  for (let col = 0; col < n; col++) {
    const p = m.findIndex((r, i) => i >= rank && r[col] !== 0n)
    if (p < 0) continue
    ;[m[rank], m[p]] = [m[p], m[rank]]
    for (let i = 0; i < n; i++) {
      if (i === rank || m[i][col] === 0n) continue
      const a = m[rank][col], b = m[i][col]
      m[i] = m[i].map((v, j) => v * a - m[rank][j] * b)
      const g = m[i].reduce(gcd, 0n)
      if (g > 1n) m[i] = m[i].map(v => v / g)
    }
    rank++
  }
  if (rank < n) return { type: m.some(r => r.slice(0, n).every(v => v === 0n) && r[n] !== 0n) ? 'none' : 'many' }
  return { type: 'one', x: m.map((r, i) => ({ exact: fraction(r[n], r[i]), v: ratio(r[n], r[i]) })) }
}

/** Quoziente di interi anche enormi, senza passare per Infinity. */
function ratio(p: bigint, q: bigint): number {
  const k = Math.max(0, Math.max(String(abs(p)).length, String(abs(q)).length) - 300)
  const s = 10n ** BigInt(k)
  return Number(p / s) / Number(q / s) + 0
}

const SAMPLES = 20000

/** Cerca gli zeri di f in [a, b] per campionamento. 'all' = identità nell'intervallo. */
export function findRoots(g: Fn, a: number, b: number): number[] | 'all' {
  const f = (x: number) => { try { return g(x) } catch { return NaN } }
  const step = (b - a) / SAMPLES
  // L'arrotondamento tiene la griglia sui valori "tondi", così x = 2 viene provato esattamente
  const xs = Array.from({ length: SAMPLES + 1 }, (_, i) => Number((a + i * step).toPrecision(12)))
  const ys = xs.map(f)
  const real = ys.filter(y => !Number.isNaN(y))
  if (real.length > 10 && real.every(y => Math.abs(y) < 1e-12)) return 'all'
  const out: number[] = []

  const accept = (x: number, tol: number) => {
    // Preferisce il valore tondo vicino, se risolve almeno altrettanto bene
    const near = Number(x.toFixed(6))
    if (Math.abs(near - x) < 1e-6 && Math.abs(f(near)) <= Math.max(Math.abs(f(x)), 1e-14)) x = near
    if (Math.abs(f(x)) <= tol) out.push(x + 0)
  }

  for (let i = 0; i < xs.length; i++) {
    const y = ys[i]
    const p = ys[i - 1]
    // Accanto a uno zero esatto può essercene un altro più vicino del passo
    if (y === 0) {
      out.push(xs[i] + 0)
      if (i && p * f(xs[i] - step / 1000) < 0) cross(xs[i - 1], xs[i] - step / 1000)
      continue
    }
    if (!i) continue
    if (p === 0) {
      if (y * f(xs[i - 1] + step / 1000) < 0) cross(xs[i - 1] + step / 1000, xs[i])
      continue
    }
    if (Number.isNaN(p) !== Number.isNaN(y)) {
      // Bordo del dominio, come in √(x − 0,123) = 0
      let ok = Number.isNaN(p) ? xs[i] : xs[i - 1], bad = Number.isNaN(p) ? xs[i - 1] : xs[i]
      for (let k = 0; k < 80; k++) { const m = (ok + bad) / 2; if (Number.isNaN(f(m))) bad = m; else ok = m }
      if (Math.abs(f(ok)) < 1e-6) accept(ok, 1e-6)
      // Tra il bordo e il punto campionato può esserci ancora un cambio di segno
      const inside = Number.isNaN(p) ? xs[i] : xs[i - 1]
      if (f(ok) * f(inside) < 0) cross(Math.min(ok, inside), Math.max(ok, inside))
      continue
    }
    if (p * y < 0) { cross(xs[i - 1], xs[i]); continue }
    // Minimo di |f| senza cambio di segno: possibile radice doppia
    const q = ys[i - 2]
    if (i > 1 && Math.abs(p) <= Math.abs(q) && Math.abs(p) <= Math.abs(y) && p * q > 0 && p * y > 0) {
      let lo = xs[i - 2], hi = xs[i]
      for (let k = 0; k < 100; k++) {
        const m1 = lo + (hi - lo) * 0.382, m2 = lo + (hi - lo) * 0.618
        if (Math.abs(f(m1)) < Math.abs(f(m2))) hi = m2; else lo = m1
      }
      accept((lo + hi) / 2, 1e-11 * Math.min(1, Math.max(Math.abs(q), Math.abs(y)) * 1e4))
    }
  }

  function cross(lo: number, hi: number) {
    const start = Math.max(Math.abs(f(lo)), Math.abs(f(hi)))
    const up = f(hi) > 0
    for (let k = 0; k < 100; k++) {
      const m = (lo + hi) / 2
      if (m === lo || m === hi) break
      const v = f(m)
      if (Number.isNaN(v)) return
      if (v === 0) { lo = hi = m; break }
      if (v > 0 === up) hi = m; else lo = m
    }
    const x = Math.abs(f(lo)) < Math.abs(f(hi)) ? lo : hi
    // Negli asintoti (tan, 1/x) f cresce invece di annullarsi
    if (Math.abs(f(x)) < start) accept(x, start * 1e-3)
  }

  out.sort((p, q) => p - q)
  return out.filter((x, i) => !i || x - out[i - 1] > Math.max(1e-9, Math.abs(x) * 1e-9, step * 1e-3))
}
