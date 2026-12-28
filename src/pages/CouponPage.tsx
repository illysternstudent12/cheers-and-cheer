import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, type Coupon } from '../api/client'
import { DemoNext } from '../components/Demo'
import { QR, useAuthed } from '../components/Social'
import { getVenue } from '../data/demo'
import { t } from '../lib/i18n'
import { siteUrl } from '../lib/origin'
import { fmtDate, fmtTime, useMinute } from '../lib/time'
import { useLive } from '../state/live'
import { useSession } from '../state/session'
import { NotFound } from './NotFound'

/** One coupon, one code. The bar scans it, and it's spent. */
export function CouponPage() {
  const { code } = useParams()
  const { user, ready } = useSession()
  const authed = useAuthed()
  const live = useLive()
  const now = useMinute()
  const [c, setC] = useState<Coupon | null>(null)
  const [missing, setMissing] = useState(false)
  // Asked again whenever live news arrives, so the phone shows it was used right after the scan.
  useEffect(() => {
    if (!ready) return
    if (!user) return authed(() => undefined, t`Sign in to see your coupon`)
    api<{ coupon: Coupon }>('GET', `/coupons/${code}`)
      .then((r) => setC(r.coupon))
      .catch(() => setMissing(true))
  }, [code, user, ready, live.at]) // eslint-disable-line react-hooks/exhaustive-deps
  if (missing && !c) return <NotFound what={t`coupon`} />
  if (!c) return <div className="page-loading" />
  const v = getVenue(c.venueId)
  const over = !c.usedAt && Date.parse(c.endsAt) < now
  const early = !c.usedAt && Date.parse(c.opensAt) > now
  return (
    <section className="found coupon">
      <div className="wrap found-in">
        <article className={c.usedAt || over ? 'is-spent' : ''}>
          <p>{c.kind === 'prize' ? t`You had the best guess` : v?.name}</p>
          <h1>{t(c.text)}</h1>
          <div className="coupon-tear" aria-hidden="true" />
          {c.usedAt ? (
            <strong className="coupon-stamp">{t`Used at ${fmtTime(new Date(c.usedAt))}`}</strong>
          ) : over ? (
            <strong className="coupon-stamp">{t`This one has expired`}</strong>
          ) : (
            <QR value={siteUrl(`/checkin/${c.code}`)} size={196} />
          )}
          <code>{c.code}</code>
        </article>
        <p className="found-why">
          {c.usedAt
            ? t`Enjoy it.`
            : early
              ? t`Show this at ${v?.name ?? ''} on ${fmtDate(new Date(c.opensAt))}, from ${fmtTime(new Date(c.opensAt))}. One coupon for your whole group.`
              : t`Show this at ${v?.name ?? ''}. They scan it, and it works once.`}
        </p>
        {c.kind === 'visit' && <DemoNext venueId={c.venueId} matchId={c.matchId} code={c.code} inside={!!c.usedAt} />}
        <Link className="btn btn-ghost btn-block" to={`/venue/${c.venueId}?match=${c.matchId}`}>
          {t`Back to the bar`}
        </Link>
      </div>
    </section>
  )
}
