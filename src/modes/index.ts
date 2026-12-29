import { calc } from './calc.ts'
import { dev } from './dev.ts'
import { equations } from './equations.ts'
import { angles, combo, dates, inflation, interest, percent, roman, shoes } from './misc.ts'
import { data, temperature, units } from './units.ts'

export interface Mode {
  id: string
  name: string
  icon: string
  /** Riempie la pagina; `head` è lo spazio nella barra in alto. Restituisce la pulizia da fare all'uscita. */
  mount: (root: HTMLElement, head: HTMLElement) => void | (() => void)
}

export const MODES: Mode[] = [calc, equations, dev, combo, angles, roman, shoes, temperature, interest, inflation, percent, units, dates, data]
