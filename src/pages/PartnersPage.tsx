import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import { IconArrowLeft, IconGift, IconTicket, IconUsers, IconVerified } from '../components/Icons'
import { errText } from '../components/Social'
import { CITIES, VENUES, getVenue } from '../data/demo'
import { t } from '../lib/i18n'
import { isPartner, useLive } from '../state/live'

const WHY = [
  { icon: IconVerified, title: t`You come first`, text: t`Partner bars show before all the others, with a badge.` },
  { icon: IconUsers, title: t`Know what fans want`, text: t`See how many people want each game before you pick one.` },
  { icon: IconGift, title: t`Your coupons, your call`, text: t`You choose every coupon and treat, and stop any time.` },
  { icon: IconTicket, title: t`One scan at the door`, text: t`Tables and coupons open with one code.` },
]
const OTHER = 'other'

/** Why a bar should join, and three things to fill in. The team answers with its code. */
export function PartnersPage() {
  const live = useLive()
  const [params, setParams] = useSearchParams()
  const step = params.get('step')
  const [venueId, setVenueId] = useState(getVenue(params.get('bar') ?? '')?.id ?? '')
  const [bar, setBar] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [sent, setSent] = useState(false)

  const want = live.requests.filter((r) => r.venueId === venueId).reduce((n, r) => n + r.guests - r.seeded, 0)

  const send = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      await api('POST', '/partners', { venueId: venueId === OTHER ? undefined : venueId, bar, name, phone })
      setSent(true)
    } catch (e2) {
      setErr(errText(e2))
    } finally {
      setBusy(false)
    }
  }

  if (sent)
    return (
      <section className="found partners">
        <div className="wrap found-in">
          <h1>{t`We got it, ${name}.`}</h1>
          <p className="found-why">{t`We’ll send your code to ${phone}. With it you open your account, tap the games you show, and your partner badge goes on.`}</p>
          <Link className="btn btn-beer btn-block" to="/join?venue=1">{t`I have my code`}</Link>
          <Link className="btn btn-ghost btn-block" to="/">{t`Back to the app`}</Link>
        </div>
      </section>
    )

  if (step === 'join')
    return (
      <section className="found partners">
        <form className="wrap found-in" onSubmit={send}>
          <div className="partners-top">
            <button type="button" className="back" onClick={() => window.history.back()} aria-label={t`Back`}>
              <IconArrowLeft size={22} />
            </button>
            <h1>{t`Join as a partner`}</h1>
          </div>
          <label className="field">
            <span>{t`Your bar`}</span>
            <select value={venueId} onChange={(e) => setVenueId(e.target.value)} required>
              <option value="">{t`Choose…`}</option>
              <option value={OTHER}>{t`It’s not on the list`}</option>
              {CITIES.map((c) => (
                <optgroup key={c.id} label={c.name}>
                  {VENUES.filter((v) => v.city === c.id && !isPartner(v.id)).map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          {venueId === OTHER && (
            <label className="field">
              <span>{t`Bar name and city`}</span>
              <input value={bar} onChange={(e) => setBar(e.target.value)} maxLength={80} required />
            </label>
          )}
          {want > 0 && <p className="partners-want">{t`${want} people already asked for games here.`}</p>}
          <label className="field">
            <span>{t`Your name`}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={60} required />
          </label>
          <label className="field">
            <span>{t`Phone`}</span>
            <input type="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" maxLength={20} required />
          </label>
          {err && (
            <p className="form-err" role="alert">
              {err}
            </p>
          )}
          <button className="btn btn-beer btn-block" disabled={busy}>
            {busy ? t`One moment…` : t`Ask for my code`}
          </button>
          <p className="muted partners-note">{t`Only our team sees your number.`}</p>
        </form>
      </section>
    )

  return (
    <section className="found partners">
      <div className="wrap found-in">
        <h1>{t`Fill your game nights`}</h1>
        <ul className="partners-why">
          {WHY.map((w) => (
            <li key={w.title}>
              <w.icon size={24} />
              <span>
                <b>{w.title}</b>
                <small>{w.text}</small>
              </span>
            </li>
          ))}
        </ul>
        <button className="btn btn-beer btn-block" onClick={() => setParams({ ...Object.fromEntries(params), step: 'join' })}>
          {t`Join as a partner`}
        </button>
        <Link className="found-link partners-in" to="/signin?venue=1">{t`Already a partner? Sign in`}</Link>
      </div>
    </section>
  )
}
