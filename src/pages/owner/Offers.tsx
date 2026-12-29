import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../../api/client'
import { Sheet } from '../../components/Sheet'
import { GameDay, Sides } from '../../components/Sides'
import { errText, toast } from '../../components/Social'
import { getMatch } from '../../data/demo'
import { t } from '../../lib/i18n'
import { matchTitle, statusOf } from '../../lib/match'
import { relativeDay, useMinute } from '../../lib/time'
import { refreshLive, useBroadcasts } from '../../state/live'
import type { Match, Venue } from '../../types'

interface Deals {
  welcome: string
  treat: string
  given: number
  used: number
  offers: { matchId: string; text: string; total: number; taken: number }[]
}
type Field = 'welcome' | 'treat'

const GIFTS: Record<Field | 'night', string[]> = {
  welcome: ['10% off the bill', 'A free snack', 'A free soft drink', 'Second drink half price'],
  treat: ['A free snack platter', 'A free dessert', 'A free soft drink', '10% off the bill'],
  night: ['15% off the bill', 'A free snack platter', 'Second drink half price', 'A free soft drink'],
}

/** Nothing here is on until the bar turns it on. */
export function Offers({ venue }: { venue: Venue }) {
  const now = useMinute()
  const [params] = useSearchParams()
  // "This night looks quiet" on the first screen opens the offer for that game.
  const night = getMatch(params.get('night') ?? '')
  const [d, setD] = useState<Deals | null>(null)
  const [open, setOpen] = useState<Field | 'night' | null>(night ? 'night' : null)
  const load = useCallback(() => {
    api<Deals>('GET', '/owner/deals')
      .then(setD)
      .catch((e) => toast(errText(e), 'err'))
  }, [])
  useEffect(load, [load])
  if (!d) return <div className="page-loading" />

  const done = (msg: string) => {
    setOpen(null)
    toast(msg)
    load()
    void refreshLive()
  }
  const set = async (field: Field, text: string) => {
    try {
      await api('PUT', '/owner/deals', { [field]: text })
      done(text ? t`Saved. Fans can see it now.` : t`Turned off.`)
    } catch (e) {
      toast(errText(e), 'err')
    }
  }
  const stop = async (m: Match) => {
    try {
      await api('DELETE', `/owner/offers/${m.id}`)
      done(t`Stopped. Coupons fans already have still count.`)
    } catch (e) {
      toast(errText(e), 'err')
    }
  }
  const running = d.offers.map((o) => ({ ...o, m: getMatch(o.matchId) })).filter((o): o is typeof o & { m: Match } => !!o.m && statusOf(o.m, now) !== 'finished')

  return (
    <section className="gifts">
      <header className="week-head">
        <h2>{t`What will you give?`}</h2>
        <p>{d.given ? t`${d.given} coupons given, ${d.used} used at the bar.` : t`Every group gets one coupon. You scan it, and it works once.`}</p>
      </header>
      <button className={`gift${d.welcome ? ' on' : ''}`} onClick={() => setOpen('welcome')}>
        <span>
          <b>{t`Anyone who comes with the app`}</b>
          <small>{d.welcome ? t(d.welcome) : t`Off. Tap to choose a gift.`}</small>
        </span>
        <i>{d.welcome ? t`Change` : t`Add`}</i>
      </button>
      <button className={`gift${d.treat ? ' on' : ''}`} onClick={() => setOpen('treat')}>
        <span>
          <b>{t`Best score guess of the night`}</b>
          <small>{d.treat ? t(d.treat) : t`Off. Tap to choose a treat.`}</small>
        </span>
        <i>{d.treat ? t`Change` : t`Add`}</i>
      </button>
      {running.map((o) => (
        <div key={o.matchId} className="gift on">
          <span>
            <b>{matchTitle(o.m)}</b>
            <small>
              {t(o.text)}. {t`${o.taken} of ${o.total} taken`}, {relativeDay(o.m.start, now)}
            </small>
          </span>
          <button onClick={() => stop(o.m)}>{t`Stop`}</button>
        </div>
      ))}
      <button className="btn btn-beer btn-block" onClick={() => setOpen('night')}>
        {t`Fill a quiet night`}
      </button>
      {(open === 'welcome' || open === 'treat') && (
        <Sheet open onClose={() => setOpen(null)} title={open === 'welcome' ? t`A gift for app guests` : t`A treat for the best guess`}>
          <GiftPicker kind={open} onPick={(x) => set(open, x)} />
          {d[open] && (
            <button className="found-link" onClick={() => set(open, '')}>
              {t`Give nothing`}
            </button>
          )}
        </Sheet>
      )}
      {open === 'night' && <FillNight venue={venue} game={night} onClose={() => setOpen(null)} onDone={done} />}
    </section>
  )
}

function GiftPicker({ kind, onPick }: { kind: Field | 'night'; onPick: (text: string) => void }) {
  const [own, setOwn] = useState('')
  return (
    <>
      <div className="giftpicks">
        {GIFTS[kind].map((g) => (
          <button key={g} onClick={() => onPick(g)}>
            {t(g)}
          </button>
        ))}
      </div>
      <form
        className="giftown"
        onSubmit={(e) => {
          e.preventDefault()
          if (own.trim()) onPick(own.trim())
        }}
      >
        <input value={own} onChange={(e) => setOwn(e.target.value)} maxLength={60} placeholder={t`Or write your own`} aria-label={t`Or write your own`} />
        <button className="btn btn-beer" disabled={!own.trim()}>
          {t`OK`}
        </button>
      </form>
    </>
  )
}

/** Three taps: which game, which gift, how many. */
function FillNight({ venue, game, onClose, onDone }: { venue: Venue; game?: Match; onClose: () => void; onDone: (msg: string) => void }) {
  const now = useMinute()
  const list = useBroadcasts()
  const [m, setM] = useState<Match | undefined>(game)
  const [text, setText] = useState('')
  const [fans, setFans] = useState<number>()
  const [busy, setBusy] = useState(false)
  const games = list
    .filter((b) => b.venueId === venue.id && b.listing === 'venue')
    .map((b) => getMatch(b.matchId))
    .filter((x): x is Match => !!x && statusOf(x, now) === 'upcoming')
    .sort((a, b) => a.start.getTime() - b.start.getTime())
    .slice(0, 5)
  useEffect(() => {
    if (m) api<{ fans: number }>('GET', `/owner/reach/${m.id}`).then((r) => setFans(r.fans), () => undefined)
  }, [m])
  const send = async (total: number) => {
    setBusy(true)
    try {
      await api('PUT', `/owner/offers/${m!.id}`, { text, total })
      onDone(t`Your offer is live.`)
    } catch (e) {
      toast(errText(e), 'err')
      setBusy(false)
    }
  }
  return (
    <Sheet open onClose={onClose} title={!m ? t`Which game?` : !text ? t`What’s the offer?` : t`How many coupons?`}>
      {!m ? (
        games.length ? (
          <div className="picks picks-1">
            {games.map((g) => (
              <button key={g.id} className="pickbtn pickbtn-row" onClick={() => setM(g)}>
                <Sides m={g} size={24} />
                <GameDay m={g} />
              </button>
            ))}
          </div>
        ) : (
          <>
            <p>{t`First choose the games you’re showing.`}</p>
            <Link className="btn btn-beer btn-block" to="/owner" onClick={onClose}>
              {t`Choose games`}
            </Link>
          </>
        )
      ) : !text ? (
        <GiftPicker kind="night" onPick={setText} />
      ) : (
        <>
          <div className="giftpicks giftpicks-n">
            {[10, 20, 50].map((n) => (
              <button key={n} disabled={busy} onClick={() => send(n)}>
                <b>{n}</b>
              </button>
            ))}
          </div>
          <p className="muted">
            {t`One coupon per group.`} {fans ? t`${fans} fans near you follow these teams and will see it first.` : t`Fans looking for this game near you will see it.`}
          </p>
        </>
      )}
    </Sheet>
  )
}
