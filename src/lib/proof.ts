import { t } from './i18n'
/**
 * Proof: how sure are we that this bar is really showing this game?
 *
 * Shared by the app and the API. It starts from who listed the game, then
 * fans standing in the bar move it up or down. The rules are deliberately
 * simple, so the score can be explained to a fan in one line per signal.
 */

/** 'called' = our team phoned the bar; 'lead' = the bar shows sport, but nobody has spoken for this game. A partner bar's own word needs no phone call. */
export type Source = 'venue' | 'called' | 'listed' | 'reported' | 'lead'

export interface CheckTally {
  /** Fans in the bar who say the game is on */
  yes: number
  /** Fans in the bar who say it is not */
  no: number
  soundOn: number
  soundOff: number
  /** How many of the above are seeded demo reports */
  seeded: number
}

export const NO_CHECKS: CheckTally = { yes: 0, no: 0, soundOn: 0, soundOff: 0, seeded: 0 }

/** A report only counts while it's fresh: screens get switched. */
export const CHECK_FRESH_MIN = 90
/** Reports open an hour before kick-off, when bars tune in. */
export const CHECK_OPENS_MIN = 60
/** You have to be this close to the bar to report on it. */
export const CHECK_RADIUS_KM = 0.3

const BASE: Record<Source, number> = { venue: 90, called: 65, listed: 45, reported: 30, lead: 10 }
const CEILING = 98

export type ProofLevel = 'sure' | 'likely' | 'unsure' | 'off'
export interface Proof {
  pct: number
  level: ProofLevel
  label: string
}

export function proofOf(source: Source, c: CheckTally = NO_CHECKS): Proof {
  const base = BASE[source]
  // Each extra fan closes 40% of the remaining doubt; each "it's not on" nearly halves the total.
  const up = base + (CEILING - base) * (1 - 0.6 ** c.yes)
  const pct = Math.round(up * 0.55 ** c.no)
  if (c.no > c.yes) return { pct: Math.min(pct, 20), level: 'off', label: t`Fans say it’s not on` }
  if (pct >= 80) return { pct, level: 'sure', label: t`Sure thing` }
  if (pct >= 60) return { pct, level: 'likely', label: t`Very likely` }
  return { pct, level: 'unsure', label: source === 'lead' ? t`Worth a call` : t`Not confirmed yet` }
}
