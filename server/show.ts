/**
 * Extra invented data for the demo at /demo: partner bars with coupons, fans on
 * the map and guesses to beat. It only ever runs on the demo's own database,
 * inside the visitor's browser, on top of seed().
 */
import { BROADCASTS, MATCHES, VENUES, getMatch, popularity } from '../src/data/demo'
import { DEMO_PASSWORD, demoOwner } from '../src/lib/demo'
import { statusOf } from '../src/lib/match'
import { canGuess } from '../src/lib/predict'
import { hashPassword } from './app'
import { type DB, nowIso, tx } from './db'

/** Invented bars that work with us in the demo, and what each gives. */
const PARTNERS: Record<string, [welcome: string, treat: string]> = {
  'copper-tap': ['10% off the bill', 'A free snack platter'],
  'north-stand': ['A free snack', 'A free dessert'],
  'half-time-social': ['Second drink half price', ''],
  'the-tunnel': ['A free soft drink', 'A free snack platter'],
  'corner-flag': ['', 'A free dessert'],
  'yellow-gate': ['10% off the bill', 'A free snack platter'],
  'green-harbour': ['A free snack', 'A free dessert'],
}
const NAMES = ['Noa', 'Itay', 'Maya', 'Omer', 'Shira', 'Yoni', 'Tamar', 'Daniel', 'Lior', 'Gal', 'Amit', 'Yael', 'Roni', 'Eden', 'Guy', 'Adi']
const NAMES_HE = ['נועה', 'איתי', 'מאיה', 'עומר', 'שירה', 'יוני', 'תמר', 'דניאל', 'ליאור', 'גל', 'עמית', 'יעל', 'רוני', 'עדן', 'גיא', 'עדי']
const FANS = 180

export function seedShow(db: DB, hebrew: boolean) {
  let s = 7
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const pw = hashPassword(DEMO_PASSWORD)
  const names = hebrew ? NAMES_HE : NAMES
  const soon = MATCHES.filter((m) => statusOf(m, Date.now()) !== 'finished' && m.start.getTime() - Date.now() < 7 * 86_400_000)

  tx(db, () => {
    const user = db.prepare('INSERT OR IGNORE INTO users (email, name, pw, role, venue_id, seeded, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)')
    const deal = db.prepare('INSERT OR REPLACE INTO venue_deals (venue_id, welcome, treat, updated_at) VALUES (?, ?, ?, ?)')
    const shows = db.prepare(`INSERT OR IGNORE INTO broadcast_overrides (venue_id, match_id, screens, sound, status, updated_at) VALUES (?, ?, ?, ?, 'verified', ?)`)
    for (const [id, [welcome, treat]] of Object.entries(PARTNERS)) {
      const v = VENUES.find((x) => x.id === id)!
      user.run(demoOwner(id), v.name, pw, 'venue', id, nowIso())
      db.prepare('DELETE FROM venue_claims WHERE venue_id = ?').run(id)
      deal.run(id, welcome, treat, nowIso())
      for (const m of soon) if (v.sports.includes(m.sport) && popularity(m) > 0.9) shows.run(id, m.id, Math.min(4, v.screens ?? 1), 1, nowIso())
    }
    db.prepare('UPDATE users SET name = ? WHERE email = ?').run(hebrew ? 'אלכס' : 'Alex', 'fan@cheers.test')

    // "Fill my bar": the next quiet game each of these bars wants a crowd for.
    const offer = db.prepare('INSERT OR IGNORE INTO offers (venue_id, match_id, text, total, created_at) VALUES (?, ?, ?, ?, ?)')
    offer.run('north-stand', 'fen-hapoel-bc', '15% off the bill', 8, nowIso())
    offer.run('half-time-social', 'rma-bar', 'A free snack platter', 10, nowIso())

    const fans: number[] = []
    for (let i = 0; i < FANS; i++) fans.push(Number(user.run(`demo.crowd${i}@cheers.test`, names[i % names.length], '', 'fan', null, nowIso()).lastInsertRowid))

    // Where everyone is heading tonight, by the size of the game and the bar's own regulars.
    const go = db.prepare('INSERT OR IGNORE INTO going (user_id, match_id, venue_id, created_at) VALUES (?, ?, ?, ?)')
    const cheer = db.prepare('INSERT OR IGNORE INTO fan_sides (user_id, match_id, side) VALUES (?, ?, ?)')
    const guess = db.prepare('INSERT OR IGNORE INTO predictions (user_id, match_id, venue_id, home, away, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    let next = 0
    for (const id of ['mta-hta', 'maccabi-bc-real', 'fen-hapoel-bc', 'rma-bar']) {
      const m = getMatch(id)!
      const israeli = new Set(['tel-aviv', 'jerusalem', 'haifa'])
      const rooms = BROADCASTS.filter((b) => b.matchId === id && israeli.has(VENUES.find((v) => v.id === b.venueId)!.city)).slice(0, 6)
      for (const [k, b] of rooms.entries()) {
        const lean = r()
        for (let n = 2 + Math.floor(r() * 5); n > 0; n--) {
          const fan = fans[next++ % fans.length]
          go.run(fan, id, b.venueId, nowIso())
          cheer.run(fan, id, r() < lean ? 'home' : 'away')
          if (statusOf(m, Date.now()) === 'upcoming' && canGuess(m) && k < 5) {
            const at = () => (m.sport === 'basketball' ? 74 + Math.floor(r() * 22) : Math.floor(r() * 4))
            guess.run(fan, id, b.venueId, at(), at(), nowIso())
          }
        }
      }
    }
  })
}
