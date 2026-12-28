import type { Venue } from '../../src/types'

/*
 * Real bars in Tel Aviv. Locations and phone numbers come from OpenStreetMap
 * (© OpenStreetMap contributors, ODbL) and the bars' public listings.
 *
 * `showsSport` means public sources say the bar shows games. It never says
 * anything about one specific game: that has to come from the bar, a fan, or
 * a phone call. Facts we don't have are left out, and the app hides them.
 */
type Row = Pick<Venue, 'id' | 'name' | 'area' | 'lat' | 'lng' | 'address' | 'tagline'> & Partial<Venue>

const ROWS: Row[] = [
  { id: 'mikes-place', name: 'Mike’s Place', area: 'Beachfront', address: 'Herbert Samuel 90', lat: 32.0772, lng: 34.76658, phone: '+972 3-510-6392', showsSport: true, tagline: 'Sports bar on the beach promenade.' },
  { id: 'silvia-bumper', name: 'Silvia Bumper', area: 'Ibn Gabirol', address: 'Ibn Gabirol 38', lat: 32.0761, lng: 34.78133, phone: '054-894-1171', showsSport: true, screens: 4, bigScreen: 'pair of projectors', link: 'https://silviabumper.co.il/broadcast-schedule', linkLabel: 'Their own game schedule', tagline: 'Posts its game schedule every day and takes requests.' },
  { id: 'molly-blooms', name: 'Molly Bloom’s', area: 'Hayarkon', address: 'Hayarkon 100', lat: 32.07911, lng: 34.76805, showsSport: true, tagline: 'Irish pub near the sea.' },
  { id: 'leo-blooms', name: 'Leo Bloom’s', area: 'Ramat HaHayal', address: 'Raoul Wallenberg 24', lat: 32.1112, lng: 34.839, phone: '03-648-2126', showsSport: true, tagline: 'Irish pub in Ramat HaHayal.' },
  { id: 'temple-bar', name: 'Temple Bar', area: 'Rothschild', address: 'Rothschild 11', lat: 32.06314, lng: 34.7704, showsSport: true, tagline: 'Pub at the bottom of the boulevard.' },
  { id: 'dizzy-frishdon', name: 'Dizzy Frishdon', area: 'Dizengoff', address: 'Dizengoff 121', lat: 32.08095, lng: 34.77361, phone: '+972 3-523-4111', showsSport: true, tagline: 'Late-night bar on Dizengoff.' },
  { id: 'goldenbeer', name: 'Goldenbeer', area: 'Dizengoff', address: 'Dizengoff 91', lat: 32.07869, lng: 34.77382, phone: '050-915-8165', showsSport: true, tagline: 'Beer bar by Dizengoff Square.' },
  { id: 'mate-florentin', name: 'Mate Florentin', area: 'Florentin', address: 'Vital 2', lat: 32.05688, lng: 34.76777, phone: '050-680-9087', showsSport: true, tagline: 'Neighbourhood bar on Vital Street.' },
  { id: 'mate-dizengoff', name: 'Mate Dizengoff', area: 'Old North', address: 'Dizengoff 226', lat: 32.08889, lng: 34.77561, showsSport: true, tagline: 'The Old North branch of Mate.' },
  { id: 'cheers-florentin', name: 'Cheers Florentin', area: 'Florentin', address: 'Vital 13', lat: 32.0559, lng: 34.76795, showsSport: true, tagline: 'Sports bar in the middle of Florentin.' },
  { id: 'perla', name: 'Perla', area: 'Florentin', address: 'Florentin 8', lat: 32.05615, lng: 34.76779, phone: '+972 3-682-3823', tagline: 'Corner bar on Florentin Street.' },
  { id: 'shuffle', name: 'Shuffle', area: 'Florentin', address: 'Florentin 19', lat: 32.05629, lng: 34.76913, phone: '+972 50-325-5355', tagline: 'Bar on Florentin Street.' },
  { id: 'berlin-florentin', name: 'Berlin in Florentin', area: 'Florentin', address: 'Vital 1', lat: 32.05708, lng: 34.76793, phone: '+972 50-928-0200', tagline: 'Street bar on Vital.' },
  { id: 'beerbazaar-levinsky', name: 'Beerbazaar', area: 'Levinsky', address: 'Zevulun 13', lat: 32.05971, lng: 34.77293, tagline: 'Israeli craft beer by the Levinsky market.' },
  { id: 'nona', name: 'Nona', area: 'Ibn Gabirol', address: 'Ibn Gabirol 44', lat: 32.07698, lng: 34.78159, phone: '+972 3-696-6365', tagline: 'Bar on Ibn Gabirol.' },
  { id: 'abraham', name: 'Abraham Hostel Bar', area: 'Rothschild', address: 'Levontin 21', lat: 32.06307, lng: 34.77615, phone: '+972 3-624-9200', tagline: 'Hostel bar with a travelling crowd.' },
  { id: 'chouffeland', name: 'Chouffeland', area: 'Old North', address: 'Yehuda HaMaccabi 63', lat: 32.09399, lng: 34.7914, phone: '+972 3-602-0607', tagline: 'Belgian beer bar in the north.' },
]

export const REAL_VENUES: Venue[] = ROWS.map((v, i) => ({ city: 'tel-aviv', tables: 0, sports: ['football', 'basketball'], look: i % 6, ...v }))
