import { VENUES } from '../data/demo'
import type { LiveBroadcast } from '../state/live'
import type { CityId, Venue } from '../types'
import { distanceKm, type LatLng } from './geo'

/*
 * Crew: everyone says where they're coming from, and we find the bar where
 * the longest trip is as short as possible. The whole plan lives in the link,
 * so it works across phones in any group chat with no account and no server.
 */

export interface Mate {
  name: string
  area: string
}
export interface Area extends LatLng {
  id: string
  name: string
}
export const MAX_CREW = 12

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-')

export function areasOf(city: CityId): Area[] {
  const seen = new Map<string, Area>()
  for (const v of VENUES) if (v.city === city && !seen.has(v.area)) seen.set(v.area, { id: slug(v.area), name: v.area, lat: v.lat, lng: v.lng })
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/** "Dana~florentin_Omer~jaffa": short, readable, safe to paste. */
export const encodeCrew = (c: Mate[]) => c.map((m) => `${m.name.replace(/[~_]/g, ' ')}~${m.area}`).join('_')

export function decodeCrew(raw: string | null, areas: Area[]): Mate[] {
  if (!raw) return []
  return raw
    .split('_')
    .map((x) => x.split('~'))
    .filter(([n, a]) => n?.trim() && areas.some((r) => r.id === a))
    .slice(0, MAX_CREW)
    .map(([n, a]) => ({ name: n.trim().slice(0, 20), area: a }))
}

export interface Meet {
  venue: Venue
  b: LiveBroadcast
  trips: { mate: Mate; km: number }[]
  longest: number
  total: number
  fits: boolean
}

export function fairest(crew: Mate[], list: LiveBroadcast[], city: CityId, matchId: string): Meet[] {
  const areas = areasOf(city)
  const tables = Math.ceil(crew.length / 4)
  return list
    .filter((b) => b.matchId === matchId && b.proof.level !== 'off')
    .map((b) => ({ b, venue: VENUES.find((v) => v.id === b.venueId)! }))
    .filter(({ venue }) => venue.city === city)
    .map(({ b, venue }) => {
      const trips = crew.map((mate) => ({ mate, km: distanceKm(areas.find((a) => a.id === mate.area)!, venue) }))
      return { venue, b, trips, longest: Math.max(0, ...trips.map((t) => t.km)), total: trips.reduce((n, t) => n + t.km, 0), fits: b.bookable && b.tablesLeft >= tables }
    })
    .sort((a, b) => cost(a) - cost(b))
}

/** Fair first (longest trip), then short overall, then a bar we're sure about with a table. */
const cost = (m: Meet) => m.longest + 0.35 * (m.total / Math.max(1, m.trips.length)) - m.b.proof.pct / 100 - (m.b.sound ? 0.15 : 0) + (m.fits || !m.b.bookable ? 0 : 3)
