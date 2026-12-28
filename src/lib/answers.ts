import { DEMO } from '../api/client'
import { getMatch } from '../data/demo'
import { statusOf } from './match'

/*
 * The answers someone gave to the questions on the first screen, for as long as
 * the tab is open: going back shows what they picked, and leaving for another
 * page and returning lands on the same question.
 */
const KEY = DEMO ? 'cc-demo-answers' : 'cc-answers'
const FIELDS = ['s', 'g', 'n', 'c', 'from'] as const
export type Answers = Partial<Record<(typeof FIELDS)[number], string>>

const read = (): { at: string; picked: Answers } => {
  try {
    return { at: '', picked: {}, ...JSON.parse(sessionStorage.getItem(KEY) ?? '{}') }
  } catch {
    return { at: '', picked: {} }
  }
}

export const lastAnswers = () => read().picked
/** Where Find should open. A game that is over is no longer an answer. */
export const findAddress = () => {
  const { at } = read()
  const m = getMatch(new URLSearchParams(at).get('g') ?? '')
  return new URLSearchParams(at).has('g') && (!m || statusOf(m, Date.now()) === 'finished') ? '/' : `/${at}`
}

export function rememberAnswers(params: URLSearchParams) {
  const picked = { ...read().picked }
  for (const f of FIELDS) {
    const v = params.get(f)
    if (v) picked[f] = v
  }
  const at = params.toString()
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ at: at && `?${at}`, picked }))
  } catch {
    /* private mode: the questions just start over */
  }
}
