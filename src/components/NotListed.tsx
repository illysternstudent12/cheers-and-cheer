import { useState } from 'react'
import { api } from '../api/client'
import { REAL } from '../data/demo'
import { matchTitle, statusOf } from '../lib/match'
import { fmtTime, relativeDay, useMinute } from '../lib/time'
import { refreshLive, useLive } from '../state/live'
import type { Match, Venue } from '../types'
import { canCheck } from './Proof'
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
    }, 'Tell us your name first')

  return (
    <div className="focus notlisted">
      <p className="notlisted-game">
        <b>{matchTitle(m)}</b>
        <small>
          {relativeDay(m.start, now)} {fmtTime(m.start)}
        </small>
      </p>
      <p>
        Nobody has confirmed this game at {venue.name} yet.{total > 0 && ` ${total} people would come for it.`}
      </p>
      <div className="notlisted-do">
        {canCheck(m, now) && (
          <button className="btn btn-beer" onClick={() => authed(onCheck, 'Tell us your name to report from the bar')}>
            I’m here. Is it on?
          </button>
        )}
        {statusOf(m, now) === 'upcoming' && (
          <button className="btn btn-dark" disabled={busy || asked} onClick={() => send('/requests', { guests: 3 }, `${venue.name} will see there’s 3 more of you`)}>
            {asked ? 'Asked ✓' : 'Put it on, we’re 3'}
          </button>
        )}
        {REAL && (
          <button className="btn btn-ghost" disabled={busy} onClick={() => send('/tips', {}, 'Thanks. Fans can see your tip now.')}>
            I know they show it
          </button>
        )}
      </div>
    </div>
  )
}
