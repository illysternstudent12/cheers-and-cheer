import { TEAMS } from '../../src/data/demo'
import type { SportId, Team } from '../../src/types'
import fromLogos from './colors.json' with { type: 'json' }

/*
 * Names from the fixtures feed → the app's teams. Teams that are already in
 * src/data/demo.ts keep their ids, so fans who follow them keep following.
 * Anything not listed here still works: it gets a short code and a colour pair.
 */

/** Feed name → existing team id */
const SAME: Record<string, string> = {
  'Hapoel Tel-Aviv': 'hapoel-tel-aviv',
  "Hapoel Be'er Sheva": 'hapoel-beer-sheva',
  Barcelona: 'barcelona',
  'Inter Milan': 'inter',
  'Panathinaikos BC': 'panathinaikos',
  'Olympiacos BC': 'olympiacos',
  'Fenerbahçe Basketbol': 'fenerbahce',
}

type Row = [name: string, short: string, c1: string, c2: string, ...aliases: string[]]
const FOOTBALL: Row[] = [
  // Ligat Ha'Al
  ['Bnei Sakhnin', 'SAK', '#C8202F', '#F3E9DA', 'sakhnin', 'בני סכנין', 'סכנין'],
  ['Hapoel Haifa', 'HHA', '#C8202F', '#111111', 'הפועל חיפה'],
  ['Maccabi Netanya', 'NET', '#F2C230', '#111111', 'netanya', 'מכבי נתניה', 'נתניה'],
  ['Hapoel Petah Tikva', 'HPT', '#1D4E9E', '#F3E9DA', 'הפועל פתח תקווה', 'הפועל פתח תקוה'],
  ['Hapoel Ramat Gan', 'HRG', '#C8202F', '#F3E9DA', 'הפועל רמת גן'],
  ['Hapoel Ironi Kiryat Shmona', 'KSH', '#1D4E9E', '#F3E9DA', 'kiryat shmona', 'קרית שמונה', 'קריית שמונה'],
  ['Hapoel Jerusalem', 'HJE', '#C8202F', '#111111', 'הפועל ירושלים'],
  ['Ironi Tiberias', 'TIB', '#1D4E9E', '#F2C230', 'tiberias', 'עירוני טבריה', 'טבריה'],
  ['Maccabi Petah Tikva', 'MPT', '#1D4E9E', '#F3E9DA', 'מכבי פתח תקווה', 'מכבי פתח תקוה'],
  // Premier League
  ['Everton', 'EVE', '#1D4E9E', '#F3E9DA', 'toffees', 'אברטון'],
  ['Brighton and Hove Albion', 'BHA', '#1D4E9E', '#F3E9DA', 'brighton', 'ברייטון'],
  ['Hull City', 'HUL', '#E9A23B', '#111111', 'hull'],
  ['Leeds United', 'LEE', '#F3E9DA', '#1D4E9E', 'leeds', 'לידס'],
  ['Sunderland', 'SUN', '#C8202F', '#F3E9DA', 'סנדרלנד'],
  ['Nottingham Forest', 'NFO', '#C8202F', '#F3E9DA', 'forest', 'נוטינגהאם'],
  ['Fulham', 'FUL', '#F3E9DA', '#111111', 'פולהאם'],
  ['Crystal Palace', 'CRY', '#1D4E9E', '#C8202F', 'palace', 'קריסטל פאלאס'],
  ['Bournemouth', 'BOU', '#C8202F', '#111111', 'בורנמות'],
  ['Ipswich Town', 'IPS', '#1D4E9E', '#F3E9DA', 'ipswich'],
  ['Aston Villa', 'AVL', '#7A1F3D', '#8FC1E8', 'villa', 'אסטון וילה'],
  ['Coventry City', 'COV', '#7DB4DE', '#F3E9DA', 'coventry'],
  ['Brentford', 'BRE', '#C8202F', '#F3E9DA', 'ברנטפורד'],
  // Spain, Italy, Germany, Europe
  ['Real Betis', 'BET', '#1E7A46', '#F3E9DA', 'betis', 'בטיס'],
  ['Real Sociedad', 'RSO', '#1D4E9E', '#F3E9DA', 'sociedad', 'סוסיאדד'],
  ['Athletic Bilbao', 'ATH', '#C8202F', '#F3E9DA', 'bilbao', 'בילבאו'],
  ['Villarreal', 'VIL', '#F2D230', '#1D4E9E', 'ויאריאל'],
  ['Valencia', 'VAL', '#F3E9DA', '#111111', 'ולנסיה'],
  ['Roma', 'ROM', '#8E1F2F', '#F2C230', 'as roma', 'רומא'],
  ['Lazio', 'LAZ', '#8FC1E8', '#F3E9DA', 'לאציו'],
  ['Atalanta', 'ATA', '#1D4E9E', '#111111', 'אטאלנטה'],
  ['Como', 'COM', '#1D4E9E', '#F3E9DA', 'קומו'],
  ['RB Leipzig', 'RBL', '#F3E9DA', '#C8202F', 'leipzig', 'לייפציג'],
  ['Bayer Leverkusen', 'B04', '#C8202F', '#111111', 'leverkusen', 'לברקוזן'],
  ['Galatasaray', 'GAL', '#A2234F', '#F2B630', 'גלאטסראיי'],
  ['Sporting CP', 'SCP', '#1E7A46', '#F3E9DA', 'sporting', 'sporting lisbon'],
]
const BASKETBALL: Row[] = [
  ['Hapoel Jerusalem BC', 'HJE', '#C8202F', '#111111', 'hapoel jerusalem', 'הפועל ירושלים'],
  ['Hapoel Holon', 'HOL', '#7A3FA0', '#F2C230', 'holon', 'הפועל חולון', 'חולון'],
  ['Bnei Herzliya', 'HER', '#1D4E9E', '#F3E9DA', 'herzliya', 'בני הרצליה', 'הרצליה'],
  ['Maccabi Rishon LeZion', 'RLZ', '#E9A23B', '#1D4E9E', 'rishon', 'מכבי ראשון לציון', 'ראשון לציון'],
  ['Hapoel Beer Sheva BC', 'HBS', '#C8202F', '#F3E9DA', 'הפועל באר שבע'],
  ['Hapoel Eilat BC', 'EIL', '#C8202F', '#F3E9DA', 'eilat', 'הפועל אילת'],
  ['Hapoel Galil Elyon', 'GAL', '#C8202F', '#F3E9DA', 'galil', 'הפועל גליל עליון'],
  ['Ironi Ness Ziona BC', 'NZI', '#F2C230', '#111111', 'ness ziona', 'נס ציונה'],
  ['Maccabi Ironi Ramat Gan', 'MRG', '#1D4E9E', '#F3E9DA', 'ramat gan', 'מכבי רמת גן'],
  ['Baskonia', 'BKN', '#1D4E9E', '#C8202F', 'באסקוניה'],
  ['Valencia Basket', 'VBC', '#E87722', '#111111', 'ולנסיה'],
  ['KK Partizan', 'PAR', '#111111', '#F3E9DA', 'partizan', 'פרטיזן'],
  ['BC Žalgiris', 'ZAL', '#1E7A46', '#F3E9DA', 'zalgiris', 'ז׳לגיריס', 'זלגיריס'],
  ['Dubai Basketball', 'DUB', '#111111', '#C9A23A', 'dubai', 'דובאי'],
  ['Anadolu Efes SK', 'EFS', '#1D4E9E', '#F3E9DA', 'efes', 'אפס'],
  ['FC Barcelona Basquet', 'BAR', '#A2234F', '#1D4E9E', 'barcelona', 'barca', 'ברצלונה'],
  ['Lyon-Villeurbanne', 'ASV', '#F3E9DA', '#111111', 'asvel', 'וילרבאן'],
  ['Bayern München Basketball', 'BAY', '#D0213A', '#F3E9DA', 'bayern', 'באיירן'],
  ['Besiktas Basketbol', 'BJK', '#111111', '#F3E9DA', 'besiktas', 'בשיקטאש'],
  ['Virtus Pallacanestro Bologna', 'VIR', '#111111', '#F3E9DA', 'virtus', 'bologna', 'בולוניה'],
  ['Olimpia Milano', 'MIL', '#C8202F', '#F3E9DA', 'milano', 'milan', 'מילאנו'],
  ['Paris Basketball', 'PBB', '#1B2F5C', '#F3E9DA', 'paris', 'פריז'],
  ['KK Crvena zvezda', 'CZV', '#C8202F', '#F3E9DA', 'red star', 'crvena zvezda', 'הכוכב האדום'],
]

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

const PALETTE: [string, string][] = [
  ['#1D4E9E', '#F3E9DA'],
  ['#C8202F', '#F3E9DA'],
  ['#1E7A46', '#F3E9DA'],
  ['#E9A23B', '#1B2F5C'],
  ['#5A2D82', '#F2C230'],
  ['#1B2F5C', '#C8202F'],
]
/** Read off each club's logo, for teams not listed above. */
const LOGO_COLORS = fromLogos as unknown as Record<string, [string, string]>
/** Club prefixes that would make every short code look the same. */
const FILLER = /^(fc|bc|kk|sk|cf|ac|as|rb|real|hapoel|maccabi|bnei|ironi|club|de|the)$/i

const known = new Map<string, Row>()
for (const r of FOOTBALL) known.set(`football:${r[0]}`, r)
for (const r of BASKETBALL) known.set(`basketball:${r[0]}`, r)
const base = new Map(TEAMS.map((t) => [`${t.sport}:${t.name}`, t]))
const baseById = new Map(TEAMS.map((t) => [t.id, t]))

export function teamFromFeed(name: string, sport: SportId, league: string): Team {
  const hit = baseById.get(SAME[name] ?? '') ?? base.get(`${sport}:${name}`)
  if (hit && hit.sport === sport) return hit
  const id = slug(name) + (sport === 'football' ? '' : sport === 'basketball' ? '-bb' : '-af')
  const row = known.get(`${sport}:${name}`)
  if (row) {
    const [, short, c1, c2, ...aliases] = row
    return { id, name, short, sport, league, city: '', colors: [c1, c2], aliases }
  }
  const words = name.split(/[\s-]+/).filter((w) => !FILLER.test(w))
  const short = slug(words.length > 0 ? words[words.length > 1 && sport !== 'football' ? words.length - 1 : 0] : name).slice(0, 3).toUpperCase()
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return { id, name, short, sport, league, city: '', colors: LOGO_COLORS[name] ?? PALETTE[h % PALETTE.length], aliases: [] }
}
