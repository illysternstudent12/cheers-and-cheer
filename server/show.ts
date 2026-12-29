/**
 * Extra example data for the demo at /demo: every bar a partner with coupons, fans on
 * the map and guesses to beat. It only ever runs on the demo's own database,
 * inside the visitor's browser, on top of seed().
 */
import { BROADCASTS, CITIES, MATCHES, VENUES, getMatch } from '../src/data/demo'
import { DEMO_PASSWORD, demoOwner } from '../src/lib/demo'
import { matchTitle, statusOf } from '../src/lib/match'
import { canGuess } from '../src/lib/predict'
import { hashPassword } from './app'
import { type DB, nowIso, tx } from './db'

/** In the demo every bar has joined. What each gives: for coming with the app, and for the best guess. */
const GIFTS: [welcome: string, treat: string][] = [
  ['10% off the bill', 'A free snack platter'],
  ['A free snack', 'A free dessert'],
  ['Second drink half price', 'A free snack platter'],
  ['A free soft drink', '10% off the bill'],
]
const HISTORY_DAYS = 13
const NAMES = ['Noa', 'Itay', 'Maya', 'Omer', 'Shira', 'Yoni', 'Tamar', 'Daniel', 'Lior', 'Gal', 'Amit', 'Yael', 'Roni', 'Eden', 'Guy', 'Adi']
const NAMES_HE = ['נועה', 'איתי', 'מאיה', 'עומר', 'שירה', 'יוני', 'תמר', 'דניאל', 'ליאור', 'גל', 'עמית', 'יעל', 'רוני', 'עדן', 'גיא', 'עדי']
const FANS = 180
const DAY = 86_400_000
const PAST = ['Maccabi Tel Aviv vs Maccabi Haifa', 'Arsenal vs Liverpool', 'Maccabi Tel Aviv BC vs Olympiacos', 'Real Madrid vs Sevilla', 'Hapoel Tel Aviv vs Beitar Jerusalem', 'Inter vs Juventus']

export function seedShow(db: DB, hebrew: boolean) {
  let s = 7
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const pw = hashPassword(DEMO_PASSWORD)
  const names = hebrew ? NAMES_HE : NAMES
  const soon = MATCHES.filter((m) => statusOf(m, Date.now()) !== 'finished' && m.start.getTime() - Date.now() < 7 * DAY)

  tx(db, () => {
    const user = db.prepare('INSERT OR IGNORE INTO users (email, name, pw, role, venue_id, seeded, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)')
    const deal = db.prepare('INSERT OR REPLACE INTO venue_deals (venue_id, welcome, treat, updated_at) VALUES (?, ?, ?, ?)')
    const shows = db.prepare(`INSERT OR IGNORE INTO broadcast_overrides (venue_id, match_id, screens, sound, status, updated_at) VALUES (?, ?, ?, ?, 'verified', ?)`)
    for (const [i, v] of VENUES.entries()) {
      user.run(demoOwner(v.id), v.name, pw, 'venue', v.id, nowIso())
      deal.run(v.id, ...GIFTS[i % GIFTS.length], nowIso())
      for (const b of BROADCASTS) if (b.venueId === v.id && soon.some((m) => m.id === b.matchId)) shows.run(v.id, b.matchId, b.screens, b.sound ? 1 : 0, nowIso())
    }
    db.exec('DELETE FROM bookings; DELETE FROM venue_claims; DELETE FROM screen_checks WHERE showing = 0')
    db.prepare('UPDATE users SET name = ? WHERE email = ?').run(hebrew ? 'אלכס' : 'Alex', 'fan@cheers.test')

    // "Fill my bar": the next quiet game each of these bars wants a crowd for.
    const offer = db.prepare('INSERT OR IGNORE INTO offers (venue_id, match_id, text, total, created_at) VALUES (?, ?, ?, ?, ?)')
    offer.run('silvia-bumper', 'fen-hapoel-bc', '15% off the bill', 8, nowIso())
    offer.run('molly-blooms', 'rma-bar', 'A free snack platter', 10, nowIso())

    const fans: number[] = []
    for (let i = 0; i < FANS; i++) fans.push(Number(user.run(`demo.crowd${i}@cheers.test`, names[i % names.length], '', 'fan', null, nowIso()).lastInsertRowid))

    // Two weeks of game nights behind every bar, so its numbers have something to say.
    const book = db.prepare(
      `INSERT OR IGNORE INTO bookings (code, user_id, venue_id, match_id, party_size, tables_needed, slot_offset, arrive_at, status, note, match_title, match_start, venue_name, seeded, created_at, checked_in_at)
       VALUES (?, ?, ?, ?, ?, ?, -30, ?, ?, NULL, ?, ?, ?, 1, ?, ?)`,
    )
    // Codes look like the real ones, without letters that read as digits.
    const code = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(r() * 31)]).join('')
    const rate = db.prepare('INSERT OR IGNORE INTO night_ratings (user_id, venue_id, match_id, score, created_at) VALUES (?, ?, ?, ?, ?)')
    for (const [i, v] of VENUES.entries()) {
      for (let d = HISTORY_DAYS; d >= 1; d--) {
        // Busier this week than last: word gets around.
        const groups = Math.floor(r() * (d <= 7 ? 2.8 : 2.2) + (v.showsSport ? 0.9 : 0))
        const start = new Date(Date.now() - d * DAY)
        start.setHours(21, 0, 0, 0)
        for (let k = 0; k < groups; k++) {
          // Each bar has a few regulars; everyone else comes now and then.
          const fan = r() < 0.5 ? fans[(i * 7 + Math.floor(r() * 4)) % fans.length] : fans[Math.floor(r() * fans.length)]
          const party = 2 + Math.floor(r() * 4)
          const came = r() < 0.88
          const at = new Date(start.getTime() - 30 * 60_000).toISOString()
          book.run(code(), fan, v.id, `past-${d}`, party, Math.ceil(party / 4), at, came ? 'checked_in' : 'no_show', PAST[(d + k) % PAST.length], start.toISOString(), v.name, new Date(start.getTime() - DAY).toISOString(), came ? at : null)
        }
      }
      for (let k = 0; k < 9 + (i % 6); k++) rate.run(fans[(i * 11 + k) % fans.length], v.id, `past-${1 + (k % 6)}`, r() < 0.86 ? 3 : 2, nowIso())
    }

    // Tables already booked for the next few nights.
    for (const v of VENUES)
      for (const b of BROADCASTS.filter((x) => x.venueId === v.id)) {
        const m = getMatch(b.matchId)!
        const left = m.start.getTime() - Date.now()
        if (left < 0 || left > 4 * DAY) continue
        for (let k = Math.floor(r() * 2.5) + (m.id === 'rma-bar' ? 3 : 0); k > 0; k--) {
          const party = 2 + Math.floor(r() * 4)
          book.run(code(), fans[Math.floor(r() * fans.length)], v.id, m.id, party, Math.ceil(party / 4), new Date(m.start.getTime() - 30 * 60_000).toISOString(), 'confirmed', matchTitle(m), m.start.toISOString(), v.name, nowIso(), null)
        }
      }

    // Where everyone is heading tonight, by the size of the game and the bar's own regulars.
    const go = db.prepare('INSERT OR IGNORE INTO going (user_id, match_id, venue_id, created_at) VALUES (?, ?, ?, ?)')
    const cheer = db.prepare('INSERT OR IGNORE INTO fan_sides (user_id, match_id, side) VALUES (?, ?, ?)')
    const guess = db.prepare('INSERT OR IGNORE INTO predictions (user_id, match_id, venue_id, home, away, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    let next = 0
    for (const id of ['mta-hta', 'maccabi-bc-real', 'fen-hapoel-bc', 'rma-bar']) {
      const m = getMatch(id)!
      const israeli = new Set(CITIES.map((c) => c.id))
      const rooms = BROADCASTS.filter((b) => b.matchId === id && israeli.has(VENUES.find((v) => v.id === b.venueId)!.city)).slice(0, 9)
      for (const b of rooms) {
        const lean = r()
        for (let n = 2 + Math.floor(r() * 5); n > 0; n--) {
          const fan = fans[next++ % fans.length]
          go.run(fan, id, b.venueId, nowIso())
          cheer.run(fan, id, r() < lean ? 'home' : 'away')
        }
      }
      // Three guesses to beat in every room that shows it.
      if (statusOf(m, Date.now()) !== 'upcoming' || !canGuess(m)) continue
      const near = (final: number) => Math.max(0, final + (m.sport === 'basketball' ? Math.floor(r() * 24) - 12 : Math.floor(r() * 5) - 2))
      let g = 0
      for (const b of BROADCASTS.filter((x) => x.matchId === id && israeli.has(VENUES.find((v) => v.id === x.venueId)!.city)))
        for (let k = 0; k < 3; k++) {
          const [home, away] = [near(m.final[0]), near(m.final[1])]
          // Nobody has the exact score yet, so a presenter who types it wins the treat.
          if (home !== m.final[0] || away !== m.final[1]) guess.run(fans[g++ % fans.length], id, b.venueId, home, away, nowIso())
        }
    }
  })
}
