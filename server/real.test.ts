/**
 * Real mode, end to end: real fixtures and bars, and nothing invented.
 *   npm run test:real                                  against a Node server in memory
 *   BASE=http://localhost:8787 npm run test:real       against a running `npm run dev:worker`
 */
import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import type { Catalog } from '../src/data/demo'
import { createApp } from './app'
import { openDb } from './db'
import { catalog, openReal, publish, refreshStep } from './real/index'
import { toFixture, feedOf } from './real/feeds'

const KEY = 'test-team-key'
let origin = process.env.BASE
let close = () => {}
const db = openDb(':memory:')
openReal(db)
if (!origin) {
  const server = createApp(db, { catalog, teamKey: KEY, timeZone: 'Asia/Jerusalem' }).listen(0)
  origin = `http://localhost:${(server.address() as AddressInfo).port}`
  close = () => server.close()
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function client() {
  let cookie = ''
  return async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const res = await fetch(`${origin}/api${path}`, {
      method,
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    })
    const set = res.headers.get('set-cookie')
    if (set) cookie = set.split(';')[0]
    return { status: res.status, body: (await res.json()) as Record<string, any> }
  }
}
let passed = 0
async function step(name: string, fn: () => Promise<void> | void) {
  await fn()
  passed++
  console.log(`  ✓ ${name}`)
}

const fan = client()
const friend = client()
const owner = client()
const team = { 'x-team-key': KEY }
const tag = Math.random().toString(36).slice(2, 8)

const cat = (await fan('GET', '/catalog')).body as unknown as Catalog
const soon = cat.matches.filter((m) => Date.parse(m.start) > Date.now() + 2 * 3_600_000)
const game = soon[0]
const other = soon.find((m) => m.sport === game.sport && m.id !== game.id)!
// Each run against a long-lived server takes over a different bar.
const codes = (await fan('GET', '/team/bars', undefined, team)).body.codes as { venueId: string; code: string; used: number }[]
const claim = codes.find((c) => !c.used)!
const bar = cat.venues.find((v) => v.id === claim.venueId)!
const rival = cat.venues.find((v) => v.id !== bar.id)!
const at = { venueId: bar.id, matchId: game.id }
const live = async (c = fan) => (await c('GET', '/live')).body

await step('the catalog has real games and bars', () => {
  assert.equal(cat.real, true)
  assert.ok(cat.matches.length > 50 && cat.venues.length >= 15)
  for (const m of cat.matches) assert.ok(cat.teams.some((t) => t.id === m.home) && cat.teams.some((t) => t.id === m.away), m.id)
})
await step('a name is enough to join', async () => {
  assert.equal((await fan('POST', '/auth/guest', { name: 'Dana' })).status, 201)
  assert.equal((await friend('POST', '/auth/guest', { name: 'Omer' })).status, 201)
  assert.equal((await fan('GET', '/auth/me')).body.user.name, 'Dana')
})
await step('nothing is listed until somebody says so', async () => {
  assert.equal((await fan('POST', '/bookings', { ...at, partySize: 2, slotOffset: 0 })).status, 400)
  assert.equal((await fan('POST', '/coupons', at)).status, 400)
  assert.equal((await fan('GET', `/availability/${bar.id}/${game.id}`)).body.showing, false)
})
await step('one phone asks, the other phone sees it', async () => {
  assert.equal((await fan('POST', '/requests', { ...at, guests: 4 })).status, 201)
  assert.equal((await friend('POST', '/requests', { ...at, guests: 3 })).status, 201)
  const r = (await live(friend)).requests.find((x: any) => x.venueId === bar.id && x.matchId === game.id)
  assert.deepEqual([r.fans, r.guests], [2, 7])
})
await step('a tip lists the game, but takes no bookings', async () => {
  assert.equal((await fan('POST', '/tips', at)).status, 201)
  assert.equal((await live()).tips.find((t: any) => t.venueId === bar.id && t.matchId === game.id).fans, 1)
  const b = await fan('POST', '/bookings', { ...at, partySize: 4, slotOffset: -30 })
  assert.equal(b.status, 409)
  assert.match(b.body.error, /doesn’t take bookings/)
})
await step('nobody can pretend to be at a real bar', async () => {
  const now = await fan('POST', '/checks', { ...at, showing: true, sound: true, demo: true })
  assert.ok([400, 403].includes(now.status))
})
await step('the team page needs the password', async () => {
  assert.equal((await fan('GET', '/team/bars')).status, 401)
  assert.equal((await fan('PUT', '/team/listing', { venueId: rival.id, matchId: game.id, on: true }, team)).status, 200)
  assert.ok((await live()).called.some((c: any) => c.venueId === rival.id && c.matchId === game.id))
  assert.equal((await fan('PUT', '/team/listing', { venueId: rival.id, matchId: game.id, on: false }, team)).status, 200)
})
await step('a bar asks to join, and only the team sees it', async () => {
  const ask = { venueId: bar.id, name: 'Dana', phone: '050-000 0000' }
  assert.equal((await client()('POST', '/partners', { ...ask, phone: 'call me' })).status, 400)
  assert.equal((await client()('POST', '/partners', ask)).status, 201)
  assert.equal((await client()('POST', '/partners', ask)).status, 201)
  assert.equal((await client()('GET', '/team/bars')).status, 401)
  const asks = (await fan('GET', '/team/bars', undefined, team)).body.asks
  assert.equal(asks.filter((a: any) => a.venueId === bar.id).length, 1)
  assert.ok(!(await live()).partners.includes(bar.id), 'asking is not joining')
  assert.equal((await fan('POST', `/team/asks/${asks[0].id}/done`, {}, team)).status, 200)
})
await step('an owner takes over the bar with its code, once', async () => {
  const me = { name: 'Bar owner', email: `owner-${tag}@example.com`, password: 'long enough 1' }
  assert.equal((await owner('POST', '/auth/register', { ...me, venueCode: `CLAIM-${bar.id.toUpperCase()}` })).status, 400)
  assert.equal((await owner('POST', '/auth/register', { ...me, venueCode: claim.code })).body.user.venueId, bar.id)
  assert.equal((await client()('POST', '/auth/register', { ...me, email: `x-${tag}@example.com`, venueCode: claim.code })).status, 400)
  assert.ok((await live()).partners.includes(bar.id))
  assert.equal((await client()('POST', '/partners', { venueId: bar.id, name: 'X', phone: '0500000000' })).status, 409)
  assert.equal((await client()('POST', '/auth/login', me)).status, 200)
  assert.equal((await client()('POST', '/auth/login', { ...me, password: 'wrong password' })).status, 401)
})
await step('the owner says yes, sets tables, and fans can book', async () => {
  assert.equal((await owner('PUT', `/owner/broadcasts/${game.id}`, { screens: 2, sound: true, status: 'verified' })).status, 200)
  assert.equal((await owner('PUT', '/owner/settings', { tables: 8 })).status, 200)
  const b = await fan('POST', '/bookings', { ...at, partySize: 4, slotOffset: -30 })
  assert.equal(b.status, 201, b.body.error)
  assert.equal((await friend('GET', `/bookings/${b.body.booking.code}`)).status, 404)
  const c = await owner('POST', '/owner/checkin', { code: b.body.booking.code })
  assert.equal(c.body.booking.status, 'checked_in')
  assert.equal((await owner('GET', '/owner/analytics')).body.totals.bookings, 1)
})
await step('a bar gives nothing until it agrees, then one coupon per group that works once', async () => {
  const guest = client()
  await guest('POST', '/auth/guest', { name: 'Noa' })
  assert.equal((await guest('POST', '/coupons', at)).status, 409)
  assert.equal((await fan('PUT', '/owner/deals', { welcome: 'Free beer for all' })).status, 403)
  await owner('PUT', '/owner/deals', { welcome: '10% off', treat: 'Free fries' })
  const { coupon } = (await guest('POST', '/coupons', at)).body
  assert.equal(coupon.text, '10% off')
  assert.equal((await guest('POST', '/coupons', at)).body.coupon.code, coupon.code)
  assert.equal((await fan('GET', `/coupons/${coupon.code}`)).status, 404)
  assert.equal((await fan('POST', '/owner/checkin', { code: coupon.code })).status, 403)
  const early = Date.parse(game.start) - Date.now() > 4 * 3_600_000
  const first = await owner('POST', '/owner/checkin', { code: coupon.code })
  if (early) assert.match(first.body.error, /opens four hours/)
  else {
    assert.equal(first.body.already, false)
    assert.equal((await owner('POST', '/owner/checkin', { code: coupon.code })).body.already, true)
  }
})
await step('an offer for one game runs out, then the welcome is back', async () => {
  await owner('PUT', `/owner/broadcasts/${other.id}`, { screens: 1, sound: false, status: 'verified' })
  const here = { venueId: bar.id, matchId: other.id }
  assert.equal((await owner('PUT', `/owner/offers/${other.id}`, { text: 'Second round on us', total: 1 })).status, 200)
  const [a, b] = [client(), client()]
  await a('POST', '/auth/guest', { name: 'A' })
  await b('POST', '/auth/guest', { name: 'B' })
  assert.equal((await a('POST', '/coupons', here)).body.coupon.text, 'Second round on us')
  assert.equal((await b('POST', '/coupons', here)).body.coupon.text, '10% off')
  assert.equal((await live()).offers.find((o: any) => o.venueId === bar.id && o.matchId === other.id).left, 0)
  assert.ok((await owner('GET', `/owner/reach/${other.id}`)).body.fans >= 2)
})
await step('fans show up on the map by side, as totals only', async () => {
  const c = client()
  await c('POST', '/auth/guest', { name: 'Lior' })
  const before = (await live()).crowds.find((x: any) => x.venueId === bar.id && x.matchId === game.id)?.home ?? 0
  assert.equal((await c('POST', '/going', { ...at, side: 'home' })).status, 200)
  const now = (await live()).crowds.find((x: any) => x.venueId === bar.id && x.matchId === game.id)
  assert.equal(now.home, before + 1)
  assert.deepEqual(Object.keys(now).sort(), ['away', 'both', 'home', 'matchId', 'venueId'])
})
await step('guesses stay hidden until kick-off', async () => {
  assert.equal((await fan('POST', '/guesses', { ...at, home: 2, away: 1 })).status, 201)
  assert.equal((await friend('POST', '/guesses', { ...at, home: 0, away: 0 })).status, 201)
  assert.equal((await friend('POST', '/guesses', { ...at, home: -1, away: 0 })).status, 400)
  const { body } = await friend('GET', `/guesses/${bar.id}/${game.id}`)
  assert.equal(body.treat, 'Free fries')
  assert.deepEqual(body.guesses.map((g: any) => [g.name, g.me, g.home]), [['Dana', false, undefined], ['Omer', true, 0]])
})
if (!process.env.BASE)
  await step('the best guess wins the treat when the result is in', async () => {
    const row = db.prepare('SELECT data FROM fixtures WHERE id = ?').get(game.id) as { data: string }
    const f = JSON.parse(row.data)
    const save = (x: object) => (db.prepare('UPDATE fixtures SET data = ? WHERE id = ?').run(JSON.stringify(x), game.id), publish(db))
    save({ ...f, state: 'finished', score: [3, 1] })
    const { body } = await friend('GET', `/guesses/${bar.id}/${game.id}`)
    assert.deepEqual(body.guesses.map((g: any) => [g.name, g.won]), [['Dana', true], ['Omer', false]])
    const prize = (await live(fan)).mine.coupons.find((c: any) => c.kind === 'prize')
    assert.equal(prize.text, 'Free fries')
    assert.equal((await owner('POST', '/owner/checkin', { code: prize.code })).body.already, false)
    assert.equal((await owner('POST', '/owner/checkin', { code: prize.code })).body.already, true)
    save(f)
  })
await step('two bookings can’t take the same last table', async () => {
  await owner('PUT', '/owner/settings', { tables: 1 })
  await owner('PUT', `/owner/broadcasts/${other.id}`, { screens: 1, sound: false, status: 'verified' })
  const plan = (await fan('GET', `/availability/${bar.id}/${other.id}`)).body.plan as { offset: number; left: number }[]
  const slot = plan.find((s) => s.left === 1)!
  const go = (c: typeof fan) => c('POST', '/bookings', { venueId: bar.id, matchId: other.id, partySize: 4, slotOffset: slot.offset })
  assert.deepEqual((await Promise.all([go(fan), go(friend)])).map((r) => r.status).sort(), [201, 409])
})
await step('party links work for a friend', async () => {
  const p = await fan('POST', '/parties', { ...at, title: 'Our corner' })
  assert.equal(p.status, 201)
  assert.equal((await friend('POST', `/parties/${p.body.party.slug}/join`)).body.party.members.length, 2)
})
await step('signing out ends the session', async () => {
  await friend('POST', '/auth/logout')
  assert.equal((await friend('GET', '/auth/me')).body.user, null)
})

await step('the feed is read correctly and never invents a score', () => {
  const e = { idEvent: '1', strHomeTeam: 'Maccabi Tel Aviv', strAwayTeam: 'Hapoel Tel-Aviv', strTimestamp: '2027-01-02T18:00:00', strStatus: 'NS', strPostponed: 'no', intRound: '17', strSeason: '2026-2027', intHomeScore: null, intAwayScore: null }
  const f = feedOf('ligat-haal')!
  assert.equal(toFixture(e, f)!.start, '2027-01-02T18:00:00.000Z')
  assert.equal(toFixture(e, f)!.score, null)
  assert.deepEqual(toFixture({ ...e, strStatus: 'FT', intHomeScore: '2', intAwayScore: 0 }, f)!.score, [2, 0])
  assert.equal(toFixture({ ...e, strPostponed: 'yes' }, f)!.state, 'off')
})
await step('a feed that says no changes nothing and waits', async () => {
  const before = catalog()!.matches.length
  const wait = await refreshStep(db, () => Promise.reject(new Error('429')), Date.now() + 1000)
  assert.ok(wait >= 60_000)
  assert.equal(catalog()!.matches.length, before)
})
await step('new fixtures reach the catalog', async () => {
  const now = Date.now() + 2000
  const start = new Date(now + 86_400_000).toISOString().slice(0, 19)
  const e = { idEvent: '999', strHomeTeam: 'Brand New FC', strAwayTeam: 'Arsenal', strTimestamp: start, strStatus: 'NS', strPostponed: 'no', intRound: '5', strSeason: '2026-2027', intHomeScore: null, intAwayScore: null }
  for (let i = 0; i < 12; i++) await refreshStep(db, async () => [e], now + i)
  const m = catalog()!.matches.find((x) => x.id === 'g999')
  assert.ok(m)
  assert.ok(catalog()!.teams.some((t) => t.id === m.home && t.short.length === 3))
})

console.log(`\n${passed} passed`)
close()
