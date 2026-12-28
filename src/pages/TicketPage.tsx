import { useEffect, useState } from 'react'
import { siteUrl } from '../lib/origin'
import { Link, useParams } from 'react-router-dom'
import { api, type Booking } from '../api/client'
import { DemoNext } from '../components/Demo'
import { Roundel } from '../components/Badges'
import { downloadIcs, errText, QR, toast, useAuthed } from '../components/Social'
import { DealStrip, GuessButton, WhatsAppButton } from '../components/Night'
import { getMatch, getVenue } from '../data/demo'
import { slotLabel } from '../lib/booking'
import { fmtDate, fmtTime } from '../lib/time'
import { refreshLive } from '../state/live'
import { useSession } from '../state/session'
import { t, tServer } from '../lib/i18n'
import { NotFound } from './NotFound'

const STATUS: Record<Booking['status'], string> = {
  confirmed: t`Confirmed`,
  cancelled: t`Cancelled`,
  checked_in: t`Checked in`,
  no_show: t`Marked no-show`,
}

export function TicketPage() {
  const { code } = useParams()
  const { user, ready } = useSession()
  const authed = useAuthed()
  const [b, setB] = useState<Booking | null>(null)
  const [missing, setMissing] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!ready) return
    if (!user) return authed(() => undefined, t`Sign in to see your ticket`)
    api<{ booking: Booking }>('GET', `/bookings/${code}`)
      .then((r) => setB(r.booking))
      .catch(() => setMissing(true))
  }, [code, user, ready]) // eslint-disable-line react-hooks/exhaustive-deps

  if (missing) return <NotFound what={t`booking`} />
  if (!b) return <div className="page-loading" />

  const v = getVenue(b.venueId)
  const match = getMatch(b.matchId)
  const start = new Date(b.matchStart)
  const arrive = new Date(b.arriveAt)

  const cancel = async () => {
    setBusy(true)
    try {
      const r = await api<{ booking: Booking }>('POST', `/bookings/${b.code}/cancel`)
      setB(r.booking)
      toast(t`Booking cancelled — the table is released`)
      void refreshLive()
    } catch (e) {
      toast(errText(e), 'err')
    } finally {
      setBusy(false)
      setConfirmCancel(false)
    }
  }

  return (
    <section className="ticketpage wrap">
      <Link to="/me" className="back">{t`← My bookings`}</Link>
      {b.status !== 'cancelled' && <DemoNext venueId={b.venueId} matchId={b.matchId} code={b.code} inside={b.status === 'checked_in'} />}
      <article className={`ticket is-${b.status}`}>
        <header className="ticket-head">
          {v && <Roundel name={v.name} est={v.est} size={60} />}
          <div>
            <p className="eyebrow eyebrow-rust">{t`Table reservation`}</p>
            <h1 className="ticket-venue">{b.venueName}</h1>
            <p className="ticket-game">{tServer(b.matchTitle)}</p>
          </div>
        </header>
        <div className="ticket-tear" aria-hidden="true" />
        <div className="ticket-body">
          <div className="ticket-qr">
            {b.status === 'confirmed' ? <QR value={siteUrl(`/checkin/${b.code}`)} size={196} /> : <div className="ticket-stamp">{STATUS[b.status]}</div>}
            <p className="ticket-code" aria-label={t`Booking code ${b.code.split('').join(' ')}`}>
              {b.code}
            </p>
          </div>
          <dl className="ticket-facts">
            <div>
              <dt>{t`Status`}</dt>
              <dd className={`st st-${b.status}`}>{STATUS[b.status]}</dd>
            </div>
            <div>
              <dt>{t`Kick-off`}</dt>
              <dd>
                {fmtDate(start)} · {fmtTime(start)}
              </dd>
            </div>
            <div>
              <dt>{t`Arrive`}</dt>
              <dd>
                {fmtTime(arrive)} · {slotLabel(b.slotOffset).toLowerCase()}
              </dd>
            </div>
            <div>
              <dt>{t`Party`}</dt>
              <dd>
                {b.partySize} {b.partySize === 1 ? t`guest` : t`guests`} · {b.tables} {b.tables === 1 ? t`table` : t`tables`}
              </dd>
            </div>
            {b.note && (
              <div>
                <dt>{t`Note`}</dt>
                <dd>{b.note}</dd>
              </div>
            )}
          </dl>
        </div>
      </article>

      {v && match && (
        <div className="ticket-extras">
          <DealStrip m={match} v={v} />
          <GuessButton m={match} v={v} />
        </div>
      )}
      <div className="ticket-actions">
        {v && match && b.status === 'confirmed' && <WhatsAppButton m={match} v={v} />}
        {b.status === 'confirmed' && (
          <button
            className="btn btn-ghost"
            onClick={() =>
              downloadIcs({
                title: t`${tServer(b.matchTitle)} at ${b.venueName}`,
                start: arrive,
                minutes: Math.round((start.getTime() - arrive.getTime()) / 60_000) + 120,
                location: v ? `${v.name}, ${v.address ?? t(v.area)}` : b.venueName,
                description: `Cheers & Cheer · ${t`Booking code ${b.code}`} · ${b.partySize} ${t`guests`}`,
              })
            }
          >{t`Add to calendar`}</button>
        )}
        <Link to={`/venue/${b.venueId}?match=${b.matchId}`} className="btn btn-ghost">{t`Venue details`}</Link>
        {b.status === 'confirmed' &&
          (confirmCancel ? (
            <span className="confirm-inline">{t`Release this table?`}<button className="btn btn-danger" onClick={cancel} disabled={busy}>{t`Yes, cancel booking`}</button>
              <button className="btn btn-ghost" onClick={() => setConfirmCancel(false)}>{t`Keep it`}</button>
            </span>
          ) : (
            <button className="btn btn-ghost btn-danger-ghost" onClick={() => setConfirmCancel(true)}>{t`Cancel booking`}</button>
          ))}
      </div>
    </section>
  )
}
