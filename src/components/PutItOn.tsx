import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { REAL, VENUES, getCity, getMatch } from '../data/demo'
import { distanceKm } from '../lib/geo'
import { matchTitle, statusOf } from '../lib/match'
import { useOrigin } from '../lib/origin'
import { useMinute } from '../lib/time'
import { fmtKm } from '../lib/venues'
import { refreshLive, useBroadcasts, useLive } from '../state/live'
import { usePrefs } from '../state/prefs'
import type { Match } from '../types'
import { errText, toast, useAuthed } from './Social'

/** Your bar isn't showing it? Tell them how many of you would come. */
export function PutItOn({ match: m }: { match: Match }) {
  const now = useMinute()
  const { city } = usePrefs()
  const origin = useOrigin()
  const list = useBroadcasts()
  const live = useLive()
  const authed = useAuthed()
  const [guests, setGuests] = useState(3)
  const [all, setAll] = useState(false)
  const [busy, setBusy] = useState('')
  if (statusOf(m, now) !== 'upcoming') return null

  const showing = new Set(list.filter((b) => b.matchId === m.id).map((b) => b.venueId))
  const asked = new Map(live.requests.filter((r) => r.matchId === m.id).map((r) => [r.venueId, r]))
  const mine = new Set(live.mine?.requests.filter((r) => r.matchId === m.id).map((r) => r.venueId))
  const bars = VENUES.filter((v) => v.city === city && !showing.has(v.id))
    .map((v) => ({ v, km: distanceKm(origin, v), r: asked.get(v.id) }))
    .sort((a, b) => (b.r?.guests ?? 0) - (a.r?.guests ?? 0) || Number(!!b.v.showsSport) - Number(!!a.v.showsSport) || a.km - b.km)
  if (!bars.length) return null

  const toggle = (venueId: string, name: string) =>
    authed(async () => {
      setBusy(venueId)
      try {
        if (mine.has(venueId)) await api('DELETE', `/requests/${venueId}/${m.id}`)
        else {
          await api('POST', '/requests', { venueId, matchId: m.id, guests })
          toast(`${name} will see there’s ${guests} more of you`)
        }
        await refreshLive()
      } catch (e) {
        toast(errText(e), 'err')
      } finally {
        setBusy('')
      }
    }, 'Tell us your name to ask a bar')

  return (
    <section className="puton" id="put-it-on">
      <div className="wrap">
        <h2>Your bar isn’t showing it? Make them put it on.</h2>
        <p>
          {REAL ? `Add your group for ${matchTitle(m)}. The bar sees the total as soon as its owner joins, and you can call them right now.` : `The owner sees how many people would walk in for ${matchTitle(m)}, and can say yes with one tap.`}
        </p>
        <div className="puton-size">
          <span id="puton-l">We’d be</span>
          <button onClick={() => setGuests(Math.max(1, guests - 1))} aria-label="Fewer people">
            −
          </button>
          <output aria-labelledby="puton-l">{guests}</output>
          <button onClick={() => setGuests(Math.min(12, guests + 1))} aria-label="More people">
            +
          </button>
        </div>
        <ul>
          {(all ? bars : bars.slice(0, 4)).map(({ v, km, r }) => (
            <li key={v.id}>
              <span>
                <b>{v.name}</b>
                <small>
                  {v.area}, {fmtKm(km)}
                  {v.showsSport && ', shows sport'}
                </small>
              </span>
              <span className="puton-n">
                {r ? (
                  <>
                    <b>{r.guests}</b> would come
                  </>
                ) : (
                  'Be the first'
                )}
              </span>
              {v.phone && (
                <a className="btn btn-sm btn-ghost" href={`tel:${v.phone.replace(/[^+\d]/g, '')}`} aria-label={`Call ${v.name}`}>
                  Call
                </a>
              )}
              <button className={`btn btn-sm ${mine.has(v.id) ? 'btn-ghost' : 'btn-dark'}`} disabled={busy === v.id} onClick={() => toggle(v.id, v.name)} aria-pressed={mine.has(v.id)}>
                {mine.has(v.id) ? 'Asked ✓' : 'Put it on'}
              </button>
            </li>
          ))}
        </ul>
        {bars.length > 4 && !all && (
          <button className="puton-more" onClick={() => setAll(true)}>
            All {bars.length} bars in {getCity(city).name}
          </button>
        )}
        {!REAL && <p className="fine">Request counts include demo fans.</p>}
      </div>
    </section>
  )
}

/** Shown when a bar said yes to something you asked for. */
export function TheyPutItOn() {
  const live = useLive()
  const list = useBroadcasts()
  const now = useMinute()
  const won = live.mine?.requests
    .map((r) => list.find((b) => b.venueId === r.venueId && b.matchId === r.matchId && b.listing === 'venue'))
    .find((b) => b)
  const m = won && getMatch(won.matchId)
  const v = won && VENUES.find((x) => x.id === won.venueId)
  if (!won || !m || !v || statusOf(m, now) === 'finished') return null
  return (
    <Link className="saidyes" to={`/venue/${v.id}?match=${m.id}`}>
      <b>{v.name} said yes.</b> {matchTitle(m)} is going on their screens. Grab your table.
    </Link>
  )
}
