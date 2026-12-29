const SUP: Record<string, string> = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }
export const sup = (n: number | string) => String(n).replace(/[-\d]/g, c => SUP[c])

/** Separa le migliaia con il punto. */
export const group = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')

/** Numero in formato italiano, con al massimo `sig` cifre significative. */
export function fmt(n: number, sig = 12): string {
  if (!Number.isFinite(n)) return '—'
  if (n === 0) return '0'
  const exact = Number.isInteger(n) && Math.abs(n) < 1e15
  const r = exact ? n : Number(n.toPrecision(sig))
  const abs = Math.abs(r)
  const sign = r < 0 ? '−' : ''
  if (abs >= 1e15 || abs < 1e-9) {
    const [m, e] = abs.toExponential().split('e')
    return `${sign}${m.replace('.', ',')} × 10${sup(Number(e))}`
  }
  let s = String(abs)
  if (s.includes('e')) s = abs.toFixed(20).replace(/0+$/, '')
  const [i, d] = s.split('.')
  return sign + group(i) + (d ? ',' + d : '')
}

/** Decimali fissi, per gli importi. */
export function fmtFixed(n: number, dec = 2): string {
  if (!Number.isFinite(n)) return '—'
  if (Math.abs(n) >= 1e15) return fmt(n)
  const [i, d] = Math.abs(n).toFixed(dec).split('.')
  const zero = !/[1-9]/.test(i + (d ?? ''))
  return (n < 0 && !zero ? '−' : '') + group(i) + (d ? ',' + d : '')
}

/**
 * Legge un numero scritto a mano. Punto e virgola valgono entrambi come decimale;
 * se ci sono tutti e due, l'ultimo è il decimale e l'altro separa le migliaia.
 */
export function parseNum(text: string): number | null {
  let s = text.replace(/[\s']/g, '').replace(/−/g, '-')
  const c = s.lastIndexOf(','), d = s.lastIndexOf('.')
  if (c >= 0 && d >= 0) {
    const dec = c > d ? ',' : '.'
    s = s.replaceAll(dec === ',' ? '.' : ',', '')
  }
  // Più separatori uguali possono essere solo migliaia: 1.234.567
  if ((s.match(/[.,]/g) ?? []).length > 1) {
    if (!/^-?\d{1,3}([.,])\d{3}(\1\d{3})*$/.test(s)) return null
    s = s.replace(/[.,]/g, '')
  }
  s = s.replace(',', '.')
  return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : null
}
