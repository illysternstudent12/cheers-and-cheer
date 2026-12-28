/*
 * English in the code, Hebrew from a dictionary keyed by the English.
 *   t`Which game?`            t`${n} people would come`   (key: "{} people would come")
 * A translation can reorder its values with {0}, {1}. Changing the language
 * reloads the page, so text can also be read once at import time.
 */
export type Lang = 'en' | 'he'
export const LANG_KEY = 'cc-lang'

// The server runs this file too, always in English.
const page = globalThis as { document?: unknown; localStorage?: { getItem(k: string): string | null }; navigator?: { language: string } }
function initial(): Lang {
  if (!page.document) return 'en'
  try {
    const saved = page.localStorage?.getItem(LANG_KEY)
    if (saved === 'he' || saved === 'en') return saved
  } catch {
    /* storage blocked: go by the phone */
  }
  return /^(he|iw)\b/i.test(page.navigator?.language ?? '') ? 'he' : 'en'
}
export const LANG: Lang = initial()
export const LOCALE = LANG === 'he' ? 'he-IL' : 'en-GB'

let dict: Record<string, string> = {}
export const useDictionary = (d: Record<string, string>) => void (dict = d)

type Value = string | number | null | undefined
export function t(s: TemplateStringsArray | string, ...values: Value[]): string {
  const key = typeof s === 'string' ? s : s.join('{}')
  let i = 0
  return (dict[key] ?? key).replace(/\{(\d*)\}/g, (_, n: string) => isolate(String(values[n ? Number(n) : i++] ?? '')))
}
/** A phone number inside a Hebrew sentence keeps its own direction. */
const isolate = (v: string) => (LANG === 'he' && /^\+?[\d -]{7,}$/.test(v) ? `\u2066${v}\u2069` : v)
/** One or many: plural(n, t`1 fan`, t`${n} fans`) */
export const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)

/** The server answers in English; find its sentence in the dictionary, values and all. */
export function tServer(text: string): string {
  if (LANG === 'en' || dict[text]) return t(text)
  const sides = text.split(' vs ')
  if (sides.length === 2 && sides.every((s) => dict[s])) return t`${t(sides[0])} vs ${t(sides[1])}`
  for (const key of Object.keys(dict)) {
    if (!key.includes('{}')) continue
    const m = text.match(new RegExp(`^${key.split('{}').map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+)')}$`))
    if (m && key.replace(/\{\}/g, '').length >= 5) return t(key.split('{}') as unknown as TemplateStringsArray, ...m.slice(1).map(tServer))
  }
  return text
}
