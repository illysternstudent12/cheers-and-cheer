import { useState } from 'react'
import { api } from '../api/client'
import { REAL } from '../data/demo'
import { askedNote } from '../lib/asked'
import { matchTitle, statusOf } from '../lib/match'
import { fmtTime, relativeDay, useMinute } from '../lib/time'
import { isPartner, refreshLive, useLive } from '../state/live'
import type { Match, Venue } from '../types'
import { canCheck } from './Proof'
import { t } from '../lib/i18n'
import { errText, toast, useAuthed } from './Social'

/** A bar that hasn't listed this game: ask for it, tip it, or report from inside. */
export function NotListed({ m, venue, onCheck }: { m: Match; venue: Venue; onCheck: () => void }) {
  const now = useMinute()
  const live = useLive()
  const authed = useAuthed()
  const [busy, setBusy] = useState(false)
  const here = (r: { venueId: string; matchId: string }) => r.venueId === venue.id && r.matchId === m.id
  const asked = live.mine?.requests.some(here)
  const total = live.requests.find(here)?.guests ?? 0

  const send = (path: string, body: object, done: string) =>
    authed(async () => {
      setBusy(true)
      try {
        await api('POST', path, { venueId: venue.id, matchId: m.id, ...body })
        toast(done)
        await refreshLive()
      } catch (e) {
        toast(errText(e), 'err')
      } finally {
        setBusy(false)
      }
    }, t`Tell us your name first`)

  return (
    <div className="focus notlisted">
      <p className="notlisted-game">
        <b>{matchTitle(m)}</b>
        <small>
          {relativeDay(m.start, now)} {fmtTime(m.start)}
        </small>
      </p>
      <p>{isPartner(venue.id) ? t`${venue.name} hasn’t put this game on yet. Ask, and they’ll see it.` : t`Nobody has confirmed this game at ${venue.name} yet.`}{total > 0 && t` ${total} people would come for it.`}
      </p>
      {asked && <p>{askedNote(venue)}</p>}
      <div className="notlisted-do">
        {canCheck(m, now) && (
          <button className="btn btn-beer" onClick={() => authed(onCheck, t`Tell us your name to report from the bar`)}>{t`I’m here. Is it on?`}</button>
        )}
        {statusOf(m, now) === 'upcoming' && (
          <button className="btn btn-dark" disabled={busy || asked} onClick={() => send('/requests', { guests: 3 }, askedNote(venue))}>
            {asked ? t`Asked ✓` : t`Put it on, we’re 3`}
          </button>
        )}
        {REAL && !isPartner(venue.id) && (
          <button className="btn btn-ghost" disabled={busy} onClick={() => send('/tips', {}, t`Thanks. Fans can see your tip now.`)}>{t`I know they show it`}</button>
        )}
      </div>
    </div>
  )
}
