import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { api, type Booking } from '../../api/client'
import { IconChevron, IconGift, IconTicket, IconUsers } from '../../components/Icons'
import { Sides } from '../../components/Sides'
import { errText, toast } from '../../components/Social'
import { getMatch } from '../../data/demo'
import { dayKey } from '../../lib/filters'
import { LOCALE, t } from '../../lib/i18n'
import { matchTitle, statusOf } from '../../lib/match'
import { fmtTime, relativeDay, useMinute } from '../../lib/time'
import { refreshLive, useBroadcasts, useLive } from '../../state/live'
import type { Match, Venue } from '../../types'
import type { AnalyticsData } from './data'

const DAY = 86_400_000

/** What an owner needs on opening the app: tonight, what to do next, and what the app brought. */
export function Overview({ venue }: { venue: Venue }) {
  const now = useMinute()
  const live = useLive()
  const list = useBroadcasts()
  const [a, setA] = useState<AnalyticsData | null>(null)
  const [bookings, setBookings] = useState<Booking[] | null>(null)
  const [busy, setBusy] = useState('')
  const load = useCallback(() => {
    api<AnalyticsData>('GET', '/owner/analytics').then(setA, (e) => toast(errText(e), 'err'))
    api<{ bookings: Booking[] }>('GET', '/owner/bookings').then((r) => setBookings(r.bookings), (e) => toast(errText(e), 'err'))
  }, [])
  // The live feed changes when anyone books, asks or arrives.
  useEffect(load, [load, live.at])
  if (!a || !bookings) return <div className="page-loading" />

  const onScreens = new Set(list.filter((b) => b.venueId === venue.id && b.listing === 'venue').map((b) => b.matchId))
  const active = bookings.filter((b) => b.status !== 'cancelled')
  const guestsOf = (id: string, status?: Booking['status']) => active.filter((b) => b.matchId === id && (!status || b.status === status)).reduce((n, b) => n + b.partySize, 0)
  const games = [...onScreens]
    .map((id) => getMatch(id))
    .filter((m): m is Match => !!m && statusOf(m, now) !== 'finished' && m.start.getTime() - now < 7 * DAY)
    .sort((x, y) => x.start.getTime() - y.start.getTime())
  // Tonight runs until early morning, like the bar does.
  const tonight = games.filter((m) => m.start.getTime() - now < 14 * 3_600_000 && dayKey(new Date(m.start.getTime() - 5 * 3_600_000)) === dayKey(new Date(now - 5 * 3_600_000)))
  const main = [...tonight].sort((x, y) => guestsOf(y.id) - guestsOf(x.id))[0] ?? games[0]
  const later = games.filter((m) => m !== main && statusOf(m, now) === 'upcoming').slice(0, 4)
  const asked = live.requests
    .filter((r) => r.venueId === venue.id && !onScreens.has(r.matchId))
    .map((r) => ({ m: getMatch(r.matchId), guests: r.guests }))
    .filter((r): r is { m: Match; guests: number } => !!r.m && statusOf(r.m, now) === 'upcoming')
    .sort((x, y) => y.guests - x.guests)
  const offered = new Set(live.offers.filter((o) => o.venueId === venue.id).map((o) => o.matchId))
  const quiet = games.filter((m) => statusOf(m, now) === 'upcoming' && !tonight.includes(m) && !offered.has(m.id)).sort((x, y) => guestsOf(x.id) - guestsOf(y.id))[0]
  const deal = live.deals.find((d) => d.venueId === venue.id)
  const guests = main ? guestsOf(main.id) : 0
  const inside = main ? guestsOf(main.id, 'checked_in') : 0

  const putOn = async (m: Match) => {
    setBusy(m.id)
    try {
      await api('PUT', `/owner/broadcasts/${m.id}`, { screens: 1, sound: false, status: 'verified' })
      await refreshLive()
      toast(t`It’s on. The fans who asked can see it now.`)
    } catch (e) {
      toast(errText(e), 'err')
    } finally {
      setBusy('')
    }
  }

  return (
    <section className="dash">
      {main ? (
        <article className="dash-card dash-main">
          <header>
            <h2>{tonight.includes(main) ? (statusOf(main, now) === 'live' ? t`On now` : main.start.getHours() >= 17 || main.start.getHours() < 5 ? t`Tonight, ${fmtTime(main.start)}` : `${relativeDay(main.start, now)}, ${fmtTime(main.start)}`) : `${relativeDay(main.start, now)}, ${fmtTime(main.start)}`}</h2>
            {tonight.length > 1 && <Link to="/owner?tab=games">{t`${tonight.length} games today`}</Link>}
          </header>
          <Sides m={main} size={34} />
          <div className="dash-seats">
            <p>
              <b>{guests}</b> {t`guests booked`}
            </p>
            <p>
              <b>{inside}</b> {t`already here`}
            </p>
            <span className="dash-meter" aria-hidden="true">
              <i style={{ inlineSize: `${guests ? (inside / guests) * 100 : 0}%` }} />
            </span>
          </div>
          <div className="dash-two">
            <Link className="btn btn-beer" to="/owner?tab=door">
              <IconTicket size={20} /> {t`Scan guests`}
            </Link>
            <Link className="btn btn-ghost" to="/owner?tab=bookings">
              {t`See bookings`}
            </Link>
          </div>
        </article>
      ) : (
        <article className="dash-card dash-main">
          <h2>{t`Nothing on your screens yet`}</h2>
          <p>{t`Choose the games you’re showing. Fans see each one straight away.`}</p>
          <Link className="btn btn-beer btn-block" to="/owner?tab=games">
            {t`Choose games`}
          </Link>
        </article>
      )}

      <Link className="dash-card dash-week" to="/owner?tab=analytics">
        <p>{t`This week the app brought you`}</p>
        <h2>
          <b>{a.week.fans}</b> {t`fans`}
        </h2>
        <Spark days={a.days} />
        <small>
          {a.week.before > 0 && (a.week.fans >= a.week.before ? t`${a.week.fans - a.week.before} more than last week` : t`${a.week.before - a.week.fans} fewer than last week`)}
          <IconChevron size={18} />
        </small>
      </Link>

      <article className="dash-card dash-todo">
        <h2>{t`Worth doing now`}</h2>
        <ul>
          {asked.slice(0, 2).map(({ m, guests: n }) => (
            <Todo key={m.id} icon={<IconUsers size={22} />} title={t`${n} fans want ${matchTitle(m)}`} sub={`${relativeDay(m.start, now)}, ${fmtTime(m.start)}`}>
              <button className="btn btn-beer" disabled={busy === m.id} onClick={() => void putOn(m)}>{t`Put it on`}</button>
            </Todo>
          ))}
          {!deal?.welcome && (
            <Todo icon={<IconGift size={22} />} title={t`Give app guests a welcome`} sub={t`Fans see it before they choose a bar`}>
              <Link className="btn btn-beer" to="/owner?tab=offers">{t`Choose`}</Link>
            </Todo>
          )}
          {quiet && (
            <Todo
              icon={<IconGift size={22} />}
              title={t`${relativeDay(quiet.start, now)} looks quiet`}
              sub={guestsOf(quiet.id) ? t`${guestsOf(quiet.id)} booked for ${matchTitle(quiet)}` : t`Nobody booked for ${matchTitle(quiet)} yet`}
            >
              <Link className="btn btn-ghost" to={`/owner?tab=offers&night=${quiet.id}`}>{t`Make an offer`}</Link>
            </Todo>
          )}
          {!asked.length && !quiet && deal?.welcome && <li className="dash-none">{t`All done. Enjoy the game.`}</li>}
        </ul>
      </article>

      <article className="dash-card dash-next">
        <header>
          <h2>{t`Next on your screens`}</h2>
          <Link to="/owner?tab=games">{t`All games`}</Link>
        </header>
        {later.length ? (
          <ul>
            {later.map((m) => (
              <li key={m.id}>
                <Sides m={m} size={22} />
                <span>
                  {relativeDay(m.start, now)}, {fmtTime(m.start)}
                  <b>{t`${guestsOf(m.id)} booked`}</b>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="dash-none">{t`Nothing else yet. Add this week’s games in a minute.`}</p>
        )}
      </article>
    </section>
  )
}

function Todo({ icon, title, sub, children }: { icon: ReactNode; title: string; sub: string; children: ReactNode }) {
  return (
    <li>
      {icon}
      <span>
        <b>{title}</b>
        <small>{sub}</small>
      </span>
      {children}
    </li>
  )
}

/** Guests who came, day by day over two weeks. The last seven days are solid. */
function Spark({ days }: { days: AnalyticsData['days'] }) {
  const past = days.slice(0, 14)
  const max = Math.max(1, ...past.map((d) => d.came))
  return (
    <span className="spark" role="img" aria-label={t`Guests who came on each of the last 14 days`}>
      {past.map((d, i) => (
        <i key={d.day} className={i >= 7 ? 'on' : ''} title={`${new Date(d.day + 'T12:00').toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' })}: ${d.came}`} style={{ blockSize: `${Math.max(4, (d.came / max) * 100)}%` }} />
      ))}
    </span>
  )
}
