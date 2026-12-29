import { useMemo, useSyncExternalStore } from 'react'
import { DEMO, api, type LiveFeed } from '../api/client'
import { BROADCASTS, CATALOG_AT, MATCHES, REAL, VENUES, getMatch, getVenue } from '../data/demo'
import { loadCatalog } from './catalog'
import { NO_CHECKS, proofOf, type CheckTally, type Proof } from '../lib/proof'
import type { Broadcast, CityId, Showing, Venue } from '../types'

/*
 * Real activity from the server (venue confirmations, RSVPs, bookings),
 * layered over the generated demo listings. Everything here is labelled by
 * source so simulated numbers are never presented as verified.
 */

const EMPTY: LiveFeed = { partners: [], deals: [], offers: [], crowds: [], overrides: [], going: [], booked: [], settings: [], profiles: [], checks: [], requests: [], tips: [], called: [], catalogAt: '', mine: null, at: '' }
let state: LiveFeed = EMPTY
let version = 0
const subs = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | undefined
let inflight: Promise<void> | null = null

export function refreshLive(): Promise<void> {
  if (inflight) return inflight
  inflight = api<LiveFeed>('GET', '/live')
    .then(async (d) => {
      // New fixtures or scores on the server: fetch them before drawing.
      if (REAL && d.catalogAt !== CATALOG_AT) await loadCatalog()
      state = d
      version++
      subs.forEach((s) => s())
    })
    .catch(() => {
      /* offline: keep last known state */
    })
    .finally(() => {
      inflight = null
    })
  return inflight
}

function subscribe(cb: () => void) {
  subs.add(cb)
  if (!timer) {
    void refreshLive()
    timer = setInterval(refreshLive, 30_000)
    window.addEventListener('focus', onFocus)
  }
  return () => {
    subs.delete(cb)
    if (!subs.size && timer) {
      clearInterval(timer)
      timer = undefined
      window.removeEventListener('focus', onFocus)
    }
  }
}
const onFocus = () => void refreshLive()

/** Has this bar's owner joined? Read it where useLive or useBroadcasts already keeps the screen fresh. */
export const isPartner = (venueId: string) => state.partners.includes(venueId)

/** Partner bars that say they show the game, then bars others vouch for, then partners to ask, then the rest. */
export const rank = (b: LiveBroadcast) => (b.proof.level === 'off' ? 0 : b.lead ? (b.partner ? 1 : 0) : b.partner && b.listing === 'venue' ? 3 : 2)

/** The bar with whatever it has said about itself since joining. */
export function useProfiled(v: Venue): Venue {
  const p = useLive().profiles?.find((x) => x.venueId === v.id)
  return p ? { ...v, tagline: p.tagline || v.tagline, hours: p.hours || v.hours, phone: p.phone || v.phone } : v
}

export function useLive(): LiveFeed {
  return useSyncExternalStore(subscribe, () => state)
}

/** A broadcast with its source made explicit. */
export interface LiveBroadcast extends Broadcast {
  /**
   * Who says so: 'venue' = the owner's dashboard, 'demo' = generated listing,
   * and for real bars 'called' = our team phoned, 'tip' = fans, 'lead' = shows sport in general.
   */
  listing: 'venue' | 'demo' | 'called' | 'tip' | 'lead'
  /** Fans who tipped this game here */
  tips: number
  /** Not a listing at all, just a bar worth calling */
  lead?: boolean
  /** The bar works with us */
  partner: boolean
  /** The bar takes bookings in the app */
  bookable: boolean
  /** Real fans who said "I'm going" here (or booked) */
  confirmed: number
  updatedAt?: string
  /** What fans in the room report, and the certainty that follows from it */
  checks: CheckTally
  proof: Proof
}


export function mergeBroadcasts(feed: LiveFeed): LiveBroadcast[] {
  const ov = new Map(feed.overrides.map((o) => [`${o.venueId}:${o.matchId}`, o]))
  const booked = new Map(feed.booked.map((b) => [`${b.venueId}:${b.matchId}`, b]))
  const going = new Map(feed.going.filter((g) => g.venueId).map((g) => [`${g.venueId}:${g.matchId}`, g.n]))
  const checks = new Map(feed.checks.map((c) => [`${c.venueId}:${c.matchId}`, c]))
  const tips = new Map((feed.tips ?? []).map((t) => [`${t.venueId}:${t.matchId}`, t.fans]))
  const called = new Set((feed.called ?? []).map((c) => `${c.venueId}:${c.matchId}`))
  const tables = new Map(feed.settings.map((s) => [s.venueId, s.tables]))

  const out: LiveBroadcast[] = []
  const seen = new Set<string>()
  const build = (b: Broadcast | undefined, venueId: string, matchId: string): LiveBroadcast | undefined => {
    const key = `${venueId}:${matchId}`
    const o = ov.get(key)
    if (o?.status === 'hidden') return undefined
    const v = getVenue(venueId)
    if (!v) return undefined
    const total = tables.get(venueId) ?? v.tables
    const baselineBooked = b ? v.tables - b.tablesLeft : 0
    const realTables = booked.get(key)?.tables ?? 0
    const tally = checks.get(key) ?? NO_CHECKS
    const phoned = called.has(key)
    const status = o ? 'verified' : (b?.status ?? 'reported')
    return {
      matchId,
      venueId,
      screens: o?.screens ?? b?.screens ?? 1,
      mainScreen: o ? !!o.sound : (b?.mainScreen ?? false),
      sound: o ? !!o.sound : (b?.sound ?? tally.soundOn > tally.soundOff),
      status,
      checks: tally,
      proof: proofOf(o ? 'venue' : phoned ? 'called' : status === 'reported' ? 'reported' : 'listed', tally),
      verifiedMinAgo: o ? Math.max(0, Math.round((Date.now() - Date.parse(o.updatedAt)) / 60_000)) : (b?.verifiedMinAgo ?? 0),
      fans: b?.fans ?? 0,
      tablesLeft: Math.max(0, total - baselineBooked - realTables),
      watchParty: b?.watchParty,
      listing: o ? 'venue' : phoned ? 'called' : REAL ? 'tip' : 'demo',
      tips: tips.get(key) ?? 0,
      partner: feed.partners.includes(venueId),
      bookable: total > 0 && (!REAL || !!o),
      confirmed: going.get(key) ?? 0,
      updatedAt: o?.updatedAt,
    }
  }
  for (const b of BROADCASTS) {
    const key = `${b.venueId}:${b.matchId}`
    seen.add(key)
    const m = build(b, b.venueId, b.matchId)
    if (m) out.push(m)
  }
  // Games a venue added itself.
  for (const o of feed.overrides) {
    const key = `${o.venueId}:${o.matchId}`
    if (seen.has(key) || !getMatch(o.matchId)) continue
    const m = build(undefined, o.venueId, o.matchId)
    if (m) out.push(m)
  }
  // Real bars: anything our team or fans vouched for.
  for (const key of new Set([...called, ...tips.keys(), ...(REAL ? feed.checks.filter((c) => c.yes > 0).map((c) => `${c.venueId}:${c.matchId}`) : [])])) {
    const [venueId, matchId] = key.split(':')
    if (ov.has(key) || seen.has(key) || !getMatch(matchId)) continue
    const m = build(undefined, venueId, matchId)
    if (m) out.push(m)
  }
  return out
}

/** Bars that show sport but haven't spoken for this game: worth a phone call, never counted as showing it. */
export function leadsFor(list: LiveBroadcast[], matchId: string): LiveBroadcast[] {
  if (!REAL && !DEMO) return []
  const has = new Set(list.filter((b) => b.matchId === matchId).map((b) => b.venueId))
  const m = getMatch(matchId)
  return VENUES.filter((v) => (DEMO || v.showsSport) && !has.has(v.id) && m && v.sports.includes(m.sport)).map((v) => ({
    matchId, venueId: v.id, screens: 0, mainScreen: false, sound: false, status: 'reported', verifiedMinAgo: 0, fans: 0, tablesLeft: 0,
    listing: 'lead', lead: true, partner: isPartner(v.id), tips: 0, bookable: false, confirmed: 0, checks: NO_CHECKS, proof: proofOf('lead'),
  }))
}
export const withLeads = (list: LiveBroadcast[]) => (REAL || DEMO ? [...list, ...MATCHES.flatMap((m) => leadsFor(list, m.id))] : list)

let cache: { v: number; list: LiveBroadcast[] } | null = null
function merged(feed: LiveFeed): LiveBroadcast[] {
  if (!cache || cache.v !== version) cache = { v: version, list: mergeBroadcasts(feed) }
  return cache.list
}

export function useBroadcasts(): LiveBroadcast[] {
  const feed = useLive()
  return merged(feed)
}

/** Per-city showing summary from the merged list. */
export function showingsOf(list: LiveBroadcast[], matchId: string): (Showing & { confirmed: number })[] {
  const agg = new Map<CityId, Showing & { confirmed: number }>()
  for (const b of list) {
    if (b.matchId !== matchId) continue
    const city = getVenue(b.venueId)!.city
    const cur = agg.get(city) ?? { city, venues: 0, fans: 0, confirmed: 0 }
    cur.venues++
    cur.fans += b.fans
    cur.confirmed += b.confirmed
    agg.set(city, cur)
  }
  return [...agg.values()]
}

export function useShowing(matchId: string, city: CityId) {
  const list = useBroadcasts()
  return useMemo(() => showingsOf(list, matchId).find((s) => s.city === city), [list, matchId, city])
}

/** Real "I'm going" total for a game (all venues + undecided). */
export function useGoingCount(matchId: string): number {
  const feed = useLive()
  return feed.going.filter((g) => g.matchId === matchId).reduce((n, g) => n + g.n, 0)
}

/** What a bar gives for coming to this game through the app, if it agreed to anything. */
export function dealAt(feed: LiveFeed, venueId: string, matchId: string): { text: string; left?: number } | undefined {
  const o = feed.offers.find((x) => x.venueId === venueId && x.matchId === matchId && x.left > 0)
  if (o) return { text: o.text, left: o.left }
  const welcome = feed.deals.find((d) => d.venueId === venueId)?.welcome
  return welcome ? { text: welcome } : undefined
}
