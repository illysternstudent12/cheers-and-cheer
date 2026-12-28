import { CITIES, LEAGUES, MATCHES, SPORTS, TEAMS, VENUES, getTeam, popularity } from '../data/demo'
import { rank, type LiveBroadcast } from '../state/live'
import type { Atmosphere, CityId, Match, SportId, Venue } from '../types'
import { distanceKm, type LatLng } from './geo'
import { matchTitle, statusOf } from './match'
import { LANG, t } from './i18n'
import { dayDiff } from './time'

/*
 * "Maccabi tonight, sound on, four of us" → the bar to go to, and why.
 *
 * A small rules parser for English and Hebrew that runs on the phone: no
 * account, no network, and every word it understood is shown back to the fan.
 */

type When = 'now' | 'tonight' | 'tomorrow' | 'weekend'

export interface Wish {
  teams: string[]
  leagues: string[]
  sport?: SportId
  /** Games named directly ("el clasico", "sinner") */
  matches: string[]
  when?: When
  party?: number
  sound?: boolean
  vibe?: Atmosphere
  cheap?: boolean
  outdoor?: boolean
  near?: boolean
  area?: string
  city?: CityId
  food?: string
}

export interface Reason {
  ok: boolean
  text: string
}
export interface Pick {
  venue: Venue
  b: LiveBroadcast
  km: number
  score: number
  reasons: Reason[]
}
export interface Answer {
  wish: Wish
  /** What we understood, in the order we show it */
  heard: string[]
  match?: Match
  /** They named a day, and this game isn't on it */
  otherDay?: boolean
  others: Match[]
  picks: Pick[]
}

/* ------------------------------ vocabulary ----------------------------- */

const HE_TEAMS: Record<string, string[]> = {
  'maccabi-tel-aviv': ['מכבי תל אביב', 'מכבי'],
  'maccabi-bc': ['מכבי תל אביב בכדורסל', 'מכבי כדורסל', 'מכבי'],
  'hapoel-tel-aviv': ['הפועל תל אביב', 'הפועל'],
  'hapoel-bc': ['הפועל תל אביב בכדורסל', 'הפועל כדורסל', 'הפועל'],
  'maccabi-haifa': ['מכבי חיפה'],
  'beitar-jerusalem': ['ביתר ירושלים', 'ביתר', 'בית"ר'],
  'hapoel-beer-sheva': ['הפועל באר שבע', 'באר שבע'],
  arsenal: ['ארסנל'],
  liverpool: ['ליברפול'],
  'man-city': ['מנצסטר סיטי', "מנצ'סטר סיטי", 'סיטי'],
  'man-united': ['מנצסטר יונייטד', "מנצ'סטר יונייטד", 'יונייטד'],
  chelsea: ["צ'לסי", 'צלסי'],
  tottenham: ['טוטנהאם'],
  'real-madrid': ['ריאל מדריד', 'ריאל'],
  barcelona: ['ברצלונה', 'בארסה'],
  atletico: ['אתלטיקו מדריד', 'אתלטיקו'],
  sevilla: ['סביליה'],
  inter: ['אינטר'],
  milan: ['מילאן'],
  juventus: ['יובנטוס', 'יובה'],
  napoli: ['נאפולי'],
  bayern: ['באיירן מינכן', 'באיירן'],
  dortmund: ['דורטמונד'],
  psg: ['פריז סן זרמן', "פריז סן ז'רמן", 'פסז'],
  'real-madrid-bc': ['ריאל מדריד בכדורסל'],
  panathinaikos: ['פנאתינייקוס'],
  olympiacos: ['אולימפיאקוס'],
  fenerbahce: ['פנרבחצה'],
  lakers: ['לייקרס'],
  warriors: ['ווריורס', 'גולדן סטייט'],
  celtics: ['סלטיקס', 'בוסטון'],
  knicks: ['ניקס'],
}
const HE_MATCHES: Record<string, string[]> = {
  'rma-bar': ['אל קלאסיקו', 'קלאסיקו'],
  'mta-hta': ['דרבי תל אביב', 'הדרבי', 'דרבי'],
}
const LEAGUE_WORDS: Record<string, string[]> = {
  'ligat-haal': ['ligat haal', 'israeli league', 'ליגת העל'],
  'premier-league': ['premier league', 'epl', 'פרמייר ליג', 'ליגה אנגלית'],
  'la-liga': ['la liga', 'laliga', 'ליגה ספרדית'],
  ucl: ['champions league', 'ucl', 'ליגת האלופות', 'אלופות'],
  euroleague: ['euroleague', 'יורוליג'],
  nba: ['nba'],
  f1: ['f1', 'formula 1', 'formula one', 'grand prix', 'פורמולה'],
  nfl: ['nfl'],
  'serie-a': ['serie a', 'ליגה איטלקית'],
  bundesliga: ['bundesliga', 'בונדסליגה'],
}
const SPORT_WORDS: Record<SportId, string[]> = {
  football: ['football', 'soccer', 'כדורגל'],
  basketball: ['basketball', 'hoops', 'כדורסל', 'בכדורסל'],
  tennis: ['tennis', 'טניס'],
  motorsport: ['racing', 'race', 'motorsport', 'מירוץ'],
  'american-football': ['american football', 'פוטבול'],
}
const WHEN: Record<When, string[]> = {
  now: ['right now', 'now', 'live', 'עכשיו', 'לייב'],
  tonight: ['tonight', 'today', 'this evening', 'הערב', 'היום', 'הלילה'],
  tomorrow: ['tomorrow', 'מחר'],
  weekend: ['weekend', 'סופש', 'סוף שבוע'],
}
const VIBE: Record<Atmosphere, string[]> = {
  lounge: ['quiet', 'calm', 'cocktails', 'lounge', 'date', 'not too loud', 'not loud', 'שקט', 'רגוע', 'דייט'],
  lively: ['lively', 'packed', 'loud', 'party', 'crazy', 'חי', 'רועש', 'שמח'],
  supporters: ['ultras', 'supporters', 'real fans', 'singing', 'אוהדים', 'אולטראס'],
  family: ['family', 'kids', 'children', 'משפחה', 'ילדים'],
  casual: ['chill', 'casual', 'relaxed', 'זורם'],
}
const VIBE_LABEL: Record<Atmosphere, string> = { lounge: t`a calm room`, lively: t`a lively room`, supporters: t`a supporters’ bar`, family: t`family friendly`, casual: t`a relaxed local` }
const SOUND = ['with sound', 'sound on', 'sound', 'commentary', 'volume', 'סאונד', 'קול', 'שומעים']
const CHEAP = ['cheap', 'budget', 'not expensive', 'student', 'זול', 'בזול', 'לא יקר']
const OUTDOOR = ['outside', 'outdoor', 'terrace', 'garden', 'open air', 'בחוץ', 'מרפסת', 'גינה']
const NEAR = ['near me', 'nearby', 'close', 'near', 'walking distance', 'קרוב', 'לידי']
const FOOD: Record<string, string[]> = { burger: ['burger', 'burgers', 'המבורגר'], pizza: ['pizza', 'פיצה'], grill: ['grill', 'meat', 'גריל', 'בשר'] }
const HE_CITIES: Partial<Record<CityId, string[]>> = {
  'tel-aviv': ['תל אביב'], jerusalem: ['ירושלים'], haifa: ['חיפה'], herzliya: ['הרצליה'], netanya: ['נתניה'], modiin: ['מודיעין'], rishon: ['ראשון לציון', 'ראשון'], eilat: ['אילת'],
}
const HE_AREAS: Record<string, string[]> = {
  Florentin: ['פלורנטין'],
  Rothschild: ['רוטשילד'],
  Dizengoff: ['דיזנגוף'],
  Jaffa: ['יפו'],
  Allenby: ['אלנבי'],
  'Neve Tzedek': ['נווה צדק'],
  Sarona: ['שרונה'],
  'Old North': ['הצפון הישן'],
  'Tel Aviv Port': ['נמל תל אביב', 'הנמל'],
  'Ibn Gabirol': ['אבן גבירול'],
}
const NUMBERS: Record<string, number> = {
  two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  שניים: 2, זוג: 2, שלושה: 3, ארבעה: 4, חמישה: 5, שישה: 6, שבעה: 7, שמונה: 8,
}

/* -------------------------------- parsing ------------------------------ */

const clean = (s: string) =>
  ' ' +
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u0591-\u05c7]/g, '')
    .replace(/[’`׳]/g, "'")
    .replace(/[״]/g, '"')
    .replace(/[^a-z0-9\u05d0-\u05ea'" ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim() +
  ' '

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Finds a phrase on word boundaries (Hebrew words may carry ב/ל/ה/ו/מ/ש) and takes it out of the text. */
function take(text: { s: string }, phrases: string[]): boolean {
  for (const p of [...phrases].sort((a, b) => b.length - a.length)) {
    const w = clean(p).trim()
    if (!w) continue
    const he = /[\u05d0-\u05ea]/.test(w)
    const re = new RegExp(` ${he ? '[בלהומש]{0,2}' : ''}${esc(w)}(?= )`)
    if (re.test(text.s)) {
      text.s = text.s.replace(re, ' ')
      return true
    }
  }
  return false
}

export function parseWish(input: string, city: CityId): Wish {
  const t = { s: clean(input) }
  const w: Wish = { teams: [], leagues: [], matches: [] }

  // Size first, so its digits can't be read as anything else.
  const num = '(\\d{1,2}|' + Object.keys(NUMBERS).join('|') + ')'
  const val = (x: string) => NUMBERS[x] ?? Number(x)
  const friends = t.s.match(new RegExp(` (?:me|i|אני) (?:and|with|ו|עם) ?(?:my )?${num} (?:friends|mates|חברים)`))
  const size =
    t.s.match(new RegExp(` ${num} (?:of us|people|friends|guys|fans|mates|pax|אנשים|חברים|איש)(?= )`)) ??
    t.s.match(new RegExp(` (?:for|we are|we're|party of|table for|אנחנו|ל) ?${num}(?= )`))
  const hit = friends ?? size
  const n = hit ? val(hit[1]) + (friends ? 1 : 0) : 0
  if (hit && n >= 1 && n <= 12) {
    w.party = n
    t.s = t.s.replace(hit[0], ' ')
  }

  for (const m of MATCHES) {
    const names = [...(m.aliases ?? []), ...(m.participants ?? []).filter((p) => p !== 'TBD').map((p) => p.split(' ').pop()!), ...(HE_MATCHES[m.id] ?? [])]
    if (take({ s: t.s }, names)) w.matches.push(m.id)
  }

  // "in Haifa" is a place; "Maccabi Haifa" is a team.
  for (const c of CITIES) if (!w.city && take(t, [`in ${c.en ?? c.name}`, ...(HE_CITIES[c.id] ?? []).map((x) => `ב${x}`)])) w.city = c.id

  // Longest names win ("maccabi haifa" before "maccabi"), and one phrase can mean several teams.
  const phrases = new Map<string, string[]>()
  for (const x of TEAMS)
    for (const p of [x.name, ...(x.aliases ?? []), x.short, ...(HE_TEAMS[x.id] ?? [])]) {
      const k = clean(p).trim()
      phrases.set(k, [...(phrases.get(k) ?? []), x.id])
    }
  for (const [p, ids] of [...phrases].sort((a, b) => b[0].length - a[0].length)) if (take(t, [p])) w.teams.push(...ids)

  for (const l of LEAGUES) if (take(t, [l.name, ...(LEAGUE_WORDS[l.id] ?? [])])) w.leagues.push(l.id)
  for (const s of ['american-football', 'basketball', 'tennis', 'motorsport', 'football'] as SportId[]) if (!w.sport && take(t, SPORT_WORDS[s])) w.sport = s
  for (const k of ['tomorrow', 'weekend', 'tonight', 'now'] as When[]) if (!w.when && take(t, WHEN[k])) w.when = k
  for (const a of new Set(VENUES.filter((v) => v.city === city).map((v) => v.area))) if (!w.area && take(t, [a, ...(HE_AREAS[a] ?? [])])) w.area = a
  for (const k of ['lounge', 'supporters', 'family', 'lively', 'casual'] as Atmosphere[]) if (!w.vibe && take(t, VIBE[k])) w.vibe = k
  if (take(t, SOUND)) w.sound = true
  if (take(t, CHEAP)) w.cheap = true
  if (take(t, OUTDOOR)) w.outdoor = true
  if (take(t, NEAR)) w.near = true
  for (const f of Object.keys(FOOD)) if (!w.food && take(t, FOOD[f])) w.food = f
  return w
}

/* -------------------------------- ranking ------------------------------ */

function rankMatches(w: Wish, now: number, favTeams: string[]): { m: Match; fits: boolean }[] {
  const named = w.teams.length + w.leagues.length + w.matches.length > 0 || !!w.sport
  return MATCHES.filter((m) => statusOf(m, now) !== 'finished')
    .map((m) => {
      let s = popularity(m)
      let hit = false
      const sides = [m.home, m.away].filter((x) => x && w.teams.includes(x)).length
      if (sides) (s += 40 * sides), (hit = true)
      if (w.matches.includes(m.id)) (s += 45), (hit = true)
      if (w.leagues.includes(m.league)) (s += 25), (hit = true)
      if (w.sport === m.sport) (s += 20), (hit = true)
      if (w.sport && w.sport !== m.sport) s -= 60
      if ([m.home, m.away].some((x) => x && favTeams.includes(x))) s += 6

      const live = statusOf(m, now) === 'live'
      const hours = (m.start.getTime() - now) / 3_600_000
      const day = dayDiff(m.start, now)
      const weekday = m.start.getDay()
      const fits =
        w.when === 'now' ? live || hours < 0.75
        : w.when === 'tonight' ? live || day === 0 || (day === 1 && m.start.getHours() < 6)
        : w.when === 'tomorrow' ? day === 1
        : w.when === 'weekend' ? (weekday === 5 || weekday === 6) && day < 7
        : true
      if (w.when) s += fits ? 18 : -30
      s -= Math.max(0, hours) * 0.12
      return { m, s, fits, ok: named ? hit : w.when ? fits : true }
    })
    .filter((x) => x.ok && x.s > 0)
    .sort((a, b) => b.s - a.s)
}

export function judge(v: Venue, b: LiveBroadcast, w: Wish, origin: LatLng): Pick {
  const km = distanceKm(origin, v)
  const reasons: Reason[] = []
  const say = (ok: boolean, text: string) => reasons.push({ ok, text })
  let score = b.proof.pct * 0.6 - km * (w.near && !w.area ? 14 : 4)

  if (b.proof.level === 'off') score -= 80
  if (w.sound && b.lead) say(false, t`Ask them about the sound`)
  else if (w.sound) {
    score += b.sound ? 30 : -35
    say(b.sound, b.sound ? t`Sound on for this game` : t`Muted: another game has the sound`)
  } else if (b.sound) score += 6
  if (w.party && !b.bookable) say(false, t`Call ahead for ${w.party}`)
  else if (w.party) {
    const need = Math.ceil(w.party / 4)
    const ok = b.tablesLeft >= need
    score += ok ? 12 : -45
    say(ok, ok ? t`Room for ${w.party}` : t`No table left for ${w.party}`)
  }
  if (w.area) {
    const ok = v.area === w.area
    score += ok ? 45 : 0
    if (ok) say(true, t`In ${t(w.area)}`)
    else {
      const a = VENUES.find((x) => x.area === w.area && x.city === v.city)!
      const d = distanceKm(a, v)
      score += 25 - d * 14
      say(d < 1, t`${d.toFixed(1)} km from ${t(w.area)}`)
    }
  }
  if (w.vibe && v.atmosphere) {
    const ok = v.atmosphere === w.vibe
    score += ok ? 24 : -4
    say(ok, ok ? VIBE_LABEL[w.vibe].replace(/^./, (c) => c.toUpperCase()) : t`Not ${VIBE_LABEL[w.vibe]}`)
  }
  if (w.cheap && v.priceLevel) {
    const ok = v.priceLevel === 1
    score += ok ? 18 : v.priceLevel === 3 ? -20 : -4
    say(ok, ok ? t`Budget prices` : v.priceLevel === 3 ? t`Premium prices` : t`Mid-range prices`)
  }
  if (w.outdoor && v.terrace !== undefined) {
    score += v.terrace ? 20 : -12
    say(v.terrace, v.terrace ? t`Outdoor seating` : t`Indoor only`)
  }
  if (w.food && v.kitchen) {
    const ok = v.kitchen.toLowerCase().includes(w.food)
    score += ok ? 22 : -4
    say(ok, ok ? v.kitchen : t`No ${w.food} on the menu`)
  }
  const home = v.homeOf?.find((id) => w.teams.includes(id))
  if (home) {
    score += 16
    say(true, t`Home of ${getTeam(home)!.name} fans`)
  }
  if (b.watchParty && !home) say(true, t`Watch party`)
  return { venue: v, b, km, score, reasons }
}

const WHEN_LABEL: Record<When, string> = { now: t`on now`, tonight: t`tonight`, tomorrow: t`tomorrow`, weekend: t`this weekend` }

export function ask(input: string, ctx: { city: CityId; origin: LatLng; list: LiveBroadcast[]; now: number; favTeams: string[] }, matchId?: string): Answer {
  const wish = parseWish(input, ctx.city)
  const found = rankMatches(wish, ctx.now, ctx.favTeams)
  const ranked = found.map((x) => x.m)
  const top = found.find((x) => x.m.id === matchId) ?? found[0]
  const match = top?.m
  const picks = match
    ? ctx.list
        .filter((b) => b.matchId === match.id)
        .map((b) => ({ b, v: VENUES.find((v) => v.id === b.venueId)! }))
        .filter(({ v }) => v.city === ctx.city)
        .map(({ b, v }) => judge(v, b, wish, ctx.origin))
        .sort((a, b) => rank(b.b) - rank(a.b) || b.score - a.score)
        .slice(0, 4)
    : []
  const w = wish
  const heard = [
    ...(match && (w.teams.length || w.matches.length) ? [matchTitle(match)] : []),
    ...w.leagues.map((l) => LEAGUES.find((x) => x.id === l)!.short),
    ...(w.sport ? [LANG === 'he' ? SPORTS.find((s) => s.id === w.sport)!.name : w.sport === 'american-football' ? 'American football' : w.sport] : []),
    ...(w.when ? [WHEN_LABEL[w.when]] : []),
    ...(w.party ? [w.party === 1 ? t`just you` : t`${w.party} people`] : []),
    ...(w.sound ? [t`sound on`] : []),
    ...(w.city ? [t`in ${CITIES.find((c) => c.id === w.city)!.name}`] : []),
    ...(w.area ? [t`near ${t(w.area)}`] : w.near ? [t`nearby`] : []),
    ...(w.vibe ? [VIBE_LABEL[w.vibe]] : []),
    ...(w.cheap ? [t`good price`] : []),
    ...(w.outdoor ? [t`outdoors`] : []),
    ...(w.food ? [w.food] : []),
  ]
  return { wish, heard, match, otherDay: !!wish.when && !!top && !top.fits, others: ranked.filter((m) => m !== match).slice(0, 4), picks }
}
