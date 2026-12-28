import { LANG, LANG_KEY, useDictionary, type Lang } from './i18n'

/** Runs before any screen is imported, so every text is read in the right language. */
export async function loadLanguage() {
  document.documentElement.lang = LANG
  document.documentElement.dir = LANG === 'he' ? 'rtl' : 'ltr'
  if (LANG === 'he') {
    const { HE, HE_NAMES } = await import('./he')
    useDictionary({ ...HE_NAMES, ...HE })
  }
}

export function setLang(l: Lang) {
  try {
    localStorage.setItem(LANG_KEY, l)
  } catch {
    /* private mode: stays in the phone's language */
  }
  location.reload()
}
