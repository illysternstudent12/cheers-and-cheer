import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../../api/client'
import { IconSound, IconUsers } from '../../components/Icons'
import { Sides } from '../../components/Sides'
import { errText, toast } from '../../components/Social'
import { BROADCASTS, MATCHES, getMatch, popularity } from '../../data/demo'
import { dayKey } from '../../lib/filters'
import { LOCALE, t } from '../../lib/i18n'
import { statusOf } from '../../lib/match'
import { fmtTime, relativeDay, startOfDay, useMinute } from '../../lib/time'
import { refreshLive, useBroadcasts, useLive } from '../../state/live'
import type { Match, Venue } from '../../types'

const DAYS = 7

/** The whole job of a bar owner: tap the games you're showing. Fans see each one at once. */
export function Week({ venue }: { venue: Venue }) {
  const now = useMinute()
  const live = useLive()
  const list = useBroadcasts()
  // A link can open the week on the day of one game.
  const [params] = useSearchParams()
  const [day, setDay] = useState(() => {
    const m = getMatch(params.get('g') ?? '')
    const left = m ? Math.round((startOfDay(m.start).getTime() - startOfDay(now).getTime()) / 86_400_000) : 0
    return Math.max(0, Math.min(DAYS - 1, left))
  })
  const [page, setPage] = useState(0)
  const [size] = useState(() => Math.max(3, Math.min(7, Math.floor((window.innerHeight - 455) / 74))))
  // What was just tapped, shown before the server answers.
  const [tapped, setTapped] = useState<Record<string, 'on' | 'off'>>({})

  const on = useMemo(() => new Map(list.filter((b) => b.venueId === venue.id && b.listing === 'venue').map((b) => [b.matchId, b])), [list, venue.id])
  const wanted = useMemo(() => new Map(live.requests.filter((r) => r.venueId === venue.id).map((r) => [r.matchId, r.guests])), [live.requests, venue.id])
  const isOn = (id: string) => (tapped[id] ? tapped[id] === 'on' : on.has(id))

  const today = startOfDay(now).getTime()
  const days = useMemo(() => {
    const out: { date: Date; games: Match[] }[] = Array.from({ length: DAYS }, (_, i) => {
      const date = new Date(today)
      date.setDate(date.getDate() + i)
      return { date, games: [] }
    })
    const byKey = new Map(out.map((d) => [dayKey(d.date), d]))
    for (const m of MATCHES) {
      if (!venue.sports.includes(m.sport) || statusOf(m, now) === 'finished') continue
      // A game that started before midnight still belongs to tonight.
      const d = byKey.get(dayKey(m.start.getTime() < today ? new Date(today) : m.start))
      d?.games.push(m)
    }
    const rank = (m: Match) => (wanted.get(m.id) ?? 0) * 10 + popularity(m)
    for (const d of out) d.games.sort((a, b) => rank(b) - rank(a))
    return out
  }, [today, now, venue, wanted])

  const count = days.reduce((n, d) => n + d.games.filter((m) => isOn(m.id)).length, 0)
  const games = days[day].games
  const pages = Math.max(1, Math.ceil(games.length / size))
  const shown = games.slice(page * size, page * size + size)
  const tables = live.settings.find((s) => s.venueId === venue.id)?.tables ?? venue.tables

  const save = async (m: Match, next: 'on' | 'off', sound: boolean) => {
    setTapped((x) => ({ ...x, [m.id]: next }))
    // "Not showing" only has to be said when somebody else says you are.
    const claimed =
      BROADCASTS.some((b) => b.venueId === venue.id && b.matchId === m.id) || [...live.tips, ...live.called].some((x) => x.venueId === venue.id && x.matchId === m.id)
    try {
      if (next === 'on') await api('PUT', `/owner/broadcasts/${m.id}`, { screens: 1, sound, status: 'verified' })
      else if (claimed) await api('PUT', `/owner/broadcasts/${m.id}`, { screens: 1, sound: false, status: 'hidden' })
      else await api('DELETE', `/owner/broadcasts/${m.id}`)
      await refreshLive()
    } catch (e) {
      toast(errText(e), 'err')
    } finally {
      setTapped((x) => {
        const rest = { ...x }
        delete rest[m.id]
        return rest
      })
    }
  }
  /** Sound is on for a game unless another one at the same hour already has it. */
  const soundFree = (m: Match) =>
    ![...on.values()].some((b) => {
      const o = MATCHES.find((x) => x.id === b.matchId)
      return b.sound && o && o.id !== m.id && o.start.getTime() < m.start.getTime() + m.durationMin * 60_000 && m.start.getTime() < o.start.getTime() + o.durationMin * 60_000
    })

  return (
    <section className="week">
      <header className="week-head">
        <h2>{t`Tap the games you’re showing`}</h2>
        <p aria-live="polite">{count ? t`${count} on this week. Fans can see them now.` : t`Fans see each one straight away.`}</p>
      </header>
      <div className="week-days" role="tablist" aria-label={t`Day`}>
        {days.map((d, i) => {
          const n = d.games.filter((m) => isOn(m.id)).length
          return (
            <button key={i} role="tab" aria-selected={i === day} onClick={() => (setDay(i), setPage(0))} aria-label={`${relativeDay(d.date, now)}${n ? `, ${t`${n} on`}` : ''}`}>
              {i === 0 ? t`Today` : d.date.toLocaleDateString(LOCALE, { weekday: 'short' })}
              <b>{d.date.getDate()}</b>
              <i>{n || ''}</i>
            </button>
          )
        })}
      </div>
      {shown.length === 0 && <p className="week-none">{t`No games this day. Try another one.`}</p>}
      <ul className="week-games" key={`${day}:${page}`}>
        {shown.map((m) => {
          const active = isOn(m.id)
          const want = wanted.get(m.id)
          const sound = !!on.get(m.id)?.sound
          return (
            <li key={m.id} className={active ? 'on' : ''}>
              <button className="week-game" aria-pressed={active} onClick={() => save(m, active ? 'off' : 'on', soundFree(m))}>
                <Sides m={m} size={24} />
                <span className="week-when">
                  <b>{statusOf(m, now) === 'live' ? t`On now` : fmtTime(m.start)}</b>
                  {want && !active ? (
                    <em>
                      <IconUsers size={14} /> {t`${want} want it`}
                    </em>
                  ) : (
                    <em>{active ? t`Showing` : t`Tap to show`}</em>
                  )}
                </span>
              </button>
              {active && (
                <button className="week-sound" aria-pressed={sound} onClick={() => save(m, 'on', !sound)}>
                  <IconSound size={20} off={!sound} />
                  <span>{sound ? t`Sound on` : t`No sound`}</span>
                </button>
              )}
            </li>
          )
        })}
      </ul>
      <footer className="week-foot">
        {pages > 1 && (
          <button className="btn btn-ghost" onClick={() => setPage((page + 1) % pages)}>
            {page + 1 < pages ? t`More games` : t`Back to the first`}
          </button>
        )}
        {count > 0 && !tables && (
          <Link to="/owner?tab=settings" className="btn btn-ghost">
            {t`Let fans book tables`}
          </Link>
        )}
      </footer>
    </section>
  )
}
