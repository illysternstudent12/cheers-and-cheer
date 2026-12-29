import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import { BarLogo } from '../../components/Badges'
import { errText, toast } from '../../components/Social'
import { getCity } from '../../data/demo'
import { t } from '../../lib/i18n'
import { refreshLive, useProfiled } from '../../state/live'
import type { Venue } from '../../types'

/** What fans read on the bar's page, and how many tables they can book. */
export function BarDetails({ venue }: { venue: Venue }) {
  const shown = useProfiled(venue)
  const [f, setF] = useState({ tagline: t(shown.tagline), hours: shown.hours ?? '', phone: shown.phone ?? '' })
  const [tables, setTables] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    api<{ tables: number }>('GET', '/owner/venue').then((r) => setTables(r.tables), (e) => toast(errText(e), 'err'))
  }, [])
  if (tables === null) return <div className="page-loading" />
  const field = (k: keyof typeof f, label: string, max: number, placeholder: string) => (
    <label className="field">
      <span>{label}</span>
      <input value={f[k]} maxLength={max} placeholder={placeholder} dir="auto" onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </label>
  )
  return (
    <section className="dash">
      <article className="dash-card dash-preview">
        <BarLogo venue={venue} size={96} />
        <h2>{venue.name}</h2>
        <p>{f.tagline}</p>
        <small>
          {[venue.address, getCity(venue.city).name].filter(Boolean).join(', ')}
          {f.hours && <br />}
          {f.hours}
        </small>
        <Link className="btn btn-ghost" to={`/venue/${venue.id}`}>{t`See your page like a fan`}</Link>
      </article>
      <form
        className="dash-card dash-form"
        onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          try {
            await api('PUT', '/owner/profile', f)
            await api('PUT', '/owner/settings', { tables })
            await refreshLive()
            toast(t`Saved. Fans can see it now.`)
          } catch (e2) {
            toast(errText(e2), 'err')
          } finally {
            setBusy(false)
          }
        }}
      >
        {field('tagline', t`Your bar in one line`, 80, t`What makes a game night here special?`)}
        {field('hours', t`Opening hours`, 40, '17:00–02:00')}
        {field('phone', t`Phone`, 20, '')}
        <label className="field">
          <span>{t`Tables fans can book for each game`}</span>
          <input type="number" min={0} max={200} value={tables} onChange={(e) => setTables(Number(e.target.value))} />
          <small>{t`Each seats four. Put 0 to stop bookings.`}</small>
        </label>
        <button className="btn btn-beer btn-block" disabled={busy}>{t`Save`}</button>
      </form>
    </section>
  )
}
