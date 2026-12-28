import { randomInt } from 'node:crypto'
import { BIG_GAMES, installCatalog, type Catalog, type WireMatch } from '../../src/data/demo'
import type { Team } from '../../src/types'
import { type DB, nowIso, tx } from '../db'
import { FEEDS, feedOf, getFeed, learnLogos, teamsOf, toFixture, type Fixture, type Get } from './feeds'
import snapshot from './snapshot.json' with { type: 'json' }
import { REAL_VENUES } from './venues'

/*
 * Real mode: real fixtures, real bars, and nothing invented. A game only shows
 * at a bar when the bar, a fan or the team says so.
 *
 * `refreshStep` does one small piece of work and says when to call it again,
 * so the same code runs on a timer (Node) or on alarms (Cloudflare).
 */

const SCHEMA = `
CREATE TABLE IF NOT EXISTS fixtures (
  id          TEXT PRIMARY KEY,
  league      TEXT NOT NULL,
  start       TEXT NOT NULL,
  data        TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS fixtures_start ON fixtures (start);

CREATE TABLE IF NOT EXISTS feed_jobs (
  key         TEXT PRIMARY KEY,
  due_at      INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS feed_status (
  id          INTEGER PRIMARY KEY CHECK (id = 1),
  ok          INTEGER NOT NULL DEFAULT 0,
  failed      INTEGER NOT NULL DEFAULT 0,
  ok_at       TEXT,
  error       TEXT,
  error_at    TEXT
);
INSERT OR IGNORE INTO feed_status (id) VALUES (1);
`

const MIN = 60_000
const HOUR = 60 * MIN
/** 30 requests a minute is the feed's limit; stay clearly under it. */
const GAP = 2_600
const KEEP_BEFORE = 36 * HOUR
const KEEP_AFTER = 24 * 24 * HOUR

const put = (db: DB, f: Fixture) =>
  db
    .prepare(
      `INSERT INTO fixtures (id, league, start, data, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET start = excluded.start, data = excluded.data, updated_at = excluded.updated_at
       WHERE excluded.data != fixtures.data`,
    )
    .run(f.id, f.league, f.start, JSON.stringify(f), nowIso())

const load = (db: DB, now: number) =>
  (
    db
      .prepare('SELECT data FROM fixtures WHERE start > ? AND start < ? ORDER BY start')
      .all(new Date(now - KEEP_BEFORE).toISOString(), new Date(now + KEEP_AFTER).toISOString()) as { data: string }[]
  ).map((r) => JSON.parse(r.data) as Fixture)

const later = (db: DB, key: string, at: number) =>
  db.prepare('INSERT INTO feed_jobs (key, due_at) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET due_at = excluded.due_at').run(key, at)
const once = (db: DB, key: string, at: number) => db.prepare('INSERT OR IGNORE INTO feed_jobs (key, due_at) VALUES (?, ?)').run(key, at)

learnLogos(snapshot as unknown as Fixture[])

let current: Catalog | null = null
export const catalog = () => current

/** Reads the stored fixtures into the shared data module the API and the app both use. */
export function publish(db: DB, now = Date.now()) {
  const teams = new Map<string, Team>()
  const matches: WireMatch[] = []
  const fixtures = load(db, now)
  learnLogos(fixtures)
  for (const f of fixtures) {
    if (f.state === 'off') continue
    const [h, a] = teamsOf(f)
    teams.set(h.id, h)
    teams.set(a.id, a)
    matches.push({ id: f.id, sport: feedOf(f.league)!.sport, league: f.league, home: h.id, away: a.id, stage: f.stage, start: f.start, state: f.state, score: f.score })
  }
  const at = String((db.prepare('SELECT MAX(updated_at) AS t FROM fixtures').get() as { t: string | null }).t ?? '')
  current = { real: true, at, teams: [...teams.values()], matches, venues: REAL_VENUES }
  installCatalog(current)
}

/** Codes bar owners use to take over their bar. Random, one use, listed only on the team page. */
function claimCodes(db: DB) {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  const has = new Set((db.prepare('SELECT venue_id FROM venue_claims').all() as { venue_id: string }[]).map((r) => r.venue_id))
  for (const v of REAL_VENUES) {
    if (has.has(v.id)) continue
    const code = Array.from({ length: 10 }, () => letters[randomInt(0, letters.length)]).join('')
    db.prepare('INSERT INTO venue_claims (code, venue_id) VALUES (?, ?)').run(code, v.id)
  }
}

export function openReal(db: DB, now = Date.now()) {
  db.exec(SCHEMA)
  tx(db, () => {
    const n = db.prepare('SELECT COUNT(*) AS n FROM fixtures').get() as { n: number }
    // The bundled snapshot means the very first visitor already sees games.
    if (!n.n) for (const f of snapshot as unknown as Fixture[]) put(db, f)
    claimCodes(db)
    FEEDS.forEach((f, i) => once(db, `next:${f.league}`, now + i))
  })
  publish(db, now)
}

/** Is the fixtures feed answering? Shown at /api/feed. */
export const feedStatus = (db: DB) => ({
  ...(db.prepare('SELECT ok, failed, ok_at AS okAt, error, error_at AS errorAt FROM feed_status').get() as object),
  waiting: (db.prepare('SELECT COUNT(*) AS n FROM feed_jobs WHERE due_at <= ?').get(Date.now()) as { n: number }).n,
})

const DAY_MS = 24 * HOUR
const dayStr = (t: number) => new Date(t).toISOString().slice(0, 10)

/** Runs the next due job, if any. Returns how long to wait before calling again. */
export async function refreshStep(db: DB, ask: Get = getFeed, now = Date.now()): Promise<number> {
  const get: Get = async (path) => {
    const events = await ask(path)
    db.prepare('UPDATE feed_status SET ok = ok + 1, ok_at = ?').run(nowIso())
    return events
  }
  const job = db.prepare('SELECT key, due_at FROM feed_jobs ORDER BY due_at LIMIT 1').get() as { key: string; due_at: number } | undefined
  if (!job) return HOUR
  if (job.due_at > now) return Math.max(GAP, job.due_at - now)
  const [kind, league, arg = '', season = ''] = job.key.split(':')
  const feed = feedOf(league)
  if (!feed) {
    db.prepare('DELETE FROM feed_jobs WHERE key = ?').run(job.key)
    return 0
  }
  try {
    if (kind === 'next' && !feed.rounds) {
      for (let d = -1; d < (feed.days ?? 3); d++) once(db, `day:${league}:${dayStr(now + d * DAY_MS)}`, now)
      later(db, job.key, now + 6 * HOUR)
      return 0
    }
    if (kind === 'next') {
      const [e] = await get(`eventsnextleague.php?id=${feed.id}`)
      const r = Number(e?.intRound)
      if (r > 0) for (let i = -1; i < feed.rounds; i++) if (r + i > 0) once(db, `round:${league}:${r + i}:${e.strSeason}`, now)
      later(db, job.key, now + 8 * HOUR)
      return GAP
    }
    const events = await get(kind === 'day' ? `eventsday.php?d=${arg}&l=${feed.id}` : `eventsround.php?id=${feed.id}&r=${arg}&s=${season}`)
    const list = events.map((e) => toFixture(e, feed)).filter((x) => x !== null)
    tx(db, () => list.forEach((f) => put(db, f)))
    if (list.length) publish(db, now)
    const starts = list.map((f) => Date.parse(f.start))
    const playing = list.some((f) => f.state !== 'finished' && f.state !== 'off' && Date.parse(f.start) < now + 10 * MIN && Date.parse(f.start) > now - 5 * HOUR)
    const over = kind === 'day' ? Date.parse(arg) < now - 2 * DAY_MS : starts.length > 0 && Math.max(...starts) < now - DAY_MS
    if (over) db.prepare('DELETE FROM feed_jobs WHERE key = ?').run(job.key)
    else {
      // Scores every few minutes while a round is being played, otherwise wait for the next kick-off or a routine check.
      const next = Math.min(...starts.filter((s) => s > now).map((s) => s + 5 * MIN), now + 4 * HOUR)
      later(db, job.key, playing ? now + 4 * MIN : Math.max(next, now + 10 * MIN))
    }
    return GAP
  } catch (e) {
    // Over the limit or offline: leave everything as it is and try again shortly.
    const why = e instanceof Error ? e.message : String(e)
    console.warn('[fixtures]', why)
    db.prepare('UPDATE feed_status SET failed = failed + 1, error = ?, error_at = ?').run(why.slice(0, 200), nowIso())
    later(db, job.key, now + 3 * MIN)
    return 65_000
  }
}

/** Node: keep refreshing for as long as the process lives. */
export function keepFresh(db: DB) {
  const tick = async () => {
    const wait = await refreshStep(db)
    setTimeout(tick, Math.min(wait, HOUR)).unref()
  }
  void tick()
}

export { BIG_GAMES }
