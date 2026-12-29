type Child = globalThis.Node | string | null | undefined | false
type Props = Record<string, unknown>

/** Crea un elemento: `on*` diventano eventi, il resto attributi. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: (Child | Child[])[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener)
    else if (v === true) el.setAttribute(k, '')
    else if (v !== false && v != null) el.setAttribute(k, String(v))
  }
  for (const c of kids.flat()) if (c) el.append(c)
  return el
}

/** localStorage può mancare o essere pieno: l'app deve funzionare lo stesso. */
export const store = {
  get<T>(key: string, fallback: T): T {
    try {
      const s = localStorage.getItem('pc.' + key)
      return s === null ? fallback : (JSON.parse(s) as T)
    } catch { return fallback }
  },
  set(key: string, v: unknown) {
    try { localStorage.setItem('pc.' + key, JSON.stringify(v)) } catch { /* si perde solo la preferenza */ }
  },
}
