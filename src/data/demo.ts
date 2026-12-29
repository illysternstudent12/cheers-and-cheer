import type { City, CityId, League, Match, Showing, Sport, SportId, Team, Venue } from '../types'
import { inDemo, scheduleStart } from '../lib/demoClock'
import { badgeOf } from './badges'
import { VENUES, generateBroadcasts } from './venues'

/*
 * Demo schedule. Everything here is illustrative and is generated relative to
 * "now", so there is always something live, starting soon and coming up.
 */
export { VENUES }

/** True once a server with real fixtures and real bars has answered. */
export let REAL = false
/** When the real fixtures last changed */
export let CATALOG_AT = ''
export let NOTICE = inDemo
  ? 'This is a demo. The bars are real, but they haven’t joined yet. Games, offers, bookings and fan numbers are examples.'
  : 'Demo data — fixtures, times, broadcasters, venues and fan counts are illustrative.'

export const SPORTS: Sport[] = [
  { id: 'football', name: 'Football', noun: 'football games' },
  { id: 'basketball', name: 'Basketball', noun: 'basketball games' },
  { id: 'tennis', name: 'Tennis', noun: 'tennis matches' },
  { id: 'motorsport', name: 'Motorsport', noun: 'races' },
  { id: 'american-football', name: 'NFL', noun: 'NFL games' },
]

export const LEAGUES: League[] = [
  { id: 'ligat-haal', name: "Ligat Ha'Al", short: "Ligat Ha'Al", sport: 'football', region: 'Israel' },
  { id: 'premier-league', name: 'Premier League', short: 'Premier League', sport: 'football', region: 'England' },
  { id: 'la-liga', name: 'LaLiga', short: 'LaLiga', sport: 'football', region: 'Spain' },
  { id: 'serie-a', name: 'Serie A', short: 'Serie A', sport: 'football', region: 'Italy' },
  { id: 'bundesliga', name: 'Bundesliga', short: 'Bundesliga', sport: 'football', region: 'Germany' },
  { id: 'ucl', name: 'Champions League', short: 'UCL', sport: 'football', region: 'Europe' },
  { id: 'euroleague', name: 'EuroLeague', short: 'EuroLeague', sport: 'basketball', region: 'Europe' },
  { id: 'ligat-winner', name: 'Ligat Winner', short: 'Ligat Winner', sport: 'basketball', region: 'Israel' },
  { id: 'nba', name: 'NBA', short: 'NBA', sport: 'basketball', region: 'USA' },
  { id: 'atp-finals', name: 'ATP Finals', short: 'ATP Finals', sport: 'tennis', region: 'Turin' },
  { id: 'f1', name: 'Formula 1', short: 'F1', sport: 'motorsport', region: 'World' },
  { id: 'nfl', name: 'NFL', short: 'NFL', sport: 'american-football', region: 'USA' },
]

const team = (
  id: string,
  name: string,
  short: string,
  sport: SportId,
  league: string,
  city: string,
  colors: [string, string],
  aliases?: string[],
): Team => ({ id, name, short, sport, league, city, colors, aliases })

export const TEAMS: Team[] = [
  team('maccabi-tel-aviv', 'Maccabi Tel Aviv', 'MTA', 'football', 'ligat-haal', 'Tel Aviv', ['#F2C230', '#16337A'], ['maccabi', 'mta']),
  team('hapoel-tel-aviv', 'Hapoel Tel Aviv', 'HTA', 'football', 'ligat-haal', 'Tel Aviv', ['#C8202F', '#F3E9DA'], ['hapoel']),
  team('maccabi-haifa', 'Maccabi Haifa', 'MHA', 'football', 'ligat-haal', 'Haifa', ['#1E7A46', '#F3E9DA'], ['haifa']),
  team('beitar-jerusalem', 'Beitar Jerusalem', 'BEI', 'football', 'ligat-haal', 'Jerusalem', ['#F2D230', '#111111'], ['beitar']),
  team('hapoel-beer-sheva', "Hapoel Be'er Sheva", 'HBS', 'football', 'ligat-haal', "Be'er Sheva", ['#C8202F', '#1B1B1B'], ['beer sheva']),
  team('arsenal', 'Arsenal', 'ARS', 'football', 'premier-league', 'London', ['#D21F2B', '#F3E9DA'], ['gunners']),
  team('liverpool', 'Liverpool', 'LIV', 'football', 'premier-league', 'Liverpool', ['#B5121B', '#E9C46A'], ['reds']),
  team('man-city', 'Manchester City', 'MCI', 'football', 'premier-league', 'Manchester', ['#7DB4DE', '#1C2C5B'], ['city', 'man city']),
  team('man-united', 'Manchester United', 'MUN', 'football', 'premier-league', 'Manchester', ['#C8202F', '#F2C230'], ['man utd', 'united']),
  team('chelsea', 'Chelsea', 'CHE', 'football', 'premier-league', 'London', ['#1D4E9E', '#F3E9DA'], ['blues']),
  team('tottenham', 'Tottenham Hotspur', 'TOT', 'football', 'premier-league', 'London', ['#F3E9DA', '#1B2147'], ['spurs']),
  team('newcastle', 'Newcastle United', 'NEW', 'football', 'premier-league', 'Newcastle', ['#1B1B1B', '#F3E9DA'], ['magpies']),
  team('real-madrid', 'Real Madrid', 'RMA', 'football', 'la-liga', 'Madrid', ['#F3E9DA', '#C9A23A'], ['madrid', 'real']),
  team('barcelona', 'FC Barcelona', 'BAR', 'football', 'la-liga', 'Barcelona', ['#A2234F', '#1D4E9E'], ['barca', 'barça']),
  team('sevilla', 'Sevilla', 'SEV', 'football', 'la-liga', 'Seville', ['#F3E9DA', '#C8202F']),
  team('atletico', 'Atlético Madrid', 'ATM', 'football', 'la-liga', 'Madrid', ['#C8302F', '#3D2C22'], ['atleti', 'atletico']),
  team('inter', 'Inter', 'INT', 'football', 'serie-a', 'Milan', ['#1A3F8F', '#111111'], ['internazionale']),
  team('milan', 'AC Milan', 'MIL', 'football', 'serie-a', 'Milan', ['#C8202F', '#111111'], ['milan']),
  team('juventus', 'Juventus', 'JUV', 'football', 'serie-a', 'Turin', ['#F3E9DA', '#111111'], ['juve']),
  team('napoli', 'Napoli', 'NAP', 'football', 'serie-a', 'Naples', ['#3A8FD0', '#F3E9DA']),
  team('bayern', 'Bayern Munich', 'FCB', 'football', 'bundesliga', 'Munich', ['#D0213A', '#F3E9DA'], ['bayern']),
  team('dortmund', 'Borussia Dortmund', 'BVB', 'football', 'bundesliga', 'Dortmund', ['#F6D31A', '#111111'], ['bvb']),
  team('psg', 'Paris Saint-Germain', 'PSG', 'football', 'ucl', 'Paris', ['#1B2F5C', '#C8202F'], ['paris']),
  team('maccabi-bc', 'Maccabi Tel Aviv BC', 'MTA', 'basketball', 'euroleague', 'Tel Aviv', ['#F2C230', '#16337A'], ['maccabi basketball', 'maccabi']),
  team('hapoel-bc', 'Hapoel Tel Aviv BC', 'HTA', 'basketball', 'euroleague', 'Tel Aviv', ['#C8202F', '#F3E9DA'], ['hapoel basketball', 'hapoel']),
  team('real-madrid-bc', 'Real Madrid Baloncesto', 'RMB', 'basketball', 'euroleague', 'Madrid', ['#F3E9DA', '#5A2D82'], ['real madrid basketball']),
  team('panathinaikos', 'Panathinaikos', 'PAO', 'basketball', 'euroleague', 'Athens', ['#1E7A46', '#F3E9DA']),
  team('olympiacos', 'Olympiacos', 'OLY', 'basketball', 'euroleague', 'Piraeus', ['#C8202F', '#F3E9DA']),
  team('fenerbahce', 'Fenerbahçe', 'FEN', 'basketball', 'euroleague', 'Istanbul', ['#F2D230', '#1B2F5C'], ['fener']),
  team('lakers', 'Los Angeles Lakers', 'LAL', 'basketball', 'nba', 'Los Angeles', ['#5A2D82', '#F2B630'], ['lakers', 'la']),
  team('celtics', 'Boston Celtics', 'BOS', 'basketball', 'nba', 'Boston', ['#1E7A46', '#F3E9DA'], ['celtics']),
  team('warriors', 'Golden State Warriors', 'GSW', 'basketball', 'nba', 'San Francisco', ['#1D4E9E', '#F2C230'], ['warriors', 'dubs']),
  team('knicks', 'New York Knicks', 'NYK', 'basketball', 'nba', 'New York', ['#1D4E9E', '#C9A45C'], ['knicks']),
  team('nuggets', 'Denver Nuggets', 'DEN', 'basketball', 'nba', 'Denver', ['#1B2F5C', '#E9B23A'], ['nuggets']),
  team('thunder', 'Oklahoma City Thunder', 'OKC', 'basketball', 'nba', 'Oklahoma City', ['#2A7BC4', '#C9A45C'], ['thunder', 'okc']),
  team('eagles', 'Philadelphia Eagles', 'PHI', 'american-football', 'nfl', 'Philadelphia', ['#1A4D4A', '#C9BBA6'], ['eagles']),
  team('cowboys', 'Dallas Cowboys', 'DAL', 'american-football', 'nfl', 'Dallas', ['#1B2F5C', '#C9BBA6'], ['cowboys']),
  team('chiefs', 'Kansas City Chiefs', 'KC', 'american-football', 'nfl', 'Kansas City', ['#C8202F', '#F2C230'], ['chiefs']),
  team('bills', 'Buffalo Bills', 'BUF', 'american-football', 'nfl', 'Buffalo', ['#1D4E9E', '#C8202F'], ['bills']),
]

export const CITIES: City[] = [
  { id: 'tel-aviv', name: 'Tel Aviv', country: 'Israel', pilot: true, lat: 32.0745, lng: 34.7745, zoom: 14 },
  { id: 'jerusalem', name: 'Jerusalem', country: 'Israel', lat: 31.7795, lng: 35.2165, zoom: 14 },
  { id: 'haifa', name: 'Haifa', country: 'Israel', lat: 32.8105, lng: 34.9925, zoom: 14 },
  { id: 'london', name: 'London', country: 'UK', lat: 51.522, lng: -0.11, zoom: 13 },
  { id: 'barcelona', name: 'Barcelona', country: 'Spain', lat: 41.39, lng: 2.172, zoom: 14 },
  { id: 'new-york', name: 'New York', country: 'USA', lat: 40.733, lng: -73.982, zoom: 13 },
]

/** Cities with real bars that the local sample data doesn't cover. */
const MORE_CITIES: City[] = [
  { id: 'herzliya', name: 'Herzliya', country: 'Israel', lat: 32.1613, lng: 34.822, zoom: 13 },
  { id: 'netanya', name: 'Netanya', country: 'Israel', lat: 32.2803, lng: 34.8626, zoom: 14 },
  { id: 'modiin', name: 'Modi’in', country: 'Israel', lat: 31.8896, lng: 34.9647, zoom: 14 },
  { id: 'rishon', name: 'Rishon LeZion', country: 'Israel', lat: 31.9886, lng: 34.7723, zoom: 14 },
  { id: 'eilat', name: 'Eilat', country: 'Israel', lat: 29.5519, lng: 34.9565, zoom: 14 },
]
if (inDemo) CITIES.splice(0, Infinity, ...CITIES.filter((c) => c.country === 'Israel'), ...MORE_CITIES)
if (inDemo) for (const x of TEAMS) x.badge = badgeOf(x.id)

/* ------------------------------ schedule ------------------------------ */

const NOW = scheduleStart()
const TODAY = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate())

/** A fixed local time, `day` days from today. */
function at(day: number, time: string): Date {
  const [h, m] = time.split(':').map(Number)
  const d = new Date(TODAY)
  d.setDate(d.getDate() + day)
  d.setHours(h, m, 0, 0)
  return d
}
/** Minutes from now, rounded to five, so the demo always has live games. */
function rel(min: number): Date {
  const t = NOW.getTime() + min * 60_000
  const step = 5 * 60_000
  return new Date(Math.round(t / step) * step)
}

const LEAGUE_POP: Record<string, number> = { 'ligat-haal': 1.1, 'premier-league': 1, 'la-liga': 0.95, ucl: 1.3, 'serie-a': 0.55, bundesliga: 0.5, euroleague: 1.05, 'ligat-winner': 0.6, nba: 0.6, 'atp-finals': 0.35, f1: 0.45, nfl: 0.35 }
const CITY_POP: Partial<Record<CityId, number>> = { 'tel-aviv': 1, jerusalem: 0.45, haifa: 0.35, london: 0.9, barcelona: 0.6, 'new-york': 0.7 }

function cityWeight(league: string, city: City): number {
  let w = CITY_POP[city.id] ?? (inDemo ? 0.4 : 0)
  if (league === 'ligat-haal' && city.country !== 'Israel') w *= 0.15
  if (league === 'nba' || league === 'nfl') w *= city.id === 'new-york' ? 2.2 : 1
  if (league === 'premier-league' && city.id === 'london') w *= 1.6
  if (league === 'la-liga' && city.id === 'barcelona') w *= 1.7
  return w
}

const DURATION: Record<SportId, number> = { football: 115, basketball: 135, tennis: 150, motorsport: 120, 'american-football': 195 }

/** Tonight's big game. The demo is shown at any hour, so there it is always still ahead. */
function tonight(time: string): Date {
  const t = at(0, time)
  return inDemo && t.getTime() - NOW.getTime() < 2 * 3_600_000 ? rel(150) : t
}

interface Fixture {
  id: string
  league: string
  start: Date
  home?: string
  away?: string
  participants?: [string, string]
  title?: string
  stage: string
  broadcast: string
  final: [number, number]
  aliases?: string[]
  /** Popularity multiplier for derbies and big nights */
  boost?: number
}

const FIXTURES: Fixture[] = [
  { id: 'mta-hta', league: 'ligat-haal', start: rel(-58), home: 'maccabi-tel-aviv', away: 'hapoel-tel-aviv', stage: 'Matchday 11 · Tel Aviv derby', broadcast: 'Sport 5', final: [2, 1], aliases: ['tel aviv derby', 'derby'], boost: 2.4 },
  { id: 'pao-oly', league: 'euroleague', start: rel(-72), home: 'panathinaikos', away: 'olympiacos', stage: 'Round 9 · Derby of the eternal enemies', broadcast: 'Sport 5+', final: [84, 79], aliases: ['greek derby'] },
  { id: 'atp-sinner-zverev', league: 'atp-finals', start: rel(-40), participants: ['J. Sinner', 'A. Zverev'], title: 'Sinner vs Zverev', stage: 'Group stage', broadcast: 'Sport 1', final: [2, 0], aliases: ['sinner', 'zverev'] },
  { id: 'maccabi-bc-real', league: 'euroleague', start: rel(35), home: 'maccabi-bc', away: 'real-madrid-bc', stage: 'Round 9', broadcast: 'Sport 5', final: [91, 87], boost: 1.4 },
  { id: 'fen-hapoel-bc', league: 'euroleague', start: rel(95), home: 'fenerbahce', away: 'hapoel-bc', stage: 'Round 9', broadcast: 'Sport 5+', final: [82, 88], boost: 1.2 },
  { id: 'atp-alcaraz-fritz', league: 'atp-finals', start: at(0, '15:00'), participants: ['C. Alcaraz', 'T. Fritz'], title: 'Alcaraz vs Fritz', stage: 'Group stage', broadcast: 'Sport 1', final: [2, 1], aliases: ['alcaraz', 'fritz'] },
  { id: 'rma-bar', league: 'la-liga', start: tonight('22:00'), home: 'real-madrid', away: 'barcelona', stage: 'Matchday 13', broadcast: 'ONE', final: [2, 2], aliases: ['el clasico', 'el clásico', 'clasico', 'clásico'], boost: 1.9 },
  { id: 'hbs-mha', league: 'ligat-haal', start: at(1, '20:30'), home: 'hapoel-beer-sheva', away: 'maccabi-haifa', stage: 'Matchday 11', broadcast: 'Sport 5', final: [1, 1] },
  { id: 'nba-lal-gsw', league: 'nba', start: at(1, '05:30'), home: 'lakers', away: 'warriors', stage: 'Regular season', broadcast: 'Sport 1', final: [118, 112] },
  { id: 'bvb-fcb', league: 'bundesliga', start: at(1, '21:30'), home: 'dortmund', away: 'bayern', stage: 'Matchday 11 · Der Klassiker', broadcast: 'Sport 2', final: [2, 3], aliases: ['der klassiker', 'klassiker'] },
  { id: 'ars-tot', league: 'premier-league', start: at(2, '14:30'), home: 'arsenal', away: 'tottenham', stage: 'Matchweek 12 · North London derby', broadcast: 'Sport 5', final: [2, 0], aliases: ['north london derby', 'nld'], boost: 1.2 },
  { id: 'liv-mci', league: 'premier-league', start: at(2, '19:30'), home: 'liverpool', away: 'man-city', stage: 'Matchweek 12', broadcast: 'Sport 5', final: [1, 1], boost: 1.3 },
  { id: 'che-mun', league: 'premier-league', start: at(2, '17:00'), home: 'chelsea', away: 'man-united', stage: 'Matchweek 12', broadcast: 'Sport 5+', final: [3, 1] },
  { id: 'atm-sev', league: 'la-liga', start: at(2, '22:00'), home: 'atletico', away: 'sevilla', stage: 'Matchday 14', broadcast: 'ONE', final: [1, 2], boost: 1.1 },
  { id: 'inter-milan', league: 'serie-a', start: at(2, '21:45'), home: 'inter', away: 'milan', stage: 'Matchday 12 · Derby della Madonnina', broadcast: 'Sport 2', final: [1, 0], aliases: ['milan derby', 'derby della madonnina'] },
  { id: 'atp-sf', league: 'atp-finals', start: at(2, '15:00'), participants: ['J. Sinner', 'C. Alcaraz'], title: 'Semi-final 1', stage: 'Semi-finals', broadcast: 'Sport 1', final: [2, 1], aliases: ['sinner', 'alcaraz', 'semi final'] },
  { id: 'bei-mta', league: 'ligat-haal', start: at(3, '19:00'), home: 'beitar-jerusalem', away: 'maccabi-tel-aviv', stage: 'Matchday 12', broadcast: 'Sport 5', final: [0, 2], boost: 1.3 },
  { id: 'hta-mha', league: 'ligat-haal', start: at(3, '21:00'), home: 'hapoel-tel-aviv', away: 'maccabi-haifa', stage: 'Matchday 12', broadcast: 'Sport 5+', final: [1, 2] },
  { id: 'juv-nap', league: 'serie-a', start: at(3, '21:45'), home: 'juventus', away: 'napoli', stage: 'Matchday 12', broadcast: 'Sport 2', final: [1, 1] },
  { id: 'atp-final', league: 'atp-finals', start: at(3, '19:00'), participants: ['TBD', 'TBD'], title: 'ATP Finals — Final', stage: 'Final', broadcast: 'Sport 1', final: [2, 1], aliases: ['final'] },
  { id: 'nfl-phi-dal', league: 'nfl', start: at(3, '20:00'), home: 'eagles', away: 'cowboys', stage: 'Week 11', broadcast: 'Sport 1', final: [27, 24] },
  { id: 'nfl-kc-buf', league: 'nfl', start: at(3, '23:25'), home: 'chiefs', away: 'bills', stage: 'Week 11', broadcast: 'Sport 1', final: [31, 28] },
  { id: 'nba-bos-nyk', league: 'nba', start: at(4, '02:30'), home: 'celtics', away: 'knicks', stage: 'Regular season', broadcast: 'Sport 1', final: [108, 104] },
  { id: 'nba-den-okc', league: 'nba', start: at(5, '04:00'), home: 'nuggets', away: 'thunder', stage: 'Regular season', broadcast: 'Sport 1', final: [115, 121] },
  { id: 'mta-psg', league: 'ucl', start: at(5, '22:00'), home: 'maccabi-tel-aviv', away: 'psg', stage: 'League phase · MD5', broadcast: 'Sport 5', final: [1, 3], boost: 1.5 },
  { id: 'liv-rma', league: 'ucl', start: at(5, '22:00'), home: 'liverpool', away: 'real-madrid', stage: 'League phase · MD5', broadcast: 'Sport 5+', final: [2, 1], boost: 1.2 },
  { id: 'fcb-ars', league: 'ucl', start: at(6, '22:00'), home: 'bayern', away: 'arsenal', stage: 'League phase · MD5', broadcast: 'Sport 5', final: [2, 2] },
  { id: 'bar-inter', league: 'ucl', start: at(6, '22:00'), home: 'barcelona', away: 'inter', stage: 'League phase · MD5', broadcast: 'Sport 5+', final: [3, 2] },
  { id: 'mci-juv', league: 'ucl', start: at(6, '19:45'), home: 'man-city', away: 'juventus', stage: 'League phase · MD5', broadcast: 'Sport 2', final: [2, 0] },
  { id: 'hapoel-bc-pao', league: 'euroleague', start: at(7, '21:05'), home: 'hapoel-bc', away: 'panathinaikos', stage: 'Round 10', broadcast: 'Sport 5', final: [93, 86], boost: 1.2 },
  { id: 'oly-maccabi-bc', league: 'euroleague', start: at(8, '21:15'), home: 'olympiacos', away: 'maccabi-bc', stage: 'Round 10', broadcast: 'Sport 5', final: [80, 77], boost: 1.2 },
  { id: 'f1-vegas', league: 'f1', start: at(9, '06:00'), title: 'Las Vegas Grand Prix', stage: 'Race · Round 22', broadcast: 'Sport 2', final: [0, 0], aliases: ['vegas', 'grand prix', 'gp', 'formula 1'] },
  { id: 'mha-bei', league: 'ligat-haal', start: at(9, '20:30'), home: 'maccabi-haifa', away: 'beitar-jerusalem', stage: 'Matchday 13', broadcast: 'Sport 5', final: [2, 0] },
  { id: 'mun-liv', league: 'premier-league', start: at(9, '19:30'), home: 'man-united', away: 'liverpool', stage: 'Matchweek 13', broadcast: 'Sport 5', final: [0, 1], boost: 1.2 },
  { id: 'bar-rma-bc', league: 'euroleague', start: at(10, '21:00'), home: 'real-madrid-bc', away: 'fenerbahce', stage: 'Round 11', broadcast: 'Sport 5+', final: [88, 84] },
  { id: 'atp-djokovic-ruud', league: 'atp-finals', start: rel(-330), participants: ['N. Djokovic', 'C. Ruud'], title: 'Djokovic vs Ruud', stage: 'Group stage', broadcast: 'Sport 1', final: [2, 1], aliases: ['djokovic', 'ruud'] },
]

const sportOf = (league: string): SportId => LEAGUES.find((l) => l.id === league)?.sport ?? 'football'

export const MATCHES: Match[] = FIXTURES.map((f): Match => {
  const sport = sportOf(f.league)
  return {
    id: f.id,
    sport,
    league: f.league,
    home: f.home,
    away: f.away,
    title: f.title,
    participants: f.participants,
    stage: f.stage,
    start: f.start,
    durationMin: DURATION[sport],
    broadcast: f.broadcast,
    showings: [],
    aliases: f.aliases,
    final: f.final,
  }
}).sort((a, b) => a.start.getTime() - b.start.getTime())

const BOOST = new Map(FIXTURES.map((f) => [f.id, f.boost ?? 1]))
/** Teams that fill bars in Tel Aviv, used to rank real fixtures. */
export const BIG_GAMES: Record<string, number> = {
  'maccabi-tel-aviv': 1.5, 'hapoel-tel-aviv': 1.4, 'maccabi-bc': 1.5, 'hapoel-bc': 1.4, 'beitar-jerusalem': 1.2, 'maccabi-haifa': 1.25, 'hapoel-beer-sheva': 1.15,
  arsenal: 1.35, liverpool: 1.4, 'man-city': 1.35, 'man-united': 1.4, chelsea: 1.3, tottenham: 1.15, 'real-madrid': 1.55, barcelona: 1.55, atletico: 1.15,
  inter: 1.2, milan: 1.2, juventus: 1.2, napoli: 1.1, bayern: 1.3, dortmund: 1.15, psg: 1.3, lakers: 1.3, warriors: 1.3, celtics: 1.2, knicks: 1.2,
}
export const popularity = (m: Match) => (LEAGUE_POP[m.league] ?? 0.5) * (REAL ? (BIG_GAMES[m.home ?? ''] ?? 0.7) * (BIG_GAMES[m.away ?? ''] ?? 0.7) : (BOOST.get(m.id) ?? 1))

const HOSTS: Record<string, string> = { 'maccabi-tel-aviv': 'Yellow Wave TLV', 'maccabi-bc': 'Yellow Wave TLV', 'hapoel-tel-aviv': 'Red End Ultras', 'hapoel-bc': 'Red End Ultras', 'beitar-jerusalem': 'Gate 12 Club', 'maccabi-haifa': 'Green Apes Haifa', arsenal: 'North Bank Exiles', barcelona: 'Penya del Born', knicks: 'Garden Faithful' }

export const BROADCASTS = generateBroadcasts(
  MATCHES,
  popularity,
  (m, city) => cityWeight(m.league, CITIES.find((c) => c.id === city)!),
  (t) => HOSTS[t] ?? 'Local supporters',
)

// Per-city totals, derived from the listings so cards and the map always agree.
{
  const cityOf = new Map(VENUES.map((v) => [v.id, v.city]))
  for (const m of MATCHES) {
    const agg = new Map<CityId, Omit<Showing, 'city'>>()
    for (const b of BROADCASTS) {
      if (b.matchId !== m.id) continue
      const c = cityOf.get(b.venueId)!
      const cur = agg.get(c) ?? { venues: 0, fans: 0 }
      agg.set(c, { venues: cur.venues + 1, fans: cur.fans + b.fans })
    }
    m.showings = CITIES.filter((c) => agg.has(c.id)).map((c) => ({ city: c.id, ...agg.get(c.id)! }))
  }
}

/* ------------------------------- lookups ------------------------------- */

let teamById = new Map(TEAMS.map((t) => [t.id, t]))
const leagueById = new Map(LEAGUES.map((l) => [l.id, l]))
const cityById = new Map(CITIES.map((c) => [c.id, c]))
let matchById = new Map(MATCHES.map((m) => [m.id, m]))
let venueById = new Map(VENUES.map((v) => [v.id, v]))

export const getTeam = (id?: string): Team | undefined => (id ? teamById.get(id) : undefined)
export const getLeague = (id: string): League => leagueById.get(id)!
export const getCity = (id: CityId): City => cityById.get(id)!
export const getMatch = (id: string): Match | undefined => matchById.get(id)
export const getVenue = (id: string): Venue | undefined => venueById.get(id)

/* ------------------------------ real data ------------------------------ */

export type WireMatch = Pick<Match, 'id' | 'sport' | 'league' | 'home' | 'away' | 'stage' | 'state' | 'score'> & { start: string }
export interface Catalog {
  real: true
  at: string
  teams: Team[]
  matches: WireMatch[]
  venues: Venue[]
}

const ALL = { sports: [...SPORTS], leagues: [...LEAGUES], cities: [...new Set([...CITIES, ...MORE_CITIES])] }
for (const c of MORE_CITIES) cityById.set(c.id, c)

/** Swaps the demo schedule for real fixtures and bars, in place, so every module that imported it sees the change. */
export function installCatalog(c: Catalog) {
  const demoTeams = REAL ? [] : TEAMS.splice(0)
  const teams = new Map([...demoTeams.filter((t) => ['nba', 'nfl'].includes(t.league)), ...TEAMS.splice(0), ...c.teams].map((t) => [t.id, t]))
  REAL = true
  CATALOG_AT = c.at
  NOTICE = 'Games come from TheSportsDB and bar locations from OpenStreetMap contributors. Team logos belong to their clubs. Kick-off times can move, so check before you go.'
  TEAMS.push(...teams.values())
  MATCHES.splice(0, Infinity, ...c.matches.map((m): Match => ({ ...m, start: new Date(m.start), durationMin: DURATION[m.sport], broadcast: '', showings: [], final: [0, 0] })))
  MATCHES.sort((a, b) => a.start.getTime() - b.start.getTime())
  VENUES.splice(0, Infinity, ...c.venues)
  BROADCASTS.splice(0)
  CITIES.splice(0, Infinity, ...ALL.cities.filter((x) => c.venues.some((v) => v.city === x.id)))
  const played = new Set(MATCHES.map((m) => m.sport))
  SPORTS.splice(0, Infinity, ...ALL.sports.filter((s) => played.has(s.id)))
  const leagues = new Set(MATCHES.map((m) => m.league))
  LEAGUES.splice(0, Infinity, ...ALL.leagues.filter((l) => leagues.has(l.id)))
  teamById = new Map(TEAMS.map((t) => [t.id, t]))
  matchById = new Map(MATCHES.map((m) => [m.id, m]))
  venueById = new Map(VENUES.map((v) => [v.id, v]))
}
