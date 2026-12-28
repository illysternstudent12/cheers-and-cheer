import { t } from '../lib/i18n'
import { Link } from 'react-router-dom'

export function NotFound({ what = t`page` }: { what?: string }) {
  return (
    <section className="wrap empty empty-page">
      <p className="eyebrow">404</p>
      <p className="empty-title">{t`This ${what} is`}{' '}<em>{t`off the screen.`}</em>
      </p>
      <p className="muted">{t`It may have finished, or the link is wrong.`}</p>
      <Link to="/games" className="btn btn-primary">{t`Browse the schedule`}</Link>
    </section>
  )
}
