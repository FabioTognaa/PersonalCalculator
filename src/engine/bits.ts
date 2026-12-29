export type Base = 2 | 8 | 10 | 16
export type Bits = 8 | 16 | 32 | 64
export type BitOp = 'AND' | 'OR' | 'XOR' | '≪' | '≫'

export const wrap = (v: bigint, bits: Bits) => BigInt.asIntN(bits, v)

/** Le basi 2, 8 e 16 mostrano il complemento a due; la 10 il valore con segno. */
export function show(v: bigint, base: Base, bits: Bits): string {
  if (base === 10) return v.toString()
  return BigInt.asUintN(bits, v).toString(base).toUpperCase()
}

/** Aggiunge una cifra in coda; null se non è valida o non ci sta nei bit scelti. */
export function push(v: bigint, digit: string, base: Base, bits: Bits): bigint | null {
  const d = parseInt(digit, 16)
  if (Number.isNaN(d) || d >= base) return null
  if (base === 10) {
    const r = v * 10n + (v < 0n ? -BigInt(d) : BigInt(d))
    return wrap(r, bits) === r ? r : null
  }
  const u = BigInt.asUintN(bits, v) * BigInt(base) + BigInt(d)
  return u >> BigInt(bits) ? null : wrap(u, bits)
}

export function pop(v: bigint, base: Base, bits: Bits): bigint {
  return base === 10 ? v / 10n : wrap(BigInt.asUintN(bits, v) / BigInt(base), bits)
}

/** ≫ conserva il segno. Uno spostamento negativo o oltre i bit non ha senso: null. */
export function apply(a: bigint, op: BitOp, b: bigint, bits: Bits): bigint | null {
  if (op === '≪' || op === '≫') {
    if (b < 0n || b >= BigInt(bits)) return null
    return wrap(op === '≪' ? a << b : a >> b, bits)
  }
  return wrap(op === 'AND' ? a & b : op === 'OR' ? a | b : a ^ b, bits)
}
