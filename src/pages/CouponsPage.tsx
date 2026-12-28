import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { IconChevron, IconGift, IconTicket, IconUsers } from '../components/Icons'
import { getMatch, getVenue } from '../data/demo'
import { t, tServer } from '../lib/i18n'
import { matchTitle, statusOf } from '../lib/match'
import { relativeDay, useMinute } from '../lib/time'
import { dealAt, useBroadcasts, useLive } from '../state/live'
import { usePrefs } from '../state/prefs'

const HOW = [
  { icon: IconGift, title: t`A bar offers a coupon`, text: t`Only partner bars, and only what they choose.` },
  { icon: IconUsers, title: t`You take it for your game`, text: t`One coupon for your whole group.` },
  { icon: IconTicket, title: t`The bar scans it at the door`, text: t`It works once, on game night.` },
]
const MOST = 5

/** Every coupon there is right now, yours first. With none, how they work. */
export function CouponsPage() {
  const live = useLive()
  const list = useBroadcasts()
  const now = useMinute()
  const { city } = usePrefs()
  const mine = live.mine?.coupons.filter((c) => !c.usedAt && Date.parse(c.endsAt) > now) ?? []
  const open = useMemo(() => {
    const has = new Set(mine.map((c) => `${c.venueId}:${c.matchId}`))
    const rows = list
      .map((b) => ({ b, m: getMatch(b.matchId)!, v: getVenue(b.venueId)!, deal: dealAt(live, b.venueId, b.matchId) }))
      .filter((r) => r.deal && r.v.city === city && statusOf(r.m, now) !== 'finished' && !has.has(`${r.v.id}:${r.m.id}`))
      // Offers for one game run out, so they lead; then the next game.
      .sort((x, y) => Number(y.deal!.left !== undefined) - Number(x.deal!.left !== undefined) || x.m.start.getTime() - y.m.start.getTime())
    return rows.filter((r, i) => rows.findIndex((x) => x.v.id === r.v.id) === i)
  }, [list, live, city, now]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="found partners coupons">
      <div className="wrap found-in">
        <h1>{mine.length || open.length ? t`Coupons` : t`No coupons yet`}</h1>
        {mine.map((c) => (
          <Link key={c.code} className="deal is-mine" to={`/coupon/${c.code}`}>
            <IconGift size={24} />
            <span>
              <b>{t(c.text)}</b>
              <small>
                {t`Yours`}, {getVenue(c.venueId)?.name}, {tServer(c.matchTitle)}
              </small>
            </span>
            <IconChevron />
          </Link>
        ))}
        {open.slice(0, MOST).map(({ v, m, deal }) => (
          <Link key={v.id} className="deal" to={`/venue/${v.id}?match=${m.id}`}>
            <IconGift size={24} />
            <span>
              <b>{t(deal!.text)}</b>
              <small>
                {v.name}, {matchTitle(m)}, {relativeDay(m.start, now)}
                {deal!.left !== undefined && <>. {t`${deal!.left} left`}</>}
              </small>
            </span>
            <IconChevron />
          </Link>
        ))}
        {!mine.length && !open.length && (
          <>
            <p className="found-why">{t`They show up here as soon as a bar near you joins and offers one.`}</p>
            <ul className="partners-why">
              {HOW.map((w) => (
                <li key={w.title}>
                  <w.icon size={24} />
                  <span>
                    <b>{w.title}</b>
                    <small>{w.text}</small>
                  </span>
                </li>
              ))}
            </ul>
            <a className="btn btn-beer btn-block" href="/demo/">{t`See coupons in the demo`}</a>
            <Link className="found-link partners-in" to="/partners">{t`Have a bar? Join us`}</Link>
          </>
        )}
      </div>
    </section>
  )
}
