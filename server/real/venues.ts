import type { Venue } from '../../src/types'

/*
 * Real bars in Israel, checked one by one on 2026-12-28. Locations and phone numbers come from OpenStreetMap
 * (© OpenStreetMap contributors, ODbL) and the bars' public listings.
 * Checked and left out: Giggsi in Be'er Sheva, which closed in 2025.
 *
 * `showsSport` means public sources say the bar shows games. It never says
 * anything about one specific game: that has to come from the bar, a fan, or
 * a phone call. Logos come from the bars' own sites and belong to them.
 * Facts we don't have are left out, and the app hides them.
 */
type Row = Pick<Venue, 'id' | 'name' | 'area' | 'lat' | 'lng' | 'address' | 'tagline'> & Partial<Venue>

const ROWS: Row[] = [
  { id: 'mikes-place', logo: { src: 'mikes-place.webp', dark: true }, name: 'Mike’s Place', area: 'Beachfront', address: 'Herbert Samuel 90', lat: 32.0772, lng: 34.76658, phone: '+972 3-510-6392', showsSport: true, tagline: 'Sports bar on the beach promenade.' },
  { id: 'silvia-bumper', logo: { src: 'silvia.webp' }, name: 'Silvia Bumper', area: 'Ibn Gabirol', address: 'Ibn Gabirol 38', lat: 32.0761, lng: 34.78133, phone: '054-894-1171', showsSport: true, screens: 4, bigScreen: 'pair of projectors', link: 'https://silviabumper.co.il/broadcast-schedule', linkLabel: 'Their own game schedule', tagline: 'Posts its game schedule every day and takes requests.' },
  { id: 'molly-blooms', logo: { src: 'molly-blooms.webp' }, name: 'Molly Bloom’s', area: 'Hayarkon', address: 'Hayarkon 100', lat: 32.07911, lng: 34.76805, showsSport: true, tagline: 'Irish pub near the sea.' },
  { id: 'leo-blooms', logo: { src: 'leo-blooms.webp' }, name: 'Leo Bloom’s', area: 'Ramat HaHayal', address: 'Raoul Wallenberg 24', lat: 32.1112, lng: 34.839, phone: '03-648-2126', showsSport: true, tagline: 'Irish pub in Ramat HaHayal.' },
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
  // Jerusalem
  { id: 'mikes-place-jerusalem', logo: { src: 'mikes-place.webp', dark: true }, city: 'jerusalem', name: 'Mike’s Place', area: 'City Centre', address: 'Jaffa 33', lat: 31.78112, lng: 35.22043, phone: '02-502-3439', showsSport: true, link: 'https://www.mikesplacebars.com/sports', linkLabel: 'Their own game schedule', tagline: 'Shows international games on many screens.' },
  { id: 'blaze-jerusalem', city: 'jerusalem', name: 'Blaze Rock & Sports Bar', area: 'City Centre', address: 'Hillel 23', lat: 31.78051, lng: 35.21798, phone: '054-816-5488', showsSport: true, tagline: 'Live music bar and sports bar in one.' },
  { id: 'dublin-jerusalem', city: 'jerusalem', name: 'Dublin Irish Pub', area: 'City Centre', address: 'Shamai 4', lat: 31.78096, lng: 35.21773, phone: '02-622-3612', showsSport: true, tagline: 'Irish pub that shows football.' },
  // Haifa
  { id: 'brown-haifa', logo: { src: 'brown.webp', dark: true }, city: 'haifa', name: 'Brown', area: 'Carmel', address: 'Moriah 131', lat: 32.78747, lng: 34.98592, phone: '04-811-2391', showsSport: true, link: 'https://brown.rol.co.il/', linkLabel: 'Their website', tagline: 'Carmel bar with live sport, open late.' },
  { id: 'temple-bar-haifa', city: 'haifa', name: 'Temple Bar Haifa', area: 'Check Post', address: 'HaHistadrut 55, Cinemall', lat: 32.79351, lng: 35.03734, phone: '04-840-4460', showsSport: true, tagline: 'Pub inside the Cinemall.' },
  // Herzliya
  { id: 'dublin-herzliya', city: 'herzliya', name: 'Dublin Herzliya', area: 'Herzliya Pituah', address: 'Arieh Shenkar 4', lat: 32.16057, lng: 34.80913, phone: '+972 9-954-4889', showsSport: true, tagline: 'Big Irish pub with live sport.' },
  { id: 'dolly-parton', city: 'herzliya', name: 'Dolly Parton', area: 'City Gate', address: 'Ben Gurion 22', lat: 32.16294, lng: 34.84202, phone: '09-766-0016', showsSport: true, tagline: 'Pub in the City Gate building.' },
  // Netanya, Modi'in, Rishon LeZion
  { id: 'shamrock-netanya', city: 'netanya', name: 'Shamrock', area: 'Poleg', address: 'Arye Regev 2', lat: 32.28034, lng: 34.86256, phone: '050-956-6688', showsSport: true, tagline: 'Irish pub in the Poleg industrial area.' },
  { id: 'osullivans-modiin', logo: { src: 'osullivans.webp' }, city: 'modiin', name: 'O’Sullivan’s', area: 'Yishpro Center', address: 'HaMelacha 121', lat: 31.8896, lng: 34.9647, phone: '072-372-6426', showsSport: true, link: 'https://modiinapp.com/en/page/431/o-sullivan-s-the-irish-pub', linkLabel: 'About the pub', tagline: 'Big football games on a big screen.' },
  { id: 'coach-rishon', city: 'rishon', name: 'Coach', area: 'New Industrial Area', address: 'Naftali Platin 3', lat: 31.98856, lng: 34.77226, phone: '072-331-6322', showsSport: true, tagline: 'Sport and gaming bar with projectors.' },
  // Eilat
  { id: 'paddys-eilat', logo: { src: 'paddys.webp' }, city: 'eilat', name: 'Paddy’s', area: 'Tourist Center', address: 'Yotam 1', lat: 29.55122, lng: 34.95261, phone: '08-637-0921', showsSport: true, link: 'https://paddys.co.il/en-2/', linkLabel: 'Their upcoming games', tagline: 'Big games on a giant screen.' },
  { id: 'bears-eilat', city: 'eilat', name: 'The Bears', area: 'Tourist Center', address: 'Yotam 1', lat: 29.55135, lng: 34.95215, phone: '050-942-1421', showsSport: true, tagline: 'Pub with live sport on a big screen.' },
  { id: 'mikes-place-eilat', logo: { src: 'mikes-place.webp', dark: true }, city: 'eilat', name: 'Mike’s Place', area: 'North Beach', address: 'Antibes', lat: 29.5521, lng: 34.96134, phone: '+972 8-864-9550', showsSport: true, tagline: 'The Eilat branch of Mike’s Place.' },
]

export const REAL_VENUES: Venue[] = ROWS.map((v, i) => ({ city: 'tel-aviv', tables: 0, sports: ['football', 'basketball'], look: i % 6, ...v }))
