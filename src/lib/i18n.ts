/*
 * English in the code, Hebrew from a dictionary keyed by the English.
 *   t`Which game?`            t`${n} people would come`   (key: "{} people would come")
 * A translation can reorder its values with {0}, {1}. Changing the language
 * reloads the page, so text can also be read once at import time.
 */
export type Lang = 'en' | 'he'
const KEY = 'cc-lang'

function initial(): Lang {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'he' || saved === 'en') return saved
    return /^(he|iw)\b/i.test(navigator.language) ? 'he' : 'en'
  } catch {
    return 'en'
  }
}
export const LANG: Lang = typeof window === 'undefined' ? 'en' : initial()
export const LOCALE = LANG === 'he' ? 'he-IL' : 'en-GB'

let dict: Record<string, string> = {}
export async function loadLanguage() {
  document.documentElement.lang = LANG
  document.documentElement.dir = LANG === 'he' ? 'rtl' : 'ltr'
  if (LANG === 'he') dict = (await import('./he')).HE
}
export function setLang(l: Lang) {
  try {
    localStorage.setItem(KEY, l)
  } catch {
    /* private mode: stays in the phone's language */
  }
  location.reload()
}

type Value = string | number
export function t(s: TemplateStringsArray | string, ...values: Value[]): string {
  const key = typeof s === 'string' ? s : s.join('{}')
  let i = 0
  return (dict[key] ?? key).replace(/\{(\d*)\}/g, (_, n: string) => String(values[n ? Number(n) : i++] ?? ''))
}
/** One or many: plural(n, t`1 fan`, t`${n} fans`) */
export const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)
