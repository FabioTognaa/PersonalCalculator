// Modello della formula visuale e suo calcolo.
// Una riga è una lista di nodi; un nodo con caselle contiene altre righe.

export type Row = Node[]
export interface Node {
  /** 'c' = simbolo singolo; gli altri sono strutture con caselle. */
  k: 'c' | 'frac' | 'pow' | 'sqrt' | 'root' | 'log' | 'abs' | 'par' | 'fn'
  v?: string
  s?: Row[]
}
export type AngleMode = 'DEG' | 'RAD'
export interface Ctx { mode: AngleMode; ans: number }
export type Fn = (x: number) => number

export class CalcError extends Error {}
/** La formula non è ancora completa: non è un errore da segnalare mentre si scrive. */
export class Incomplete extends CalcError {}

export const ch = (v: string): Node => ({ k: 'c', v })
const fail = (m: string): never => { throw new CalcError(m) }

function check(n: number): number {
  if (Number.isNaN(n)) fail('Non è un numero reale')
  if (!Number.isFinite(n)) fail('Numero troppo grande')
  return n
}

/** Somma che azzera il residuo binario (0,1 + 0,2 − 0,3 = 0). */
function add(a: number, b: number): number {
  const r = a + b
  return Math.abs(r) < 1e-15 * Math.max(Math.abs(a), Math.abs(b)) ? 0 : r
}

export function factorial(n: number): number {
  if (!Number.isInteger(n) || n < 0) fail('Il fattoriale vuole un intero ≥ 0')
  if (n > 170) fail('Numero troppo grande')
  let r = 1
  for (let i = 2; i <= n; i++) r *= i
  return r
}

export function nthRoot(x: number, n: number): number {
  if (n === 0) fail('Indice di radice non valido')
  if (x === 0 && n < 0) fail('Divisione per zero')
  const odd = Number.isInteger(n) && Math.abs(n % 2) === 1
  if (x < 0 && !odd) fail('Non è un numero reale')
  const m = Math.abs(x)
  let r = n === 2 ? Math.sqrt(m) : n === 3 ? Math.cbrt(m) : Math.pow(m, 1 / n)
  const near = Math.round(r)
  if (n > 0 && Math.pow(near, n) === m) r = near
  return x < 0 ? -r : r
}

function power(a: number, b: number): number {
  if (a === 0 && b < 0) fail('Divisione per zero')
  if (a === 0 && b === 0) fail('0⁰ non è definito')
  return check(Math.pow(a, b))
}

function logBase(x: number, b?: number): number {
  if (x <= 0) fail('Il logaritmo vuole un numero > 0')
  if (b === undefined) return Math.log(x)
  if (b <= 0 || b === 1) fail('Base del logaritmo non valida')
  const r = b === 10 ? Math.log10(x) : b === 2 ? Math.log2(x) : Math.log(x) / Math.log(b)
  const near = Math.round(r)
  return Math.abs(r - near) < 1e-13 * Math.max(1, Math.abs(r)) && Math.pow(b, near) === x ? near : r
}

const RAD = Math.PI / 180

function sincos(x: number, mode: AngleMode): [number, number] {
  if (mode === 'DEG') {
    const d = ((x % 360) + 360) % 360
    if (d % 90 === 0) return [[0, 1], [1, 0], [0, -1], [-1, 0]][d / 90] as [number, number]
    return [Math.sin(d * RAD), Math.cos(d * RAD)]
  }
  // sin(π) deve dare 0, non 1,2 × 10⁻¹⁶
  const snap = (v: number) => (Math.abs(x) > 1 && Math.abs(v) < 4e-16 * Math.abs(x) ? 0 : v)
  return [snap(Math.sin(x)), snap(Math.cos(x))]
}

const inUnit = (x: number) => (Math.abs(x) > 1 ? fail('Valore ammesso tra −1 e 1') : x)

const FUNCS: Record<string, (x: number, m: AngleMode) => number> = {
  sin: (x, m) => sincos(x, m)[0],
  cos: (x, m) => sincos(x, m)[1],
  tan: (x, m) => {
    const [s, c] = sincos(x, m)
    return c === 0 ? fail('Tangente non definita') : s / c
  },
  'sin⁻¹': (x, m) => Math.asin(inUnit(x)) / (m === 'DEG' ? RAD : 1),
  'cos⁻¹': (x, m) => Math.acos(inUnit(x)) / (m === 'DEG' ? RAD : 1),
  'tan⁻¹': (x, m) => Math.atan(x) / (m === 'DEG' ? RAD : 1),
  sinh: x => Math.sinh(x),
  cosh: x => Math.cosh(x),
  tanh: x => Math.tanh(x),
  'sinh⁻¹': x => Math.asinh(x),
  'cosh⁻¹': x => (x < 1 ? fail('Valore ammesso da 1 in su') : Math.acosh(x)),
  'tanh⁻¹': x => (Math.abs(x) >= 1 ? fail('Valore ammesso tra −1 e 1, esclusi') : Math.atanh(x)),
  ln: x => logBase(x),
  log: x => logBase(x, 10),
}

/** Trasforma una riga in una funzione di x. Lancia Incomplete se manca qualcosa. */
export function compile(row: Row, ctx: Ctx): Fn {
  let i = 0
  const sym = () => (row[i]?.k === 'c' ? row[i].v : undefined)
  const isDigit = (v?: string) => v !== undefined && /^[\d,]$/.test(v)
  const startsAtom = () => {
    const n = row[i]
    if (!n || n.k === 'pow') return false
    return n.k !== 'c' || isDigit(n.v) || ['π', 'e', 'x', 'Ans'].includes(n.v!)
  }

  function atom(): Fn {
    const n = row[i]
    if (!n) throw new Incomplete('Formula incompleta')
    if (n.k === 'c') {
      if (isDigit(n.v)) {
        let s = ''
        while (isDigit(sym())) { s += sym(); i++ }
        if (!/^(\d+,?\d*|,\d+)$/.test(s)) fail('Numero scritto male')
        const v = Number(s.replace(',', '.'))
        return () => v
      }
      if (n.v === 'π') { i++; return () => Math.PI }
      if (n.v === 'e') { i++; return () => Math.E }
      if (n.v === 'Ans') { i++; return () => ctx.ans }
      if (n.v === 'x') { i++; return x => x }
      throw new Incomplete('Formula incompleta')
    }
    if (n.k === 'pow') throw new Incomplete('Formula incompleta')
    i++
    const [a, b] = n.s!.map(r => compile(r, ctx))
    switch (n.k) {
      case 'par': return a
      case 'abs': return x => Math.abs(a(x))
      case 'sqrt': return x => nthRoot(a(x), 2)
      case 'root': return x => nthRoot(b(x), a(x))
      case 'log': return x => logBase(b(x), a(x))
      case 'frac': return x => {
        const d = b(x)
        return d === 0 ? fail('Divisione per zero') : a(x) / d
      }
      default: {
        const f = FUNCS[n.v!]
        return x => f(a(x), ctx.mode)
      }
    }
  }

  /** `pct` segnala che il termine è una percentuale pura: 100 + 10% = 110. */
  function postfix(): { f: Fn; pct: boolean } {
    let f = atom(), pct = false
    for (;;) {
      const g = f
      if (row[i]?.k === 'pow') {
        const p = compile(row[i].s![0], ctx)
        f = x => power(g(x), p(x)); pct = false
      } else if (sym() === '!') { f = x => factorial(g(x)); pct = false }
      else if (sym() === '%') { f = x => g(x) / 100; pct = true }
      else return { f, pct }
      i++
    }
  }

  function unary(): { f: Fn; pct: boolean } {
    if (sym() === '−') { i++; const { f } = unary(); return { f: x => -f(x), pct: false } }
    if (sym() === '+') { i++; return unary() }
    return postfix()
  }

  function term(): { f: Fn; pct: boolean } {
    let { f, pct } = unary()
    for (;;) {
      const g = f, op = sym()
      if (op === '×') { i++; const r = unary().f; f = x => g(x) * r(x) }
      else if (op === '÷') {
        i++
        const r = unary().f
        f = x => { const d = r(x); return d === 0 ? fail('Divisione per zero') : g(x) / d }
      } else if (startsAtom()) { const r = postfix().f; f = x => g(x) * r(x) }
      else return { f, pct }
      pct = false
    }
  }

  if (!row.length) throw new Incomplete('Formula incompleta')
  let f = term().f
  while (sym() === '+' || sym() === '−') {
    const sg = sym() === '+' ? 1 : -1
    i++
    const g = f, r = term()
    f = r.pct ? x => g(x) * (1 + sg * r.f(x)) : x => add(g(x), sg * r.f(x))
  }
  if (i < row.length) throw new Incomplete('Formula incompleta')
  return f
}

export function evaluate(row: Row, ctx: Ctx): number {
  const r = check(compile(row, ctx)(NaN))
  return r === 0 ? 0 : r
}

/** Un numero come nodi modificabili, tra parentesi quando serve. */
export function numberToRow(n: number): Row {
  const [m, e] = String(Number(n.toPrecision(15))).split('e')
  const digits = [...m.replace('.', ',').replace('-', '')].map(ch)
  const row: Row = n < 0 ? [ch('−'), ...digits] : digits
  if (e) row.push(ch('×'), ch('1'), ch('0'), { k: 'pow', s: [[...e.replace('+', '').replace('-', '−')].map(ch)] })
  return e || n < 0 ? [{ k: 'par', s: [row] }] : row
}

/** Sostituisce Ans con il suo valore, così la cronologia resta valida nel tempo. */
export function freezeAns(row: Row, ans: number): Row {
  return row.flatMap((n): Row => {
    if (n.k === 'c') return n.v === 'Ans' ? [{ k: 'par', s: [unwrap(numberToRow(ans))] }] : [n]
    return [{ ...n, s: n.s!.map(r => freezeAns(r, ans)) }]
  })
}
const unwrap = (r: Row): Row => (r.length === 1 && r[0].k === 'par' ? r[0].s![0] : r)
