import type { Match } from '../types'

/** Races have no score to guess. */
export const canGuess = (m: Match) => !!m.home && !!m.away && m.sport !== 'motorsport'

/** Highest score one side can be given, so the buttons and the server agree. */
export const MAX_SCORE = 200

/** Best guess first: the right winner, then the closest score, then whoever guessed first. */
export function rankGuesses<T extends { home: number; away: number; at: string }>(list: T[], [h, a]: [number, number]): T[] {
  const wrongWinner = (g: T) => Number(Math.sign(g.home - g.away) !== Math.sign(h - a))
  const off = (g: T) => Math.abs(g.home - h) + Math.abs(g.away - a)
  return [...list].sort((x, y) => wrongWinner(x) - wrongWinner(y) || off(x) - off(y) || x.at.localeCompare(y.at))
}

/** Where the buttons start: a likely score for the sport. */
export const usualScore = (m: Match): [number, number] => (m.sport === 'basketball' ? [80, 80] : m.sport === 'american-football' ? [20, 20] : [1, 1])
