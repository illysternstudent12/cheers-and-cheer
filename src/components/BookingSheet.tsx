import { useEffect, useState } from 'react'
import { siteUrl } from '../lib/origin'
import { useNavigate } from 'react-router-dom'
import { api, type Booking, type Coupon, type SlotPlanResponse } from '../api/client'
import { t } from '../lib/i18n'
import { matchTitle } from '../lib/match'
import { MAX_PARTY, slotLabel, tablesFor } from '../lib/booking'
import { fmtTime, relativeDay } from '../lib/time'
import { refreshLive } from '../state/live'
import type { Match, Venue } from '../types'
import { Sheet } from './Sheet'
import { errText, QR } from './Social'
import { IconGift } from './Icons'
import { WhatsAppButton } from './Night'

type Step = 'party' | 'time' | 'confirm' | 'done'

/**
 * Restaurant-style reservation: party size → arrival → confirm → ticket.
 * Availability comes from the server; demo venues start from simulated
 * occupancy (said so in the sheet), real bookings are subtracted live.
 */
export function BookingSheet({ open, onClose, venue, match, people }: { people?: number; open: boolean; onClose: () => void; venue: Venue; match: Match }) {
  const [step, setStep] = useState<Step>(people ? 'time' : 'party')
  const [party, setParty] = useState(people ?? 2)
  const [picked, setSlot] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [plan, setPlan] = useState<SlotPlanResponse | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [booking, setBooking] = useState<Booking | null>(null)
  const [coupon, setCoupon] = useState<Coupon | null>(null)
  const nav = useNavigate()

  useEffect(() => {
    // Mounted fresh each time it opens, so only availability needs loading.
    if (!open) return
    api<SlotPlanResponse>('GET', `/availability/${venue.id}/${match.id}`)
      .then(setPlan)
      .catch((e) => setErr(errText(e)))
  }, [open, venue.id, match.id])

  const need = tablesFor(party)
  const fits = plan?.plan.filter((s) => s.left >= need) ?? []
  const anyFits = plan ? fits.length > 0 : undefined
  // Half an hour before is what most groups want, so it's already picked when it's free.
  const slot = picked ?? (fits.find((s) => s.offset === -30) ?? fits[0])?.offset ?? null

  const confirm = async () => {
    if (slot === null) return
    setBusy(true)
    setErr('')
    try {
      const r = await api<{ booking: Booking; coupon: Coupon | null }>('POST', '/bookings', { venueId: venue.id, matchId: match.id, partySize: party, slotOffset: slot, note })
      setBooking(r.booking)
      setCoupon(r.coupon)
      setStep('done')
      void refreshLive()
    } catch (e) {
      setErr(errText(e))
      // Someone may have taken the slot — refresh availability.
      api<SlotPlanResponse>('GET', `/availability/${venue.id}/${match.id}`).then(setPlan).catch(() => undefined)
    } finally {
      setBusy(false)
    }
  }

  const steps: Step[] = ['party', 'time', 'confirm']
  const idx = steps.indexOf(step)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      eyebrow={step === 'done' ? t`Booked` : `${venue.name} · ${relativeDay(match.start)} ${fmtTime(match.start)}`}
      title={
        step === 'done' ? (
          <>{t`See you`}{' '}<em>{t`there.`}</em>
          </>
        ) : (
          <>{t`Reserve a`}{' '}<em>{t`table.`}</em>
          </>
        )
      }
      footer={
        step === 'done' ? (
          <div className="bk-actions">
            <button className="btn btn-ghost" onClick={onClose}>{t`Close`}</button>
            <button className="btn btn-primary" onClick={() => nav(`/ticket/${booking!.code}`)}>{t`Open ticket`}</button>
          </div>
        ) : (
          <div className="bk-actions">
            {idx > 0 && (
              <button className="btn btn-ghost" onClick={() => setStep(steps[idx - 1])} disabled={busy}>{t`Back`}</button>
            )}
            {step === 'party' && (
              <button className="btn btn-primary" onClick={() => setStep('time')} disabled={!plan || !anyFits}>
                {plan && !anyFits ? t`Fully booked for this size` : t`Choose arrival time`}
              </button>
            )}
            {step === 'time' && (
              <button className="btn btn-primary" onClick={() => setStep('confirm')} disabled={slot === null}>{t`Review`}</button>
            )}
            {step === 'confirm' && (
              <button className="btn btn-book" onClick={confirm} disabled={busy}>
                {busy ? t`Booking…` : t`Confirm reservation`}
              </button>
            )}
          </div>
        )
      }
    >
      {step !== 'done' && (
        <ol className="bk-steps" aria-label={t`Booking steps`}>
          {[t`Guests`, t`Arrival`, t`Confirm`].map((l, i) => (
            <li key={l} className={i === idx ? 'on' : i < idx ? 'done' : ''}>
              <span>{i + 1}</span>
              {l}
            </li>
          ))}
        </ol>
      )}

      {err && (
        <p className="form-err" role="alert">
          {err}
        </p>
      )}

      {step === 'party' && (
        <div className="bk-pane" key="party">
          <p className="bk-label">{t`How many of you?`}</p>
          <div className="stepper">
            <button onClick={() => setParty((p) => Math.max(1, p - 1))} disabled={party <= 1} aria-label={t`Fewer guests`}>
              −
            </button>
            <output aria-live="polite">
              <b key={party}>{party}</b>
              <span>{party === 1 ? t`guest` : t`guests`}</span>
            </output>
            <button onClick={() => setParty((p) => Math.min(MAX_PARTY, p + 1))} disabled={party >= MAX_PARTY} aria-label={t`More guests`}>
              +
            </button>
          </div>
          <div className="seats" aria-hidden="true">
            {Array.from({ length: need }, (_, t) => (
              <span key={t} className="table-ico">
                {Array.from({ length: 4 }, (_, s) => (
                  <i key={s} className={t * 4 + s < party ? 'on' : ''} />
                ))}
              </span>
            ))}
          </div>
          <p className="muted bk-hint">{t`${need} ${need === 1 ? t`table` : t`tables`} · tables seat 4 and are yours for the whole game.`}</p>
        </div>
      )}

      {step === 'time' && plan && (
        <div className="bk-pane" key="time">
          <p className="bk-label">{t`When will you arrive?`}</p>
          <div className="slots" role="radiogroup" aria-label={t`Arrival time`}>
            {plan.plan.map((s) => {
              const at = new Date(match.start.getTime() + s.offset * 60_000)
              const ok = s.left >= need
              return (
                <button
                  key={s.offset}
                  role="radio"
                  aria-checked={slot === s.offset}
                  className={`slot${slot === s.offset ? ' on' : ''}`}
                  disabled={!ok}
                  onClick={() => setSlot(s.offset)}
                >
                  <b>{fmtTime(at)}</b>
                  <span>{slotLabel(s.offset)}</span>
                  <small className={s.left === 0 ? 'full' : s.left < 3 ? 'low' : ''}>
                    {s.left === 0 ? t`Full` : !ok ? t`Only ${s.left} left` : t`${s.left} ${s.left === 1 ? t`table` : t`tables`} left`}
                  </small>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {step === 'confirm' && slot !== null && (
        <div className="bk-pane" key="confirm">
          <dl className="bk-summary">
            <div>
              <dt>{t`Game`}</dt>
              <dd>{matchTitle(match)}</dd>
            </div>
            <div>
              <dt>{t`Where`}</dt>
              <dd>
                {venue.name} · {t(venue.area)}
              </dd>
            </div>
            <div>
              <dt>{t`Arrive`}</dt>
              <dd>
                {relativeDay(match.start)} {fmtTime(new Date(match.start.getTime() + slot * 60_000))} · {slotLabel(slot).toLowerCase()}
              </dd>
            </div>
            <div>
              <dt>{t`Party`}</dt>
              <dd>
                {party} {party === 1 ? t`guest` : t`guests`} · {need} {need === 1 ? t`table` : t`tables`}
              </dd>
            </div>
          </dl>
          <label className="field">
            <span>{t`Note for the venue (optional)`}</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={280} rows={2} placeholder={t`Near the big screen, birthday, high chair…`} />
          </label>
          <p className="fine">{t`Free to book. Cancel any time before you check in.`}</p>
        </div>
      )}

      {step === 'done' && booking && (
        <div className="bk-done">
          <div className="ticket-mini">
            <QR value={siteUrl(`/checkin/${booking.code}`)} size={150} />
            <div>
              <p className="ticket-code">{booking.code}</p>
              <p>{t`${booking.partySize} ${booking.partySize === 1 ? t`guest` : t`guests`} · arrive ${fmtTime(new Date(booking.arriveAt))}`}</p>
              <p className="muted">{t`Show this code at the door — staff scan it to check you in.`}</p>
            </div>
          </div>
          {coupon && (
            <p className="bk-gift">
              <IconGift size={22} /> {t`You also get: ${t(coupon.text)}. It’s in My bookings.`}
            </p>
          )}
          <WhatsAppButton m={match} v={venue} className="btn btn-wa btn-block" />
        </div>
      )}
    </Sheet>
  )
}
