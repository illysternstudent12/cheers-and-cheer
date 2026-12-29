import type { CheckTally } from '../lib/proof'

/** Thin JSON client for the Cheers & Cheer API (same origin, cookie session). */
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** A single self-contained page (no address bar of its own), used to share previews. */
export const PREVIEW = import.meta.env.MODE === 'preview'
/** The demo with invented bars, served next to the real app at /demo. */
export const DEMO = import.meta.env.MODE === 'demo'
/** The GitHub Pages, demo and preview builds have no server: the API runs inside the visitor's browser instead. */
export const STATIC_SITE = import.meta.env.MODE === 'pages' || DEMO || PREVIEW

export async function api<T = unknown>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  if (STATIC_SITE) {
    const { request } = await import('virtual:browser-api')
    const out = await request(method, path, body)
    const data = (out.data ?? {}) as { error?: string }
    if (out.status >= 400) throw new ApiError(out.status, data.error ?? 'Something went wrong.')
    return out.data as T
  }
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Can’t reach the server. Check your connection and try again.')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, data.error ?? 'Something went wrong.')
  return data as T
}

/* ------------------------------ API types ------------------------------ */

export interface SessionUser {
  id: number
  /** Empty for guests */
  email: string
  guest: boolean
  name: string
  role: 'fan' | 'venue'
  venueId: string | null
  prefs: { favTeams: string[]; favLeagues: string[]; city: string } | null
}

export interface Booking {
  id: number
  code: string
  venueId: string
  matchId: string
  partySize: number
  tables: number
  slotOffset: number
  arriveAt: string
  status: 'confirmed' | 'cancelled' | 'checked_in' | 'no_show'
  note: string | null
  matchTitle: string
  matchStart: string
  venueName: string
  createdAt: string
  checkedInAt: string | null
  guestName?: string
  seeded: boolean
}

export interface Party {
  slug: string
  title: string
  note: string | null
  matchId: string
  venueId: string
  matchTitle: string
  matchStart: string
  venueName: string
  host: string
  isHost: boolean
  joined: boolean
  members: string[]
  invites?: { email: string; status: string }[]
}

export interface Invite {
  id: number
  slug: string
  title: string
  matchTitle: string
  matchStart: string
  venueName: string
  fromName: string
}

export interface Override {
  venueId: string
  matchId: string
  screens: number
  sound: number
  status: 'verified' | 'hidden'
  updatedAt: string
}

export interface Coupon {
  code: string
  venueId: string
  matchId: string
  /** 'visit' for coming, 'prize' for the best guess */
  kind: 'visit' | 'prize'
  text: string
  matchTitle: string
  opensAt: string
  endsAt: string
  usedAt: string | null
  guestName?: string
}

export interface GuessBoard {
  treat: string
  /** From kick-off everybody sees everybody's guess */
  open: boolean
  score: [number, number] | null
  guesses: { name: string; me: boolean; won: boolean; home?: number; away?: number }[]
}

export interface LiveFeed {
  /** Bars whose owner has joined */
  partners: string[]
  /** What bars agreed to give: a welcome for coming through the app, a treat for the best guess */
  deals: { venueId: string; welcome: string; treat: string }[]
  /** "Fill my bar": one game, while coupons last */
  offers: { venueId: string; matchId: string; text: string; left: number }[]
  /** People heading to each bar, by the side they cheer for */
  crowds: { venueId: string; matchId: string; home: number; away: number; both: number }[]
  overrides: Override[]
  going: { matchId: string; venueId: string | null; n: number }[]
  booked: { venueId: string; matchId: string; tables: number; guests: number }[]
  settings: { venueId: string; tables: number }[]
  profiles: { venueId: string; tagline: string; hours: string; phone: string }[]
  checks: ({ venueId: string; matchId: string } & CheckTally)[]
  requests: { venueId: string; matchId: string; fans: number; guests: number; seeded: number }[]
  /** Real bars only: fans' tips, and games our team confirmed by phone */
  tips: { venueId: string; matchId: string; fans: number }[]
  called: { venueId: string; matchId: string }[]
  catalogAt: string
  mine: {
    tips: { venueId: string; matchId: string }[]
    checks: { venueId: string; matchId: string; showing: number }[]
    requests: { venueId: string; matchId: string; guests: number }[]
    going: { matchId: string; venueId: string | null }[]
    favorites: string[]
    coupons: Coupon[]
    guesses: { matchId: string; venueId: string; home: number; away: number }[]
    ratings: { matchId: string; venueId: string; score: number }[]
    sides: { matchId: string; side: 'home' | 'away' }[]
    bookings: { code: string; venueId: string; matchId: string; status: string }[]
  } | null
  at: string
}

export interface SlotPlanResponse {
  showing: boolean
  plan: { offset: number; capacity: number; left: number }[]
  total: number
}

export interface Passport {
  nights: number
  bars: number
  booked: number
  checks: number
  requests: number
  hosted: number
}
