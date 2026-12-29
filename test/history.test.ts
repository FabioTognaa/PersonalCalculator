import { beforeEach, expect, it, vi } from 'vitest'

const mem = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v) } })
const { loadHistory } = await import('../src/modes/calc.ts')

const DAY = 86400000, now = 1_800_000_000_000
const entry = (age: number) => ({ row: [{ k: 'c', v: '1' }], v: 1, t: now - age * DAY, m: 'DEG' })
beforeEach(() => mem.clear())

it('elimina i calcoli dopo 7 giorni e libera lo spazio', () => {
  mem.set('pc.history', JSON.stringify([entry(8), entry(7), entry(6), entry(0)]))
  expect(loadHistory(now)).toHaveLength(2)
  expect(JSON.parse(mem.get('pc.history')!)).toHaveLength(2)
})
it('tiene al massimo 50 calcoli', () => {
  mem.set('pc.history', JSON.stringify(Array.from({ length: 60 }, () => entry(1))))
  expect(loadHistory(now)).toHaveLength(50)
})
it('regge dati rovinati', () => {
  mem.set('pc.history', '{oops')
  expect(loadHistory(now)).toEqual([])
})
