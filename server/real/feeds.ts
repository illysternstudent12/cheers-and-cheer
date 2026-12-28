import type { SportId } from '../../src/types'
import { teamFromFeed } from './teams'

/*
 * Fixtures come from TheSportsDB's free API: at most 30 requests a minute, so
 * the refresher makes one request at a time (see index.ts).
 */
const API = 'https://www.thesportsdb.com/api/v1/json/123/'

export interface Feed {
  league: string
  id: number
  sport: SportId
  /** How many rounds to keep loaded, or 0 for leagues scheduled by date */
  rounds: number
  days?: number
}
export const FEEDS: Feed[] = [
  { league: 'ligat-haal', id: 4644, sport: 'football', rounds: 3 },
  { league: 'euroleague', id: 4546, sport: 'basketball', rounds: 2 },
  { league: 'ligat-winner', id: 4474, sport: 'basketball', rounds: 2 },
  { league: 'premier-league', id: 4328, sport: 'football', rounds: 3 },
  { league: 'ucl', id: 4480, sport: 'football', rounds: 2 },
  { league: 'la-liga', id: 4335, sport: 'football', rounds: 2 },
  { league: 'serie-a', id: 4332, sport: 'football', rounds: 2 },
  { league: 'bundesliga', id: 4331, sport: 'football', rounds: 1 },
  { league: 'nba', id: 4387, sport: 'basketball', rounds: 0, days: 4 },
  { league: 'nfl', id: 4391, sport: 'american-football', rounds: 1 },
]
export const feedOf = (league: string) => FEEDS.find((f) => f.league === league)

const ROUND_NAME: Record<string, string> = {
  'ligat-haal': 'Matchday',
  euroleague: 'Round',
  'ligat-winner': 'Round',
  'premier-league': 'Matchweek',
  ucl: 'League phase, matchday',
  'la-liga': 'Matchday',
  'serie-a': 'Matchday',
  bundesliga: 'Matchday',
  nfl: 'Week',
}

export interface Fixture {
  id: string
  league: string
  home: string
  away: string
  start: string
  stage: string
  state: 'upcoming' | 'live' | 'finished' | 'off'
  score: [number, number] | null
  /** Addresses of the two logos */
  badges?: [string, string]
}

interface FeedEvent {
  idEvent: string
  strHomeTeam: string | null
  strAwayTeam: string | null
  strHomeTeamBadge?: string | null
  strAwayTeamBadge?: string | null
  strTimestamp: string | null
  strStatus: string | null
  strPostponed: string | null
  intRound: string | null
  strSeason: string
  intHomeScore: string | number | null
  intAwayScore: string | number | null
}

/** Only ever show pictures from the feed's own image server. */
const badge = (u?: string | null) => (u && /^https:\/\/r2\.thesportsdb\.com\/images\/[\w./-]+\.png$/.test(u) ? u : '')

const DONE = /^(FT|AET|PEN|AOT|AP|Match Finished|Finished|Final)$/i
const OFF = /^(PST|POST|CANC|ABD|AWD|WO|TBD|Postponed|Cancelled|Abandoned)$/i
const NOT_YET = /^(NS|Not Started|)$/i

export function toFixture(e: FeedEvent, f: Feed): Fixture | null {
  if (!e.strHomeTeam || !e.strAwayTeam || !e.strTimestamp) return null
  const start = new Date(/[Z+]/.test(e.strTimestamp.slice(10)) ? e.strTimestamp : `${e.strTimestamp}Z`)
  if (Number.isNaN(start.getTime())) return null
  const st = e.strStatus ?? ''
  const state = e.strPostponed === 'yes' || OFF.test(st) ? 'off' : DONE.test(st) ? 'finished' : NOT_YET.test(st) ? 'upcoming' : 'live'
  const h = e.intHomeScore === null || e.intHomeScore === '' ? NaN : Number(e.intHomeScore)
  const a = e.intAwayScore === null || e.intAwayScore === '' ? NaN : Number(e.intAwayScore)
  const round = Number(e.intRound)
  const name = ROUND_NAME[f.league]
  return {
    id: `g${e.idEvent}`,
    league: f.league,
    home: e.strHomeTeam,
    away: e.strAwayTeam,
    start: start.toISOString(),
    stage: name && round > 0 && !(f.league === 'ucl' && round > 8) ? `${name} ${round}` : f.league === 'ucl' ? 'Knockout stage' : 'Regular season',
    state,
    score: state !== 'upcoming' && Number.isFinite(h) && Number.isFinite(a) ? [h, a] : null,
    badges: [badge(e.strHomeTeamBadge), badge(e.strAwayTeamBadge)],
  }
}

export type Get = (path: string) => Promise<FeedEvent[]>

/** Every call names itself with a generic client; nothing about the project or its users is sent. */
export const getFeed: Get = async (path) => {
  const r = await fetch(API + path, { headers: { 'user-agent': 'fixtures-client/1.0', accept: 'application/json' }, signal: AbortSignal.timeout(15_000) })
  if (!r.ok) throw new Error(`fixtures feed answered ${r.status}`)
  const j = (await r.json().catch(() => null)) as { events?: FeedEvent[] | null } | null
  return j?.events ?? []
}

/** Games stored before logos were kept can still borrow them from another game of the same team. */
const LOGOS = new Map<string, string>()
const logoKey = (league: string, name: string) => `${feedOf(league)!.sport}:${name}`
export function learnLogos(list: Pick<Fixture, 'home' | 'away' | 'league' | 'badges'>[]) {
  for (const f of list) {
    if (f.badges?.[0]) LOGOS.set(logoKey(f.league, f.home), f.badges[0])
    if (f.badges?.[1]) LOGOS.set(logoKey(f.league, f.away), f.badges[1])
  }
}

export const teamsOf = (x: Pick<Fixture, 'home' | 'away' | 'league'>) => {
  const team = (name: string) => {
    const t = teamFromFeed(name, feedOf(x.league)!.sport, x.league)
    const logo = LOGOS.get(logoKey(x.league, name))
    return logo ? { ...t, badge: logo } : t
  }
  return [team(x.home), team(x.away)] as const
}
