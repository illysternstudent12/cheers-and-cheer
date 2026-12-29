import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

/*
 * SQLite via Node's built-in driver. The schema is plain SQL with no
 * SQLite-only features beyond AUTOINCREMENT, so it moves to Postgres with
 * minimal changes when the pilot outgrows a single file.
 */

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  email       TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  pw          TEXT NOT NULL,
  role        TEXT NOT NULL DEFAULT 'fan' CHECK (role IN ('fan','venue')),
  venue_id    TEXT,
  prefs       TEXT,
  seeded      INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token       TEXT PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS bookings (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  code          TEXT NOT NULL UNIQUE,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  venue_id      TEXT NOT NULL,
  match_id      TEXT NOT NULL,
  party_size    INTEGER NOT NULL CHECK (party_size BETWEEN 1 AND 12),
  tables_needed INTEGER NOT NULL,
  slot_offset   INTEGER NOT NULL,
  arrive_at     TEXT NOT NULL,
  status        TEXT NOT NULL CHECK (status IN ('confirmed','cancelled','checked_in','no_show')),
  note          TEXT,
  match_title   TEXT NOT NULL,
  match_start   TEXT NOT NULL,
  venue_name    TEXT NOT NULL,
  seeded        INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL,
  cancelled_at  TEXT,
  checked_in_at TEXT
);
CREATE INDEX IF NOT EXISTS bookings_venue_match ON bookings (venue_id, match_id, status);
CREATE INDEX IF NOT EXISTS bookings_user ON bookings (user_id);

CREATE TABLE IF NOT EXISTS going (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  match_id    TEXT NOT NULL,
  venue_id    TEXT,
  created_at  TEXT NOT NULL,
  PRIMARY KEY (user_id, match_id)
);

CREATE TABLE IF NOT EXISTS fav_venues (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  venue_id    TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  PRIMARY KEY (user_id, venue_id)
);

CREATE TABLE IF NOT EXISTS parties (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,
  host_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  match_id    TEXT NOT NULL,
  venue_id    TEXT NOT NULL,
  title       TEXT NOT NULL,
  note        TEXT,
  match_title TEXT NOT NULL,
  match_start TEXT NOT NULL,
  venue_name  TEXT NOT NULL,
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS party_members (
  party_id    INTEGER NOT NULL REFERENCES parties(id) ON DELETE CASCADE,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at   TEXT NOT NULL,
  PRIMARY KEY (party_id, user_id)
);

CREATE TABLE IF NOT EXISTS invites (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  party_id    INTEGER NOT NULL REFERENCES parties(id) ON DELETE CASCADE,
  email       TEXT NOT NULL,
  invited_by  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined')),
  created_at  TEXT NOT NULL,
  UNIQUE (party_id, email)
);

CREATE TABLE IF NOT EXISTS broadcast_overrides (
  venue_id    TEXT NOT NULL,
  match_id    TEXT NOT NULL,
  screens     INTEGER NOT NULL,
  sound       INTEGER NOT NULL,
  status      TEXT NOT NULL CHECK (status IN ('verified','hidden')),
  updated_at  TEXT NOT NULL,
  PRIMARY KEY (venue_id, match_id)
);

-- One-time codes a venue owner enters at sign-up to claim their venue.
CREATE TABLE IF NOT EXISTS venue_claims (
  code        TEXT PRIMARY KEY,
  venue_id    TEXT NOT NULL,
  used_by     INTEGER REFERENCES users(id)
);

-- "Is it really on?" One report per fan, bar and game; a new one replaces the old.
CREATE TABLE IF NOT EXISTS screen_checks (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  venue_id    TEXT NOT NULL,
  match_id    TEXT NOT NULL,
  showing     INTEGER NOT NULL,
  sound       INTEGER NOT NULL,
  presence    TEXT NOT NULL CHECK (presence IN ('gps','ticket','demo')),
  seeded      INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL,
  PRIMARY KEY (user_id, venue_id, match_id)
);

-- "Put it on": fans asking a bar to show a game it hasn't listed.
CREATE TABLE IF NOT EXISTS screen_requests (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  venue_id    TEXT NOT NULL,
  match_id    TEXT NOT NULL,
  guests      INTEGER NOT NULL CHECK (guests BETWEEN 1 AND 12),
  seeded      INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL,
  PRIMARY KEY (user_id, venue_id, match_id)
);

-- Fans who say a bar will show a game, without being there yet.
CREATE TABLE IF NOT EXISTS screen_tips (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  venue_id    TEXT NOT NULL,
  match_id    TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  PRIMARY KEY (user_id, venue_id, match_id)
);

-- Games our own team confirmed by calling the bar.
CREATE TABLE IF NOT EXISTS staff_listings (
  venue_id    TEXT NOT NULL,
  match_id    TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  PRIMARY KEY (venue_id, match_id)
);

CREATE TABLE IF NOT EXISTS venue_settings (
  venue_id    TEXT PRIMARY KEY,
  tables      INTEGER NOT NULL,
  updated_at  TEXT NOT NULL
);

-- What the bar says about itself on its page. Empty means: show what we already knew.
CREATE TABLE IF NOT EXISTS venue_profiles (
  venue_id    TEXT PRIMARY KEY,
  tagline     TEXT NOT NULL,
  hours       TEXT NOT NULL,
  phone       TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

-- Bars that asked to become partners. Only the team page reads these.
CREATE TABLE IF NOT EXISTS partner_requests (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_id    TEXT,
  bar         TEXT NOT NULL,
  name        TEXT NOT NULL,
  phone       TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  done_at     TEXT
);

-- What a bar has agreed to give. Empty means the bar gives nothing.
CREATE TABLE IF NOT EXISTS venue_deals (
  venue_id    TEXT PRIMARY KEY,
  welcome     TEXT NOT NULL DEFAULT '',
  treat       TEXT NOT NULL DEFAULT '',
  updated_at  TEXT NOT NULL
);

-- "Fill my bar": an offer for one game, for the first so many groups.
CREATE TABLE IF NOT EXISTS offers (
  venue_id    TEXT NOT NULL,
  match_id    TEXT NOT NULL,
  text        TEXT NOT NULL,
  total       INTEGER NOT NULL,
  created_at  TEXT NOT NULL,
  PRIMARY KEY (venue_id, match_id)
);

-- One coupon per group, bar and game. The words are kept as they were promised.
CREATE TABLE IF NOT EXISTS coupons (
  code        TEXT PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  venue_id    TEXT NOT NULL,
  match_id    TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('visit','prize')),
  from_offer  INTEGER NOT NULL DEFAULT 0,
  text        TEXT NOT NULL,
  match_title TEXT NOT NULL,
  opens_at    TEXT NOT NULL,
  ends_at     TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  used_at     TEXT,
  UNIQUE (user_id, venue_id, match_id, kind)
);
CREATE INDEX IF NOT EXISTS coupons_venue ON coupons (venue_id, match_id);

-- Guess the score with the people at your bar. No money, one guess per game.
CREATE TABLE IF NOT EXISTS predictions (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  match_id    TEXT NOT NULL,
  venue_id    TEXT NOT NULL,
  home        INTEGER NOT NULL,
  away        INTEGER NOT NULL,
  created_at  TEXT NOT NULL,
  PRIMARY KEY (user_id, match_id)
);
CREATE TABLE IF NOT EXISTS prediction_results (
  match_id    TEXT NOT NULL,
  venue_id    TEXT NOT NULL,
  user_id     INTEGER NOT NULL,
  home        INTEGER NOT NULL,
  away        INTEGER NOT NULL,
  settled_at  TEXT NOT NULL,
  PRIMARY KEY (match_id, venue_id)
);

-- "How was it?", asked once after a night the bar scanned them in for. 3 is great, 1 is not.
CREATE TABLE IF NOT EXISTS night_ratings (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  venue_id    TEXT NOT NULL,
  match_id    TEXT NOT NULL,
  score       INTEGER NOT NULL CHECK (score BETWEEN 1 AND 3),
  created_at  TEXT NOT NULL,
  PRIMARY KEY (user_id, venue_id, match_id)
);

-- Who a fan is cheering for tonight. Only ever shown as totals.
CREATE TABLE IF NOT EXISTS fan_sides (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  match_id    TEXT NOT NULL,
  side        TEXT NOT NULL CHECK (side IN ('home','away')),
  PRIMARY KEY (user_id, match_id)
);
`

export type DB = DatabaseSync

export function openDb(file: string): DB {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec(SCHEMA)
  return db
}

/** Run fn inside a transaction (node:sqlite has no helper). */
export function tx<T>(db: DB, fn: () => T): T {
  // Cloudflare's SQLite has its own transaction call and refuses a hand-written BEGIN.
  const own = (db as { transaction?: (fn: () => T) => T }).transaction
  if (own) return own.call(db, fn)
  db.exec('BEGIN IMMEDIATE')
  try {
    const out = fn()
    db.exec('COMMIT')
    return out
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}

export const nowIso = () => new Date().toISOString()
