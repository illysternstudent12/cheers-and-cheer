import type { Atmosphere, Broadcast, CityId, Match, Venue } from '../types'
import { REAL_VENUES } from '../../server/real/venues'
import { inDemo } from '../lib/demoClock'
import { rng } from './rand'

type RawVenue = Omit<Venue, 'look' | 'rating' | 'reviews' | 'est'> & Partial<Pick<Venue, 'look' | 'rating' | 'reviews' | 'est'>>

/** Every sport on the demo's schedule, for bars known to show games. */
const ALL_SPORTS: Venue['sports'] = ['football', 'basketball', 'tennis', 'motorsport', 'american-football']

/** Illustrative venues for local work and tests: names, details and coordinates are demo data, not real partners. */
const RAW: RawVenue[] = [
  { id: 'copper-tap', name: 'The Copper Tap', city: 'tel-aviv', area: 'Florentin', lat: 32.0567, lng: 34.7697, atmosphere: 'lively', tagline: 'Copper pendants, cold taps, every big game.', description: 'A long brick room under a row of copper lamps, with the main match on a wall-sized screen and the sound up. Standing room fills fast after kick-off; book a table if you want to sit.', screens: 6, bigScreen: '4m projector', capacity: 140, tables: 22, sports: ['football', 'basketball', 'tennis'], kitchen: 'Full kitchen until 01:00', drinks: '14 taps · local craft', terrace: false, accessible: true, priceLevel: 2, hours: '16:00–03:00', est: 2016 },
  { id: 'north-stand', name: 'North Stand Bar', city: 'tel-aviv', area: 'Old North', lat: 32.0912, lng: 34.7812, atmosphere: 'supporters', tagline: 'Where the yellow end watches away games.', description: 'Scarves on the ceiling and chants in the stairwell. Home of a Maccabi supporters’ group on match nights, with four screens and the commentary always on.', screens: 4, capacity: 110, tables: 16, sports: ['football', 'basketball'], homeOf: ['maccabi-tel-aviv', 'maccabi-bc'], kitchen: 'Grill & bar food', drinks: '8 taps', terrace: true, accessible: false, priceLevel: 1, hours: '17:00–02:00', est: 2009 },
  { id: 'arch-ale', name: 'Arch & Ale', city: 'tel-aviv', area: 'Kerem HaTeimanim', lat: 32.0693, lng: 34.7678, atmosphere: 'casual', tagline: 'A vaulted cellar bar with a terrace for the late games.', description: 'Stone arches, a quiet back room and a terrace with a big outdoor screen. A relaxed place to watch with friends, with sound on the main screen only.', screens: 3, bigScreen: 'Outdoor 3m screen', capacity: 90, tables: 18, sports: ['football', 'tennis', 'motorsport'], kitchen: 'Small plates', drinks: 'Cask ales · natural wine', terrace: true, accessible: true, priceLevel: 2, hours: '12:00–01:00', est: 2018 },
  { id: 'half-time-social', name: 'Half Time Social', city: 'tel-aviv', area: 'Rothschild', lat: 32.0641, lng: 34.7748, atmosphere: 'lounge', tagline: 'Leather booths, cocktails, the game in high definition.', description: 'Walnut panelling, leather booths and a cocktail list built around game night. Each booth has its own screen and the main room keeps the volume civilised.', screens: 8, bigScreen: 'LED wall', capacity: 80, tables: 20, sports: ['football', 'basketball', 'tennis', 'motorsport'], kitchen: 'Kitchen & bar snacks', drinks: 'Cocktails · whisky list', terrace: false, accessible: true, priceLevel: 3, hours: '18:00–02:00', est: 2021 },
  { id: 'corner-flag', name: 'The Corner Flag', city: 'tel-aviv', area: 'Dizengoff', lat: 32.0785, lng: 34.7738, atmosphere: 'lively', tagline: 'Football first, and loud about it.', description: 'A football pub off Dizengoff Square with a wall of five screens and a bar that pours fast at half time. Premier League weekends are standing room.', screens: 5, capacity: 120, tables: 14, sports: ['football'], kitchen: 'Burgers & wings', drinks: '10 taps', terrace: true, accessible: true, priceLevel: 1, hours: '15:00–03:00', est: 2012 },
  { id: 'sixth-man', name: 'Sixth Man', city: 'tel-aviv', area: 'Yad Eliyahu', lat: 32.0605, lng: 34.7935, atmosphere: 'supporters', tagline: 'Basketball bar by the arena.', description: 'Two minutes from the arena, with court-side photos on the walls and every EuroLeague game on. Hapoel and Maccabi fans take turns filling it.', screens: 6, bigScreen: '3.5m projector', capacity: 130, tables: 18, sports: ['basketball', 'american-football'], homeOf: ['hapoel-bc'], kitchen: 'Bar food', drinks: '6 taps', terrace: false, accessible: true, priceLevel: 1, hours: '17:00–02:00', est: 2014 },
  { id: 'brick-pint', name: 'Brick & Pint', city: 'tel-aviv', area: 'Neve Tzedek', lat: 32.0607, lng: 34.766, atmosphere: 'casual', tagline: 'Exposed brick, a long bar, a good view of every screen.', description: 'An old workshop turned pub. The bar runs the length of the room so every stool faces a screen.', screens: 4, capacity: 70, tables: 12, sports: ['football', 'tennis'], kitchen: 'Pizza oven', drinks: '8 taps', terrace: false, accessible: false, priceLevel: 2, hours: '17:00–01:00', est: 2017 },
  { id: 'final-whistle', name: 'Final Whistle', city: 'tel-aviv', area: 'Tel Aviv Port', lat: 32.0975, lng: 34.7738, atmosphere: 'family', tagline: 'Big screens by the sea. Kids welcome until nine.', description: 'A wide deck at the port with a giant screen facing the water and a covered room inside. Family-friendly early games, livelier late.', screens: 5, bigScreen: '5m outdoor LED', capacity: 220, tables: 40, sports: ['football', 'basketball', 'motorsport'], kitchen: 'Full kitchen', drinks: 'Draught & soft drinks', terrace: true, accessible: true, priceLevel: 2, hours: '11:00–01:00', est: 2019 },
  { id: 'red-end', name: 'The Red End', city: 'tel-aviv', area: 'Jaffa', lat: 32.0538, lng: 34.7578, atmosphere: 'supporters', tagline: 'Hapoel’s living room in Jaffa.', description: 'Red walls, old match posters and a supporters’ group that books the back room for every derby. Expect singing.', screens: 3, capacity: 90, tables: 12, sports: ['football', 'basketball'], homeOf: ['hapoel-tel-aviv'], kitchen: 'Grill', drinks: '6 taps', terrace: true, accessible: false, priceLevel: 1, hours: '16:00–02:00', est: 2008 },
  { id: 'golden-goal', name: 'Golden Goal Lounge', city: 'tel-aviv', area: 'Sarona', lat: 32.0718, lng: 34.7868, atmosphere: 'lounge', tagline: 'Champions League nights, marble bar, quiet booths.', description: 'Marble counters, green leather and a tidy screen in every sightline. Built for big European nights and a calmer crowd.', screens: 6, capacity: 75, tables: 18, sports: ['football', 'tennis'], kitchen: 'Bistro', drinks: 'Wine & cocktails', terrace: true, accessible: true, priceLevel: 3, hours: '17:00–01:00', est: 2022 },
  { id: 'extra-time', name: 'Extra Time', city: 'tel-aviv', area: 'Allenby', lat: 32.0683, lng: 34.7712, atmosphere: 'lively', tagline: 'Late kick-offs and NBA breakfasts.', description: 'Open late for American games and early for NBA mornings, with eggs from 05:00. Every screen can take its own game.', screens: 7, capacity: 85, tables: 14, sports: ['basketball', 'american-football', 'football', 'motorsport'], kitchen: 'All-day breakfast', drinks: '8 taps · coffee', terrace: false, accessible: true, priceLevel: 1, hours: '05:00–03:00', est: 2015 },
  { id: 'stoppage-time', name: 'Stoppage Time', city: 'tel-aviv', area: 'Levinsky', lat: 32.0592, lng: 34.7745, atmosphere: 'casual', tagline: 'A neighbourhood pub with a big heart and three screens.', description: 'Wooden tables, a friendly crowd and three screens. The kind of place where regulars save you a seat.', screens: 3, capacity: 60, tables: 10, sports: ['football', 'tennis'], kitchen: 'Market sandwiches', drinks: '6 taps', terrace: true, accessible: true, priceLevel: 1, hours: '16:00–01:00', est: 2011 },
  { id: 'the-tunnel', name: 'The Tunnel', city: 'tel-aviv', area: 'Ibn Gabirol', lat: 32.0815, lng: 34.7815, atmosphere: 'lively', tagline: 'Walk out to the roar.', description: 'A long, dark corridor bar that opens into a screen room with stadium seating. Built for derbies.', screens: 5, bigScreen: '4m projector', capacity: 150, tables: 20, sports: ['football', 'basketball'], kitchen: 'Bar food', drinks: '12 taps', terrace: false, accessible: true, priceLevel: 2, hours: '17:00–03:00', est: 2020 },
  { id: 'offside-garden', name: 'Offside Garden', city: 'tel-aviv', area: 'Gordon Beach', lat: 32.0843, lng: 34.7684, atmosphere: 'family', tagline: 'Beach chairs, a big screen, sunset kick-offs.', description: 'A garden bar steps from the beach with an outdoor screen and long shared tables.', screens: 2, bigScreen: 'Outdoor 4m screen', capacity: 160, tables: 30, sports: ['football', 'tennis', 'motorsport'], kitchen: 'Grill', drinks: 'Draught & cocktails', terrace: true, accessible: true, priceLevel: 2, hours: '12:00–00:00', est: 2018 },
  { id: 'shuk-sports', name: 'Shuk Sports Bar', city: 'jerusalem', area: 'Mahane Yehuda', lat: 31.7852, lng: 35.2127, atmosphere: 'lively', tagline: 'The market’s loudest screen.', description: 'Market stalls by day, a packed sports bar by night.', screens: 4, capacity: 90, tables: 14, sports: ['football', 'basketball'], kitchen: 'Market grill', drinks: '6 taps', terrace: true, accessible: false, priceLevel: 1, hours: '18:00–03:00' },
  { id: 'yellow-gate', name: 'The Yellow Gate', city: 'jerusalem', area: 'Nachalat Shiva', lat: 31.7812, lng: 35.2205, atmosphere: 'supporters', tagline: 'Beitar fans, every game.', description: 'A supporters’ bar with yellow-and-black everywhere.', screens: 3, capacity: 80, tables: 10, sports: ['football'], homeOf: ['beitar-jerusalem'], kitchen: 'Bar food', drinks: '4 taps', terrace: false, accessible: false, priceLevel: 1, hours: '17:00–02:00' },
  { id: 'colony-lounge', name: 'Colony Lounge', city: 'jerusalem', area: 'German Colony', lat: 31.7652, lng: 35.2198, atmosphere: 'lounge', tagline: 'Stone walls, soft lighting, sharp screens.', description: 'A calm lounge in an old stone house.', screens: 4, capacity: 60, tables: 14, sports: ['football', 'tennis', 'basketball'], kitchen: 'Bistro', drinks: 'Wine & cocktails', terrace: true, accessible: true, priceLevel: 3, hours: '18:00–01:00' },
  { id: 'the-terrace-jlm', name: 'Terrace 22', city: 'jerusalem', area: 'City Centre', lat: 31.7795, lng: 35.2165, atmosphere: 'casual', tagline: 'Rooftop screens over the city.', description: 'A rooftop bar with heaters and two screens.', screens: 2, capacity: 70, tables: 12, sports: ['football', 'basketball'], kitchen: 'Small plates', drinks: '6 taps', terrace: true, accessible: true, priceLevel: 2, hours: '17:00–01:00' },
  { id: 'green-harbour', name: 'Green Harbour', city: 'haifa', area: 'German Colony', lat: 32.8187, lng: 34.9902, atmosphere: 'supporters', tagline: 'Green from floor to ceiling.', description: 'Maccabi Haifa’s favourite pub, two minutes from the colony’s gardens.', screens: 4, capacity: 100, tables: 14, sports: ['football', 'basketball'], homeOf: ['maccabi-haifa'], kitchen: 'Grill', drinks: '8 taps', terrace: true, accessible: true, priceLevel: 1, hours: '16:00–02:00' },
  { id: 'carmel-cellar', name: 'Carmel Cellar', city: 'haifa', area: 'Carmel Centre', lat: 32.8032, lng: 34.9872, atmosphere: 'lounge', tagline: 'A cellar bar with a mountain view terrace.', description: 'Wine cellar downstairs, screens upstairs.', screens: 3, capacity: 60, tables: 12, sports: ['football', 'tennis'], kitchen: 'Bistro', drinks: 'Wine bar', terrace: true, accessible: false, priceLevel: 3, hours: '18:00–01:00' },
  { id: 'hadar-hoops', name: 'Hadar Hoops', city: 'haifa', area: 'Hadar', lat: 32.8102, lng: 34.9993, atmosphere: 'lively', tagline: 'Basketball and burgers.', description: 'A busy, friendly bar with NBA on every screen.', screens: 5, capacity: 80, tables: 12, sports: ['basketball', 'football', 'american-football'], kitchen: 'Burgers', drinks: '6 taps', terrace: false, accessible: true, priceLevel: 1, hours: '17:00–03:00' },
  { id: 'dugout-shoreditch', name: 'The Dugout', city: 'london', area: 'Shoreditch', lat: 51.5266, lng: -0.0782, atmosphere: 'lively', tagline: 'Every Premier League game, wall to wall.', description: 'A warehouse pub with twelve screens.', screens: 12, bigScreen: 'Cinema screen', capacity: 260, tables: 30, sports: ['football', 'american-football', 'motorsport'], kitchen: 'Full kitchen', drinks: '20 taps', terrace: false, accessible: true, priceLevel: 2, hours: '11:00–00:00' },
  { id: 'soho-sporting', name: 'Soho Sporting Club', city: 'london', area: 'Soho', lat: 51.5137, lng: -0.1342, atmosphere: 'lounge', tagline: 'A members-style room, open to all on match days.', description: 'Leather, brass and a quiet room for big European nights.', screens: 6, capacity: 90, tables: 20, sports: ['football', 'tennis'], kitchen: 'Bistro', drinks: 'Cocktails', terrace: false, accessible: true, priceLevel: 3, hours: '12:00–01:00' },
  { id: 'camden-israeli', name: 'Little Tel Aviv', city: 'london', area: 'Camden', lat: 51.5392, lng: -0.1427, atmosphere: 'supporters', tagline: 'Israeli football and basketball, far from home.', description: 'Where travelling Israeli fans meet in London.', screens: 4, capacity: 70, tables: 12, sports: ['football', 'basketball'], homeOf: ['maccabi-tel-aviv', 'hapoel-tel-aviv'], kitchen: 'Israeli street food', drinks: 'Goldstar on tap', terrace: true, accessible: false, priceLevel: 1, hours: '16:00–00:00' },
  { id: 'islington-arms', name: 'The Islington Arms', city: 'london', area: 'Islington', lat: 51.5364, lng: -0.1032, atmosphere: 'casual', tagline: 'A proper local with a proper screen.', description: 'A classic corner pub near the Emirates.', screens: 3, capacity: 80, tables: 14, sports: ['football'], homeOf: ['arsenal'], kitchen: 'Pub classics', drinks: 'Real ale', terrace: true, accessible: true, priceLevel: 2, hours: '12:00–23:00' },
  { id: 'born-futbol', name: 'Born Fútbol', city: 'barcelona', area: 'El Born', lat: 41.3851, lng: 2.1822, atmosphere: 'lively', tagline: 'Clásico nights in the old town.', description: 'Narrow, loud, and blaugrana on derby nights.', screens: 5, capacity: 90, tables: 12, sports: ['football', 'basketball'], homeOf: ['barcelona'], kitchen: 'Tapas', drinks: 'Vermut & cañas', terrace: true, accessible: false, priceLevel: 1, hours: '13:00–02:00' },
  { id: 'gracia-garden', name: 'Gràcia Garden', city: 'barcelona', area: 'Gràcia', lat: 41.4032, lng: 2.1562, atmosphere: 'casual', tagline: 'A leafy patio with a big screen.', description: 'Neighbourhood bar with a patio screen.', screens: 3, capacity: 70, tables: 14, sports: ['football', 'tennis', 'motorsport'], kitchen: 'Tapas', drinks: 'Craft beer', terrace: true, accessible: true, priceLevel: 2, hours: '12:00–01:00' },
  { id: 'barceloneta-beach', name: 'Playa Pub', city: 'barcelona', area: 'Barceloneta', lat: 41.3802, lng: 2.1892, atmosphere: 'family', tagline: 'Beach-side screens, all-day kitchen.', description: 'A beach pub for tourists and locals alike.', screens: 6, capacity: 150, tables: 26, sports: ['football', 'basketball', 'motorsport'], kitchen: 'Full kitchen', drinks: 'Draught & cocktails', terrace: true, accessible: true, priceLevel: 2, hours: '10:00–02:00' },
  { id: 'ev-overtime', name: 'Overtime', city: 'new-york', area: 'East Village', lat: 40.7266, lng: -73.9817, atmosphere: 'lively', tagline: 'Twenty screens and wings till 4am.', description: 'Every league, every screen.', screens: 20, capacity: 200, tables: 28, sports: ['american-football', 'basketball', 'football'], kitchen: 'Wings & burgers', drinks: '24 taps', terrace: false, accessible: true, priceLevel: 2, hours: '11:00–04:00' },
  { id: 'hk-knicks', name: 'Garden Corner', city: 'new-york', area: 'Midtown', lat: 40.7505, lng: -73.9934, atmosphere: 'supporters', tagline: 'Blocks from the Garden.', description: 'Knicks fans, orange and blue everywhere.', screens: 8, capacity: 120, tables: 18, sports: ['basketball', 'american-football'], homeOf: ['knicks'], kitchen: 'Bar food', drinks: '12 taps', terrace: false, accessible: true, priceLevel: 2, hours: '12:00–02:00' },
  { id: 'wburg-football', name: 'Williamsburg Football Club', city: 'new-york', area: 'Williamsburg', lat: 40.7142, lng: -73.9612, atmosphere: 'casual', tagline: 'Soccer at breakfast.', description: 'Opens early for European football.', screens: 6, capacity: 100, tables: 16, sports: ['football', 'tennis'], kitchen: 'Brunch', drinks: 'Craft beer & coffee', terrace: true, accessible: true, priceLevel: 2, hours: '07:00–00:00' },
  { id: 'les-lounge', name: 'Ludlow Lounge', city: 'new-york', area: 'Lower East Side', lat: 40.7182, lng: -73.9892, atmosphere: 'lounge', tagline: 'Velvet, vinyl and the game.', description: 'A low-lit lounge with screens behind the bar.', screens: 4, capacity: 70, tables: 14, sports: ['basketball', 'football', 'tennis'], kitchen: 'Small plates', drinks: 'Cocktails', terrace: false, accessible: false, priceLevel: 3, hours: '17:00–03:00' },
]

/**
 * The demo at /demo shows how it would look once the bars we list have joined: the real
 * bars with their real details, and only the tables, offers and crowds are examples.
 */
const demoVenues = (): Venue[] => REAL_VENUES.map((v) => ({ ...v, tables: v.showsSport ? 18 : 12, sports: v.showsSport ? ALL_SPORTS : v.sports }))

const localVenues = (): Venue[] => RAW.map((v, i) => {
  const r = rng(v.id + ':meta')
  return {
    ...v,
    look: v.look ?? i % 6,
    rating: v.rating ?? Math.round((4 + r() * 0.9) * 10) / 10,
    reviews: v.reviews ?? Math.round(40 + r() * 900),
    est: v.est ?? 2005 + Math.floor(r() * 18),
  }
})

export const VENUES: Venue[] = inDemo ? demoVenues() : localVenues()

export const ATMOSPHERES: { id: Atmosphere; label: string; blurb: string }[] = [
  { id: 'lively', label: 'Lively', blurb: 'Loud, packed, sound on' },
  { id: 'supporters', label: 'Supporters’ bar', blurb: 'Home of a fan group' },
  { id: 'casual', label: 'Casual', blurb: 'Relaxed local pub' },
  { id: 'lounge', label: 'Lounge', blurb: 'Booths, cocktails, calmer' },
  { id: 'family', label: 'Family', blurb: 'Kids welcome, big outdoor screen' },
]

/** Generates which venue shows which game, with stable simulated crowds. */
export function generateBroadcasts(
  matches: Match[],
  popularity: (m: Match) => number,
  cityWeight: (m: Match, city: CityId) => number,
  hostOf: (team: string) => string,
): Broadcast[] {
  const out: Broadcast[] = []
  const byCity = new Map<CityId, Venue[]>()
  for (const v of VENUES) byCity.set(v.city, [...(byCity.get(v.city) ?? []), v])

  for (const m of matches) {
    const pop = popularity(m)
    for (const [city, venues] of byCity) {
      const weight = cityWeight(m, city)
      if (weight <= 0) continue
      const roll = rng(`${m.id}:${city}:bc`)
      const picked: Venue[] = []
      for (const v of venues) {
        const sportFit = v.sports.includes(m.sport) ? 1 : 0.12
        const homeFit = v.homeOf?.some((t) => t === m.home || t === m.away) ? 3 : 1
        // In the demo the sports bars all have the night's big games.
        const p = inDemo && v.showsSport && pop > 1.4 ? 1 : Math.min(0.95, (0.12 + 0.42 * weight * pop) * sportFit * homeFit)
        if (roll() < p) picked.push(v)
      }
      // The pilot city always has at least two bars per game.
      if (city === 'tel-aviv' && picked.length < 2) {
        picked.push(
          ...venues
            .filter((v) => !picked.includes(v) && v.sports.includes(m.sport))
            .sort((a, b) => (b.screens ?? 0) - (a.screens ?? 0))
            .slice(0, 2 - picked.length),
        )
      }
      for (const v of picked) {
        const r = rng(`${m.id}:${v.id}`)
        const home = v.homeOf?.find((t) => t === m.home || t === m.away)
        const fill = Math.min(1.05, 0.25 + pop * 0.45 * (0.6 + r() * 0.8) + (home ? 0.35 : 0))
        const fans = Math.round((v.capacity ?? 60 + Math.floor(rng(v.id)() * 70)) * fill * 0.6)
        const taken = Math.round(v.tables * Math.min(1, fill * (0.55 + r() * 0.4)))
        let watchParty: Broadcast['watchParty']
        if (home) watchParty = { name: 'Official watch party', host: hostOf(home), team: home }
        else if (pop > 1.25 && r() < 0.14) watchParty = { name: 'Big-game watch party', host: v.name }
        out.push({
          matchId: m.id,
          venueId: v.id,
          screens: Math.max(1, Math.min(v.screens ?? 4, Math.round((v.screens ?? 4) * (0.3 + pop * 0.4)))),
          mainScreen: false,
          sound: false,
          status: r() < 0.82 || home ? 'verified' : 'reported',
          verifiedMinAgo: Math.round(5 + r() * 600),
          fans,
          tablesLeft: Math.max(0, v.tables - taken),
          watchParty,
        })
      }
    }
  }

  // One soundtrack per room: the biggest overlapping game gets the main screen and the sound.
  const matchById = new Map(matches.map((m) => [m.id, m]))
  const byVenue = new Map<string, Broadcast[]>()
  for (const b of out) byVenue.set(b.venueId, [...(byVenue.get(b.venueId) ?? []), b])
  for (const list of byVenue.values())
    for (const b of list) {
      const m = matchById.get(b.matchId)!
      const start = m.start.getTime()
      const end = start + m.durationMin * 60_000
      const overlapping = list.filter((o) => {
        if (o === b) return false
        const om = matchById.get(o.matchId)!
        const os = om.start.getTime()
        return os < end && os + om.durationMin * 60_000 > start
      })
      const weight = (x: Broadcast) => popularity(matchById.get(x.matchId)!) + (x.watchParty ? 1 : 0) + x.fans / 1000
      const main = overlapping.every((o) => weight(b) >= weight(o))
      b.mainScreen = main
      b.sound = main
    }
  return out
}
