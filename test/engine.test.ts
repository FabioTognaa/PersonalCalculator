import { describe, expect, it } from 'vitest'
import { ch, compile, evaluate, freezeAns, numberToRow, type AngleMode, type Node, type Row } from '../src/engine/expr.ts'
import { fmt, fmtFixed, parseNum } from '../src/engine/num.ts'
import { findRoots, polyRoots, rootText, solveSystem, type Root } from '../src/engine/solve.ts'
import * as c from '../src/engine/convert.ts'
import * as b from '../src/engine/bits.ts'

const r = (...p: (string | Node)[]): Row => p.flatMap(x => (typeof x === 'string' ? [...x].map(ch) : [x]))
const n = (k: Node['k'], ...s: Row[]): Node => ({ k, s })
const fn = (v: string, s: Row): Node => ({ k: 'fn', v, s: [s] })
const ev = (row: Row, mode: AngleMode = 'DEG', ans = 0) => evaluate(row, { mode, ans })
const show = (row: Row, mode?: AngleMode) => fmt(ev(row, mode))

describe('espressioni', () => {
  it('precedenze e segni', () => {
    expect(ev(r('2+3×4'))).toBe(14)
    expect(ev(r('−2', n('pow', r('2'))))).toBe(-4)
    expect(ev(r(n('par', r('−2')), n('pow', r('2'))))).toBe(4)
    expect(ev(r('2×−3'))).toBe(-6)
    expect(ev(r('8÷4÷2'))).toBe(1)
    expect(ev(r('2', n('par', r('3+1'))))).toBe(8)
    expect(show(r('2π'))).toBe('6,28318530718')
    expect(ev(r('2', n('pow', r('3', n('pow', r('2'))))))).toBe(512)
  })
  it('arrotondamenti', () => {
    expect(show(r('0,1+0,2'))).toBe('0,3')
    expect(ev(r('0,1+0,2−0,3'))).toBe(0)
    expect(show(r('1÷3×3'))).toBe('1')
    expect(show(r('123456789×1000'))).toBe('123.456.789.000')
  })
  it('percentuali', () => {
    expect(ev(r('100+10%'))).toBeCloseTo(110)
    expect(ev(r('100−20%'))).toBe(80)
    expect(ev(r('200×10%'))).toBe(20)
    expect(ev(r('50%'))).toBe(0.5)
  })
  it('goniometria', () => {
    expect(show(r(fn('sin', r('30'))))).toBe('0,5')
    expect(ev(r(fn('sin', r('180'))))).toBe(0)
    expect(ev(r(fn('cos', r('90'))))).toBe(0)
    expect(show(r(fn('tan', r('45'))))).toBe('1')
    expect(ev(r(fn('sin', r('π'))), 'RAD')).toBe(0)
    expect(() => ev(r(fn('tan', r('90'))))).toThrow('Tangente')
    expect(() => ev(r(fn('tan', r(n('frac', r('π'), r('2'))))), 'RAD')).toThrow('Tangente')
    expect(show(r(fn('sin⁻¹', r('0,5'))))).toBe('30')
    expect(() => ev(r(fn('cos⁻¹', r('2'))))).toThrow()
  })
  it('radici, logaritmi, fattoriale', () => {
    expect(ev(r(n('root', r('3'), r('−8'))))).toBe(-2)
    expect(ev(r(n('root', r('4'), r('81'))))).toBe(3)
    expect(() => ev(r(n('sqrt', r('−1'))))).toThrow('reale')
    expect(ev(r(n('log', r('3'), r('243'))))).toBe(5)
    expect(ev(r(fn('log', r('1000'))))).toBe(3)
    expect(ev(r('5!'))).toBe(120)
    expect(() => ev(r('171!'))).toThrow('grande')
    expect(() => ev(r('2,5!'))).toThrow()
  })
  it('errori e formule incomplete', () => {
    expect(() => ev(r('1÷0'))).toThrow('Divisione per zero')
    for (const bad of [r('2+'), r(), r('×3'), r(n('frac', r('1'), r())), r(n('pow', r('2')))]) expect(() => ev(bad)).toThrow('incompleta')
    expect(() => ev(r('1,2,3'))).toThrow('scritto male')
  })
  it('Ans', () => {
    const row = [ch('Ans'), ...r('×2')]
    expect(ev(row, 'DEG', 45)).toBe(90)
    expect(ev(freezeAns(row, -45))).toBe(-90)
    for (const v of [0.1, -3.5, 1.5e20, -2e-12]) expect(ev(numberToRow(v))).toBeCloseTo(v, 14)
  })
})

describe('numeri', () => {
  it('formato', () => {
    expect(fmt(1234567.5)).toBe('1.234.567,5')
    expect(fmt(-0.00000012)).toBe('−0,00000012')
    expect(fmt(1.5e20)).toBe('1,5 × 10²⁰')
    expect(fmtFixed(1234.567)).toBe('1.234,57')
    expect(fmtFixed(-0.001)).toBe('0,00')
  })
  it('lettura', () => {
    expect(parseNum('1,5')).toBe(1.5)
    expect(parseNum('1.5')).toBe(1.5)
    expect(parseNum('1.234,5')).toBe(1234.5)
    expect(parseNum('1.234.567')).toBe(1234567)
    for (const bad of ['', 'abc', '1,2,3', '-', ',']) expect(parseNum(bad)).toBeNull()
  })
})

describe('equazioni', () => {
  const txt = (co: number[]) => (polyRoots(co) as Root[]).map(x => x.exact ?? rootText(x))
  it('forma esatta', () => {
    expect(txt([2, -3])).toEqual(['3/2'])
    expect(txt([1, -5, 6])).toEqual(['2', '3'])
    expect(txt([1, -2, -1])).toEqual(['1 − √2', '1 + √2'])
    expect(txt([1, 0, 1])).toEqual(['−i', 'i'])
    expect(txt([1, 2, 5])).toEqual(['−1 − 2i', '−1 + 2i'])
    expect(txt([1, 1, 1])).toEqual(['(−1 − i√3)/2', '(−1 + i√3)/2'])
    expect(txt([0.5, 0, -1])).toEqual(['−√2', '√2'])
    expect(txt([-1, 0, 4])).toEqual(['−2', '2'])
  })
  it('terzo grado', () => {
    expect(txt([1, -6, 11, -6])).toEqual(['1', '2', '3'])
    expect(txt([1, -3, 3, -1])).toEqual(['1'])
    expect(txt([1, 0, 0, -1])).toEqual(['1', '(−1 − i√3)/2', '(−1 + i√3)/2'])
    expect(txt([4, 0, -3, -1])).toEqual(['−1/2', '1'])
    expect((polyRoots([1, 0, -3, 1]) as Root[]).map(x => +x.re.toFixed(6))).toEqual([-1.879385, 0.347296, 1.532089])
  })
  it('valori approssimati coerenti con il polinomio', () => {
    for (const co of [[1, -1e6, 1], [3, 7, -11], [2, -4, 5, 9], [-1, 2, 3, -7], [0.3, 1.7, -2.2, 0.1]])
      for (const x of polyRoots(co) as Root[]) {
        if (x.im) continue
        const v = co.reduce((s, k) => s * x.re + k, 0), scale = co.reduce((s, k) => s * Math.abs(x.re) + Math.abs(k), 0)
        expect(Math.abs(v) / scale).toBeLessThan(1e-12)
      }
  })
  it('casi degeneri', () => {
    expect(polyRoots([0, 0])).toBe('all')
    expect(polyRoots([0, 5])).toEqual([])
  })
  it('sistemi', () => {
    expect(solveSystem([[1, 1, 3], [1, -1, 1]])).toMatchObject({ type: 'one', x: [{ exact: '2' }, { exact: '1' }] })
    expect(solveSystem([[0, 2, 1, 7], [1, 1, 1, 6], [2, 0, -1, -1]])).toMatchObject({ x: [{ exact: '1' }, { exact: '2' }, { exact: '3' }] })
    expect(solveSystem([[1, 1, 1], [2, 2, 3]]).type).toBe('none')
    expect(solveSystem([[1, 1, 1], [2, 2, 2]]).type).toBe('many')
  })
  const free = (l: Row, rr: Row, a = -100, z = 100) => {
    const ctx = { mode: 'RAD' as const, ans: 0 }, f = compile(l, ctx), g = compile(rr, ctx)
    return findRoots(x => f(x) - g(x), a, z)
  }
  it('equazione libera', () => {
    expect((free(r(fn('sin', r('x'))), r(n('frac', r('x'), r('2')))) as number[]).map(x => +x.toFixed(6))).toEqual([-1.895494, 0, 1.895494])
    expect(free(r('x', n('pow', r('2'))), r('4'))).toEqual([-2, 2])
    expect(free(r(n('par', r('x−1,2345')), n('pow', r('2'))), r('0'))).toEqual([1.2345])
    expect(free(r(n('frac', r('1'), r('x'))), r('0'))).toEqual([])
    expect(free(r(n('sqrt', r('x−0,123'))), r('0'))).toEqual([0.123])
    expect(free(r('2x'), r('x+x'))).toBe('all')
    expect(free(r('x', n('pow', r('2'))), r('−1'))).toEqual([])
    expect((free(r(fn('tan', r('x'))), r('0'), -7, 7) as number[]).map(x => +(x / Math.PI).toFixed(6))).toEqual([-2, -1, 0, 1, 2])
    expect((free(r('x', n('pow', r('2'))), r('0,0001x')) as number[])).toEqual([0, 0.0001])
  })
})

describe('conversioni', () => {
  it('romani', () => {
    for (let i = 1; i < 4000; i++) expect(c.fromRoman(c.toRoman(i)!)).toBe(i)
    expect(c.toRoman(1994)).toBe('MCMXCIV')
    for (const bad of ['IIII', 'IC', 'VX', 'MMMM', '', 'A']) expect(c.fromRoman(bad)).toBeNull()
  })
  it('combinatoria', () => {
    expect(c.factB(5)).toBe(120n)
    expect(c.dispositions(5, 2)).toBe(20n)
    expect(c.dispositionsRep(5, 2)).toBe(25n)
    expect(c.combinations(90, 6)).toBe(622614630n)
    expect(c.combinationsRep(5, 2)).toBe(15n)
    expect(c.combinations(2, 5)).toBe(0n)
    expect(c.permutationsRep(10, [3, 2, 2])).toBe(151200n) // MATEMATICA
  })
  it('interessi', () => {
    expect(c.simpleInterest(1000, 5, 3).total).toBe(1150)
    expect(c.compoundInterest(1000, 5, 3, 1).total).toBeCloseTo(1157.625, 6)
    let v = 1000
    for (let i = 0; i < 24; i++) v = v * (1 + 0.06 / 12) + 100
    const got = c.compoundInterest(1000, 6, 2, 12, 100)
    expect(got.total).toBeCloseTo(v, 6)
    expect(got.paid).toBe(3400)
    expect(c.compoundInterest(1000, 0, 2, 12, 100).total).toBe(3400)
  })
  it('inflazione: coefficienti ISTAT pubblicati', () => {
    expect(c.inflation(100000, 'EUR', 1975, 2025).value).toBeCloseTo((100000 * 12.4564) / 1936.27, 1)
    const back = c.inflation(c.inflation(100, 'EUR', 2025, 1950).value, 'EUR', 1950, 2025).value
    expect(back).toBeCloseTo(100, 8)
    expect(c.inflation(1, 'USD', 1975, 2025).value).toBeCloseTo(5.98, 1)
    expect(c.cpiRange('EUR')).toEqual([1900, 2025])
  })
  it('scarpe', () => {
    const find = (w: c.Who, eu: string) => c.shoeTable(w).find(s => s.eu === eu)
    expect(find('uomo', '42')).toEqual({ eu: '42', uk: '8', us: '9', cm: '26,5' })
    expect(find('donna', '38')).toMatchObject({ uk: '5', us: '7' })
    expect(find('bambino', '30')).toMatchObject({ uk: '11,5C', us: '12,5C' })
  })
  it('date', () => {
    const d = (s: string) => c.parseDate(s)!
    expect(c.dateDiff(d('2024-02-28'), d('2024-03-01')).days).toBe(2)
    expect(c.dateDiff(d('2026-12-29'), d('2025-11-15'))).toMatchObject({ y: 1, m: 1, d: 14 })
    expect(c.dateDiff(d('2024-01-31'), d('2024-03-01'))).toMatchObject({ m: 1, d: 1 })
    expect(c.addMonths(d('2026-01-31'), 1)).toBe(d('2026-02-28'))
  })
})

describe('sviluppatore', () => {
  it('basi e segno', () => {
    expect(b.show(-1n, 16, 8)).toBe('FF')
    expect(b.show(-1n, 2, 8)).toBe('11111111')
    expect(b.show(255n, 8, 16)).toBe('377')
    expect(b.push(15n, 'F', 16, 8)).toBe(-1n)
    expect(b.push(-1n, '0', 16, 8)).toBeNull()
    expect(b.push(12n, '8', 10, 8)).toBeNull()
    expect(b.push(-12n, '8', 10, 8)).toBe(-128n)
    expect(b.push(0n, '2', 2, 8)).toBeNull()
    expect(b.pop(-1n, 16, 8)).toBe(15n)
  })
  it('operazioni', () => {
    expect(b.apply(12n, 'AND', 10n, 32)).toBe(8n)
    expect(b.apply(12n, 'XOR', 10n, 32)).toBe(6n)
    expect(b.apply(1n, '≪', 7n, 8)).toBe(-128n)
    expect(b.apply(-8n, '≫', 1n, 8)).toBe(-4n)
    expect(b.apply(1n, '≪', 8n, 8)).toBeNull()
  })
})
