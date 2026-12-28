import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { REAL, VENUES, getCity, getMatch } from '../data/demo'
import { askedNote } from '../lib/asked'
import { distanceKm } from '../lib/geo'
import { matchTitle, statusOf } from '../lib/match'
import { useOrigin } from '../lib/origin'
import { useMinute } from '../lib/time'
import { fmtKm } from '../lib/venues'
import { isPartner, refreshLive, useBroadcasts, useLive } from '../state/live'
import { usePrefs } from '../state/prefs'
import type { Match, Venue } from '../types'
import { PartnerBadge } from './Badges'
import { t } from '../lib/i18n'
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
    .sort((a, b) => Number(isPartner(b.v.id)) - Number(isPartner(a.v.id)) || (b.r?.guests ?? 0) - (a.r?.guests ?? 0) || Number(!!b.v.showsSport) - Number(!!a.v.showsSport) || a.km - b.km)
  if (!bars.length) return null

  const toggle = (v: Venue) => {
    const venueId = v.id
    return
    authed(async () => {
      setBusy(venueId)
      try {
        if (mine.has(venueId)) await api('DELETE', `/requests/${venueId}/${m.id}`)
        else {
          await api('POST', '/requests', { venueId, matchId: m.id, guests })
          toast(askedNote(v))
        }
        await refreshLive()
      } catch (e) {
        toast(errText(e), 'err')
      } finally {
        setBusy('')
      }
    }, t`Tell us your name to ask a bar`)
  }

  return (
    <section className="puton" id="put-it-on">
      <div className="wrap">
        <h2>{t`Your bar isn’t showing it? Make them put it on.`}</h2>
        <p>
          {REAL ? t`Add your group for ${matchTitle(m)}. Partner bars see it straight away, the others when they join.` : t`The owner sees how many people would walk in for ${matchTitle(m)}, and can say yes with one tap.`}
        </p>
        <div className="puton-size">
          <span id="puton-l">{t`We’d be`}</span>
          <button onClick={() => setGuests(Math.max(1, guests - 1))} aria-label={t`Fewer people`}>
            −
          </button>
          <output aria-labelledby="puton-l">{guests}</output>
          <button onClick={() => setGuests(Math.min(12, guests + 1))} aria-label={t`More people`}>
            +
          </button>
        </div>
        <ul>
          {(all ? bars : bars.slice(0, 4)).map(({ v, km, r }) => (
            <li key={v.id}>
              <span>
                <b>{v.name}</b> <PartnerBadge venueId={v.id} />
                <small>
                  {t(v.area)}, {fmtKm(km)}
                  {v.showsSport && t`, shows sport`}
                </small>
                {mine.has(v.id) && <small>{askedNote(v)}</small>}
              </span>
              <span className="puton-n">
                {r ? (
                  <>
                    <b>{r.guests}</b>{' '}{t`would come`}</>
                ) : (
                  t`Be the first`
                )}
              </span>
              {v.phone && !isPartner(v.id) && (
                <a className="btn btn-sm btn-ghost" href={`tel:${v.phone.replace(/[^+\d]/g, '')}`} aria-label={t`Call ${v.name}`}>{t`Call`}</a>
              )}
              <button className={`btn btn-sm ${mine.has(v.id) ? 'btn-ghost' : 'btn-dark'}`} disabled={busy === v.id} onClick={() => toggle(v)} aria-pressed={mine.has(v.id)}>
                {mine.has(v.id) ? t`Asked ✓` : t`Put it on`}
              </button>
            </li>
          ))}
        </ul>
        {bars.length > 4 && !all && (
          <button className="puton-more" onClick={() => setAll(true)}>{t`All ${bars.length} bars in ${getCity(city).name}`}</button>
        )}
        {!REAL && <p className="fine">{t`Request counts include demo fans.`}</p>}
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
    .map((r) => list.find((b) => b.venueId === r.venueId && b.matchId === r.matchId && (b.listing === 'venue' || b.listing === 'called')))
    .find((b) => b)
  const m = won && getMatch(won.matchId)
  const v = won && VENUES.find((x) => x.id === won.venueId)
  if (!won || !m || !v || statusOf(m, now) === 'finished') return null
  return (
    <Link className="saidyes" to={`/venue/${v.id}?match=${m.id}`}>
      <b>{t`${v.name} said yes.`}</b>{' '}{won.listing === 'venue' ? t`${matchTitle(m)} is going on their screens. Grab your table.` : t`${matchTitle(m)} is going on their screens.`}</Link>
  )
}
