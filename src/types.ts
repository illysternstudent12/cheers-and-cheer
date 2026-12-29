export type SportId = 'football' | 'basketball' | 'tennis' | 'motorsport' | 'american-football'

export interface Sport {
  id: SportId
  name: string
  /** Plural noun used in copy, e.g. "12 football games" */
  noun: string
}

export interface League {
  id: string
  name: string
  short: string
  sport: SportId
  region: string
}

export interface Team {
  id: string
  name: string
  short: string
  sport: SportId
  league: string
  city: string
  /** [primary, secondary] — used to draw a generic crest, never an official logo */
  colors: [string, string]
  aliases?: string[]
  /** The club's own logo, when the fixtures feed has one */
  badge?: string
}

export type CityId = 'tel-aviv' | 'jerusalem' | 'haifa' | 'london' | 'barcelona' | 'new-york' | 'herzliya' | 'netanya' | 'modiin' | 'rishon' | 'eilat'

export interface City {
  id: CityId
  name: string
  /** The English name, once `name` is in another language */
  en?: string
  country: string
  pilot?: boolean
  /** Map centre + default zoom */
  lat: number
  lng: number
  zoom: number
}

export interface Showing {
  city: CityId
  venues: number
  fans: number
}

export interface Match {
  id: string
  sport: SportId
  league: string
  home?: string
  away?: string
  /** Used for events without two teams (tennis, motorsport) */
  title?: string
  participants?: [string, string]
  stage: string
  start: Date
  durationMin: number
  broadcast: string
  showings: Showing[]
  aliases?: string[]
  /** Pre-set final score used to simulate live/finished states in the demo */
  final: [number, number]
  /** Real fixtures only: what the results feed says, if anything */
  state?: 'upcoming' | 'live' | 'finished'
  score?: [number, number] | null
}

export type MatchStatus = 'upcoming' | 'live' | 'finished'

export type Atmosphere = 'lively' | 'supporters' | 'casual' | 'lounge' | 'family'

export interface Venue {
  id: string
  name: string
  city: CityId
  area: string
  lat: number
  lng: number
  /** Short editorial line */
  tagline: string
  /** Tables fans can book in the app; 0 until a real bar sets its own number */
  tables: number
  sports: SportId[]
  /** Index into the illustration palette */
  look: number
  /*
   * Everything below is known for the demo bars. For real bars it is filled in
   * only when we actually know it, and the app leaves out what's missing.
   */
  atmosphere?: Atmosphere
  description?: string
  screens?: number
  /** e.g. "4m projector" — the room's hero screen */
  bigScreen?: string
  capacity?: number
  /** Teams whose supporters call this place home */
  homeOf?: string[]
  kitchen?: string
  drinks?: string
  terrace?: boolean
  accessible?: boolean
  priceLevel?: 1 | 2 | 3
  rating?: number
  reviews?: number
  hours?: string
  est?: number
  address?: string
  phone?: string
  link?: string
  linkLabel?: string
  /** The bar's own logo, taken from its official site; `dark` when it is drawn for a dark background */
  logo?: { src: string; dark?: boolean }
  /** Public sources say this bar shows games (not which ones) */
  showsSport?: boolean
}

export interface WatchParty {
  name: string
  host: string
  team?: string
}

export interface Broadcast {
  matchId: string
  venueId: string
  screens: number
  mainScreen: boolean
  sound: boolean
  /** verified = confirmed by the venue for this match; reported = fan-reported, awaiting confirmation */
  status: 'verified' | 'reported'
  verifiedMinAgo: number
  fans: number
  tablesLeft: number
  watchParty?: WatchParty
}
