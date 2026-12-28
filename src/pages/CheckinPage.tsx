import { Link, useParams } from 'react-router-dom'
import { DEMO } from '../api/client'
import { DemoNext } from '../components/Demo'
import { t } from '../lib/i18n'
import { useSession } from '../state/session'
import { useState } from 'react'
import { CheckIn, type Scanned } from './OwnerPage'

/**
 * Where a ticket's QR code points. Venue staff who scan it with any phone
 * camera land here and check the guest in; anyone else is told what it is.
 */
export function CheckinPage() {
  const { code = '' } = useParams()
  const { user, ready } = useSession()
  const [inside, setInside] = useState<Scanned | null>(null)
  if (!ready) return <div className="page-loading" />
  if (user?.role === 'venue')
    return (
      <section className="ow-body ow-tonight">
        <CheckIn initial={code} onScan={setInside} />
        {inside && DEMO ? (
          <DemoNext {...inside} inside />
        ) : (
          <Link to="/owner" className="btn btn-ghost btn-block">
            {t`Back to your games`}
          </Link>
        )}
      </section>
    )
  return (
    <section className="found">
      <div className="wrap found-in">
        <h1>{t`This code is for the bar`}</h1>
        <p className="found-why">{t`Show it when you arrive. The staff scan it with their own phone.`}</p>
        <Link to="/me" className="btn btn-beer btn-block">
          {t`My bookings`}
        </Link>
        {!user && (
          <Link to={`/signin?venue=1&next=/checkin/${code}`} className="btn btn-ghost btn-block">
            {t`I work at the bar`}
          </Link>
        )}
      </div>
    </section>
  )
}
