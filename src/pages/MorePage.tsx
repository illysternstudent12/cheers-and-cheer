import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { DEMO } from '../api/client'
import { Bubbles } from '../components/Bubbles'
import { IconBeer, IconFlame, IconGift, IconShare, IconSound, IconStar, IconTv, IconUsers } from '../components/Icons'
import { restartDemo } from '../components/Demo'
import { t } from '../lib/i18n'
import { useLive } from '../state/live'

/** Every feature on one screen, each with a line on what it does. */
export function MorePage() {
  const live = useLive()
  const giving = live.deals.some((d) => d.welcome) || live.offers.some((o) => o.left > 0)
  const all: { to: string; icon: typeof IconGift; name: string; line: ReactNode }[] = [
    { to: '/coupons', icon: IconGift, name: t`Coupons`, line: giving ? t`Ready to take now` : t`From bars that join us` },
    { to: '/guess', icon: IconBeer, name: t`Guess the score`, line: t`Closest guess wins` },
    { to: '/invite', icon: IconShare, name: t`Invite friends`, line: t`One WhatsApp link` },
    { to: '/fans', icon: IconFlame, name: t`Fan map`, line: t`Where each side goes` },
    { to: '/crew', icon: IconUsers, name: t`Meet in the middle`, line: t`A bar that’s fair to all` },
    { to: '/roar', icon: IconSound, name: t`Roar`, line: t`Loudest side wins` },
    { to: '/tonight', icon: IconTv, name: t`On the screens`, line: t`Live and coming up` },
    { to: '/teams', icon: IconStar, name: t`My teams`, line: t`Their games come first` },
  ]
  return (
    <section className="beer find more">
      <Bubbles />
      <div className="wrap find-in">
        <h1>{t`Coupons & more`}</h1>
        <div className="picks picks-more">
          {all.map((x) => (
            <Link key={x.to} to={x.to} className="pickbtn morebtn">
              <x.icon size={26} />
              <b>{x.name}</b>
              <small>{x.line}</small>
            </Link>
          ))}
        </div>
        <p className="more-end">
          {DEMO ? (
            <>
              <button className="find-alt" onClick={() => void restartDemo()}>{t`Start the demo over`}</button>
              <a href="/" className="find-alt">{t`Go to the real app`}</a>
            </>
          ) : (
            <>
              <a href="/demo/" className="find-alt">{t`Try the demo`}</a>
              <Link to="/partners" className="find-alt">{t`Have a bar? Join us`}</Link>
            </>
          )}
        </p>
      </div>
    </section>
  )
}
