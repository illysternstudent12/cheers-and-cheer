import { useEffect, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { REAL } from '../data/demo'
import { api } from '../api/client'
import { CHECK_OPENS_MIN } from '../lib/proof'
import { matchTitle, statusOf } from '../lib/match'
import { useMinute } from '../lib/time'
import { refreshLive, useBroadcasts, useLive, type LiveBroadcast } from '../state/live'
import { useSession } from '../state/session'
import type { Match, Venue } from '../types'
import { Pint } from './Pint'
import { Sheet } from './Sheet'
import { errText, toast, useAuthed } from './Social'

/** One line on why the score is what it is. */
export function proofLine(b: LiveBroadcast): string {
  const { yes, no } = b.checks
  if (b.proof.level === 'off') return `${no} ${no === 1 ? 'fan' : 'fans'} inside say it’s not on`
  if (yes) return `${yes} ${yes === 1 ? 'fan' : 'fans'} inside confirmed it`
  if (b.listing === 'venue') return 'Confirmed by the bar'
  if (b.listing === 'lead') return 'Shows sport, but nobody has confirmed this game'
  if (b.listing === 'called') return 'We called and they said yes'
  if (b.tips > 1) return `${b.tips} fans say they’ll show it`
  return b.status === 'reported' ? 'A tip from a fan, nothing more yet' : 'Listed, waiting for proof'
}

export function ProofPint({ b, size = 56 }: { b: LiveBroadcast; size?: number }) {
  return (
    <span className={`proof proof-${b.proof.level}`} role="img" aria-label={b.lead ? proofLine(b) : `Proof ${b.proof.pct} percent: ${proofLine(b)}`}>
      <Pint pct={b.lead ? 0 : b.proof.pct} size={size} tone={b.proof.level === 'off' ? 'off' : 'beer'} />
      <b>{b.lead ? 'Ask' : `${b.proof.pct}%`}</b>
    </span>
  )
}

/** The proof panel on a venue page: the score, where it comes from, and the button that changes it. */
export function ProofPanel({ b, m, venue }: { b: LiveBroadcast; m: Match; venue: Venue }) {
  const now = useMinute()
  const live = useLive()
  const authed = useAuthed()
  const [params] = useSearchParams()
  const [open, setOpen] = useState(false)
  const { user } = useSession()
  // Back from telling us their name: carry on where they left off.
  useEffect(() => {
    if (user && params.get('check') === m.id) setOpen(true)
  }, [user, params, m.id])
  const canReport = canCheck(m, now)
  const mine = live.mine?.checks.find((c) => c.venueId === venue.id && c.matchId === m.id)
  const { yes, no, soundOn, soundOff, seeded } = b.checks

  return (
    <section className="proofpanel" aria-label="Proof this game is on">
      <ProofPint b={b} size={112} />
      <div className="proofpanel-body">
        <h2>{b.proof.label}</h2>
        <ul className="signals">
          <Signal ok={b.listing === 'venue'}>{b.listing === 'venue' ? 'The bar confirmed this game' : 'The bar hasn’t confirmed yet'}</Signal>
          {b.listing === 'called' && <Signal ok>We called the bar and they said yes</Signal>}
          {b.tips > 0 && <Signal ok={b.tips > 1}>{b.tips === 1 ? 'One fan tipped it' : `${b.tips} fans tipped it`}</Signal>}
          <Signal ok={yes > no}>
            {yes + no === 0 ? (canReport ? 'No fans have reported from inside yet' : 'Fans can report from an hour before the game') : `${yes} say it’s on${no ? `, ${no} say it isn’t` : ''}`}
          </Signal>
          {soundOn + soundOff > 0 && <Signal ok={soundOn >= soundOff}>{soundOn >= soundOff ? `${soundOn} heard the commentary` : `${soundOff} say it’s muted`}</Signal>}
        </ul>
        {canReport && (
          <button className="btn btn-beer" onClick={() => authed(() => setOpen(true), 'Tell us your name to report from the bar', `check=${m.id}`)}>
            {mine ? 'Update my report' : 'I’m here. Is it on?'}
          </button>
        )}
        {seeded > 0 && <p className="fine">Includes {seeded} demo reports.</p>}
      </div>
      {open && <CheckSheet onClose={() => setOpen(false)} m={m} venue={venue} />}
    </section>
  )
}

function Signal({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <li className={ok ? 'ok' : ''}>
      <span aria-hidden="true">{ok ? '✓' : '·'}</span>
      {children}
    </li>
  )
}

function locate(): Promise<{ lat: number; lng: number }> {
  return new Promise((done, fail) => {
    if (!navigator.geolocation) return fail(new Error('none'))
    navigator.geolocation.getCurrentPosition((p) => done({ lat: p.coords.latitude, lng: p.coords.longitude }), fail, { enableHighAccuracy: true, timeout: 10_000, maximumAge: 30_000 })
  })
}

export function canCheck(m: Match, now: number) {
  return statusOf(m, now) === 'live' || (statusOf(m, now) === 'upcoming' && m.start.getTime() - now < CHECK_OPENS_MIN * 60_000)
}

export function CheckSheet({ onClose, m, venue }: { onClose: () => void; m: Match; venue: Venue }) {
  const b = useBroadcasts().find((x) => x.venueId === venue.id && x.matchId === m.id)
  const [showing, setShowing] = useState<boolean | null>(null)
  const [sound, setSound] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(false)
  const ready = showing === false || (showing && sound !== null)

  const send = async (demo: boolean) => {
    setBusy(true)
    setErr('')
    try {
      const at = demo
        ? { demo: true }
        : await locate().catch(() => {
            throw new Error('loc')
          })
      await api('POST', '/checks', { venueId: venue.id, matchId: m.id, showing, sound: !!sound, ...at })
      await refreshLive()
      navigator.vibrate?.([30, 40, 60])
      setDone(true)
    } catch (e) {
      setErr(e instanceof Error && e.message === 'loc' ? 'We couldn’t get your location, so we can’t tell you’re inside.' : errText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open onClose={onClose} title={done ? 'That one’s on you. Thanks!' : `Is it on at ${venue.name}?`}>
      {done ? (
        <div className="check-done">
          {b && <ProofPint b={b} size={180} />}
          <p>
            {b ? `${b.proof.label}. ` : ''}Every fan looking for {matchTitle(m)} can see it now.
          </p>
          <button className="btn btn-beer btn-block" onClick={() => (toast('Report added to your passport'), onClose())}>
            Back to the game
          </button>
        </div>
      ) : (
        <>
          <p className="check-q">{matchTitle(m)}</p>
          <div className="check-opts" role="group" aria-label="Is the game on a screen?">
            <button className={showing === true ? 'on' : ''} aria-pressed={showing === true} onClick={() => setShowing(true)}>
              It’s on
            </button>
            <button className={showing === false ? 'on no' : ''} aria-pressed={showing === false} onClick={() => setShowing(false)}>
              It’s not on
            </button>
          </div>
          {showing && (
            <>
              <p className="check-q">Can you hear the commentary?</p>
              <div className="check-opts" role="group" aria-label="Is the sound on?">
                <button className={sound === true ? 'on' : ''} aria-pressed={sound === true} onClick={() => setSound(true)}>
                  Sound on
                </button>
                <button className={sound === false ? 'on no' : ''} aria-pressed={sound === false} onClick={() => setSound(false)}>
                  Muted
                </button>
              </div>
            </>
          )}
          {err && (
            <p className="form-err" role="alert">
              {err}
            </p>
          )}
          <button className="btn btn-beer btn-block" disabled={!ready || busy} onClick={() => send(false)}>
            {busy ? 'Checking you’re inside…' : 'Send from the bar'}
          </button>
          {!REAL && (
            <button className="btn btn-ghost btn-block" disabled={!ready || busy} onClick={() => send(true)}>
              Demo: pretend I’m there
            </button>
          )}
          <p className="fine">
            We compare your location with the bar’s once and don’t save it.
            {!REAL && ' These bars are made up for the demo, so use the second button to try it.'}
          </p>
        </>
      )}
    </Sheet>
  )
}
