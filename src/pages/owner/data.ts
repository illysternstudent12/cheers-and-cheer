/** What /owner/analytics answers. */
export interface AnalyticsData {
  totals: {
    bookings: number
    covers: number
    cancelled: number
    attended: number
    attendanceRate: number | null
    guests: number
    repeatGuests: number
    repeatRate: number | null
  }
  week: { fans: number; before: number; tables: number; coupons: number; ratings: { n: number; great: number } }
  seededCount: number
  /** `covers` are guests booked, `came` the ones scanned in */
  days: { day: string; bookings: number; covers: number; attended: number; came: number }[]
  topGames: { title: string; covers: number; bookings: number }[]
}
