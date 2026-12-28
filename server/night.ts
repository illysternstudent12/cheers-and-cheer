/**
 * What happens around a game at a bar: coupons, "Fill my bar", guess the
 * score, and the fan map's totals. A bar gives nothing it hasn't agreed to.
 */
import { randomInt } from 'node:crypto'
import { REAL, getMatch, getVenue } from '../src/data/demo'
import { makeCode } from '../src/lib/booking'
import { matchTitle, statusOf } from '../src/lib/match'
import { rankGuesses } from '../src/lib/predict'
import type { Match } from '../src/types'
import { type DB, nowIso, tx } from './db'

const HOUR = 3_600_000
const PRIZE_DAYS = 14

export interface Coupon {
  code: string
  venueId: string
  matchId: string
  kind: 'visit' | 'prize'
  text: string
  matchTitle: string
  opensAt: string
  endsAt: string
  usedAt: string | null
  guestName?: string
}

const COUPON = `c.code, c.venue_id AS venueId, c.match_id AS matchId, c.kind, c.text, c.match_title AS matchTitle,
  c.opens_at AS opensAt, c.ends_at AS endsAt, c.used_at AS usedAt`

export const couponByCode = (db: DB, code: string) =>
  db.prepare(`SELECT ${COUPON}, c.user_id AS userId, u.name AS guestName FROM coupons c JOIN users u ON u.id = c.user_id WHERE c.code = ?`).get(code) as
    | (Coupon & { userId: number })
    | undefined
export const couponsOf = (db: DB, userId: number) =>
  db.prepare(`SELECT ${COUPON} FROM coupons c WHERE c.user_id = ? ORDER BY c.ends_at DESC`).all(userId) as unknown as Coupon[]

const newCode = (db: DB) => {
  const make = () => makeCode(() => randomInt(0, 1_000_000) / 1_000_000)
  let code = make()
  while (db.prepare('SELECT 1 FROM bookings WHERE code = ?1 UNION ALL SELECT 1 FROM coupons WHERE code = ?1').get(code)) code = make()
  return code
}

/* ------------------------------ coupons ------------------------------ */

export const dealsOf = (db: DB, venueId: string) =>
  (db.prepare('SELECT welcome, treat FROM venue_deals WHERE venue_id = ?').get(venueId) as { welcome: string; treat: string } | undefined) ?? { welcome: '', treat: '' }

const OFFER = `SELECT o.venue_id AS venueId, o.match_id AS matchId, o.text, o.total,
  (SELECT COUNT(*) FROM coupons c WHERE c.venue_id = o.venue_id AND c.match_id = o.match_id AND c.from_offer = 1) AS taken FROM offers o`
interface Offer {
  venueId: string
  matchId: string
  text: string
  total: number
  taken: number
}
export const offers = (db: DB, venueId?: string) =>
  (venueId ? db.prepare(`${OFFER} WHERE o.venue_id = ?`).all(venueId) : db.prepare(OFFER).all()) as unknown as Offer[]

/** The fan's coupon for this night, made now if the bar is giving one. */
export function giveCoupon(db: DB, userId: number, venueId: string, m: Match): Coupon | undefined {
  return tx(db, () => {
    const mine = couponsOf(db, userId).filter((c) => c.matchId === m.id && c.kind === 'visit')
    const here = mine.find((c) => c.venueId === venueId)
    if (here) return here
    // Changed their mind about the bar: the other coupon goes. A used one means tonight's is spent.
    if (mine.some((c) => c.usedAt)) return undefined
    const offer = db.prepare(`${OFFER} WHERE o.venue_id = ? AND o.match_id = ?`).get(venueId, m.id) as Offer | undefined
    const special = offer && offer.taken < offer.total
    const text = special ? offer.text : dealsOf(db, venueId).welcome
    if (!text) return undefined
    db.prepare(`DELETE FROM coupons WHERE user_id = ? AND match_id = ? AND kind = 'visit'`).run(userId, m.id)
    const code = newCode(db)
    const start = m.start.getTime()
    db.prepare(
      `INSERT INTO coupons (code, user_id, venue_id, match_id, kind, from_offer, text, match_title, opens_at, ends_at, created_at)
       VALUES (?, ?, ?, ?, 'visit', ?, ?, ?, ?, ?, ?)`,
    ).run(code, userId, venueId, m.id, special ? 1 : 0, text, matchTitle(m), new Date(start - 4 * HOUR).toISOString(), new Date(start + m.durationMin * 60_000 + 3 * HOUR).toISOString(), nowIso())
    return couponByCode(db, code)
  })
}

export const dropCoupon = (db: DB, userId: number, venueId: string, matchId: string) =>
  db.prepare(`DELETE FROM coupons WHERE user_id = ? AND venue_id = ? AND match_id = ? AND kind = 'visit' AND used_at IS NULL`).run(userId, venueId, matchId)

/** Marks a coupon as used. False when it already was, even if two phones scan at once. */
export const useCoupon = (db: DB, code: string) => !!db.prepare('UPDATE coupons SET used_at = ? WHERE code = ? AND used_at IS NULL').run(nowIso(), code).changes

/** Fans in the bar's city who follow, asked for, or are going to this game. */
export function reach(db: DB, venueId: string, m: Match) {
  const city = getVenue(venueId)!.city
  const teams = [m.home, m.away].filter((x) => x !== undefined)
  const near = new Set<number>()
  for (const u of db.prepare(`SELECT id, prefs FROM users WHERE role = 'fan' AND prefs IS NOT NULL`).all() as { id: number; prefs: string }[]) {
    const p = JSON.parse(u.prefs) as { city?: string; favTeams?: string[] }
    if (p.city === city && p.favTeams?.some((t) => teams.includes(t))) near.add(u.id)
  }
  const rows = db.prepare('SELECT user_id AS id, venue_id AS venueId FROM screen_requests WHERE match_id = ?1 UNION SELECT user_id, venue_id FROM going WHERE match_id = ?1').all(m.id) as {
    id: number
    venueId: string | null
  }[]
  for (const r of rows) if (r.venueId && getVenue(r.venueId)?.city === city) near.add(r.id)
  return near.size
}

/** What the app brought a bar: people it scanned in, this week and the one before. Coupons without a booking count as one person. */
export function broughtBy(db: DB, venueId: string) {
  const day = 24 * HOUR
  const iso = (ago: number) => new Date(Date.now() - ago * day).toISOString()
  const inside = (from: number, to: number) => {
    const b = db
      .prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(party_size), 0) AS people FROM bookings WHERE venue_id = ? AND status = 'checked_in' AND checked_in_at > ? AND checked_in_at <= ?`)
      .get(venueId, iso(from), iso(to)) as { n: number; people: number }
    const c = db
      .prepare(
        `SELECT COUNT(*) AS n, COALESCE(SUM(NOT EXISTS (SELECT 1 FROM bookings b WHERE b.user_id = c.user_id AND b.venue_id = c.venue_id AND b.match_id = c.match_id AND b.status = 'checked_in')), 0) AS alone
         FROM coupons c WHERE c.venue_id = ? AND c.used_at > ? AND c.used_at <= ?`,
      )
      .get(venueId, iso(from), iso(to)) as { n: number; alone: number }
    return { fans: b.people + c.alone, tables: b.n, coupons: c.n }
  }
  const said = db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(score = 3), 0) AS great FROM night_ratings WHERE venue_id = ? AND created_at > ?').get(venueId, iso(30)) as { n: number; great: number }
  return { ...inside(7, 0), before: inside(14, 7).fans, ratings: said }
}

/* -------------------------- guess the score -------------------------- */

export const finalScore = (m: Match): [number, number] | null => (statusOf(m, Date.now()) !== 'finished' ? null : REAL ? (m.score ?? null) : m.final)

interface Guess {
  userId: number
  name: string
  home: number
  away: number
  at: string
}
export const guesses = (db: DB, matchId: string, venueId: string) =>
  db
    .prepare(
      `SELECT p.user_id AS userId, u.name, p.home, p.away, p.created_at AS at FROM predictions p JOIN users u ON u.id = p.user_id
       WHERE p.match_id = ? AND p.venue_id = ? ORDER BY p.created_at`,
    )
    .all(matchId, venueId) as unknown as Guess[]

/** Games that ended since we last looked: pick each bar's best guess, and give the treat if the bar has one. */
export function settle(db: DB) {
  const open = db
    .prepare(
      `SELECT DISTINCT match_id AS matchId, venue_id AS venueId FROM predictions p
       WHERE NOT EXISTS (SELECT 1 FROM prediction_results r WHERE r.match_id = p.match_id AND r.venue_id = p.venue_id)`,
    )
    .all() as { matchId: string; venueId: string }[]
  for (const { matchId, venueId } of open) {
    const m = getMatch(matchId)
    const score = m && finalScore(m)
    if (!score) continue
    const all = guesses(db, matchId, venueId)
    const best = rankGuesses(all, score)[0]
    tx(db, () => {
      db.prepare('INSERT INTO prediction_results (match_id, venue_id, user_id, home, away, settled_at) VALUES (?, ?, ?, ?, ?, ?)').run(matchId, venueId, best.userId, score[0], score[1], nowIso())
      const { treat } = dealsOf(db, venueId)
      // A treat needs somebody to beat.
      if (treat && all.length > 1)
        db.prepare(
          `INSERT OR IGNORE INTO coupons (code, user_id, venue_id, match_id, kind, text, match_title, opens_at, ends_at, created_at)
           VALUES (?, ?, ?, ?, 'prize', ?, ?, ?, ?, ?)`,
        ).run(newCode(db), best.userId, venueId, matchId, treat, matchTitle(m), nowIso(), new Date(Date.now() + PRIZE_DAYS * 24 * HOUR).toISOString(), nowIso())
    })
  }
}

/* ------------------------------ fan map ------------------------------ */

/** How many people are heading to each bar, and for which side. Totals only. */
export function crowds(db: DB) {
  const rows = db
    .prepare(
      `SELECT g.match_id AS matchId, g.venue_id AS venueId, s.side, u.prefs,
         (SELECT MAX(b.party_size) FROM bookings b WHERE b.user_id = g.user_id AND b.match_id = g.match_id AND b.venue_id = g.venue_id AND b.status IN ('confirmed','checked_in')) AS party
       FROM going g JOIN users u ON u.id = g.user_id LEFT JOIN fan_sides s ON s.user_id = g.user_id AND s.match_id = g.match_id
       WHERE g.venue_id IS NOT NULL`,
    )
    .all() as { matchId: string; venueId: string; side: 'home' | 'away' | null; prefs: string | null; party: number | null }[]
  const out = new Map<string, { venueId: string; matchId: string; home: number; away: number; both: number }>()
  for (const r of rows) {
    const m = getMatch(r.matchId)
    if (!m || statusOf(m, Date.now()) === 'finished') continue
    const fav = r.prefs ? ((JSON.parse(r.prefs) as { favTeams?: string[] }).favTeams ?? []) : []
    const h = !!m.home && fav.includes(m.home)
    const a = !!m.away && fav.includes(m.away)
    const side = r.side ?? (h === a ? 'both' : h ? 'home' : 'away')
    const key = `${r.venueId}:${r.matchId}`
    const c = out.get(key) ?? { venueId: r.venueId, matchId: r.matchId, home: 0, away: 0, both: 0 }
    c[side] += Math.max(1, r.party ?? 1)
    out.set(key, c)
  }
  return [...out.values()]
}
