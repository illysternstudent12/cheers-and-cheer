import { PartnerBadge } from '../components/Badges'
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AskBar } from '../components/AskBar'
import { ProofPint, proofLine } from '../components/Proof'
import { REAL, getCity } from '../data/demo'
import { ask } from '../lib/ask'
import { matchTitle, statusOf } from '../lib/match'
import { useOrigin } from '../lib/origin'
import { fmtTime, relativeDay, useMinute } from '../lib/time'
import { fmtKm } from '../lib/venues'
import { useBroadcasts, withLeads } from '../state/live'
import { LANG, t } from '../lib/i18n'
import { usePrefs } from '../state/prefs'

export const EXAMPLES = LANG === 'he'
  ? ['מכבי הערב, אנחנו 4', 'פרמייר ליג ליד פלורנטין', 'יורוליג הערב', 'ברצלונה בסוף השבוע']
  : REAL
  ? ['Maccabi tonight, 4 of us', 'Premier League near Florentin', 'יורוליג הערב', 'Barcelona this weekend']
  : ['Maccabi tonight, sound on, 4 of us', 'El Clásico near Florentin, not expensive', 'כדורסל עכשיו, מקום רועש', 'Quiet place for the Champions League']

export function AskPage() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const { city, favTeams } = usePrefs()
  const origin = useOrigin()
  const listed = useBroadcasts()
  const list = useMemo(() => withLeads(listed), [listed])
  const now = useMinute()
  const a = useMemo(
    () => (q ? ask(q, { city, origin, list, now, favTeams }, params.get('m') ?? undefined) : null),
    [q, city, origin.lat, origin.lng, list, now, favTeams, params], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const go = (next: string) => setParams({ q: next })
  const m = a?.match
  const [best, ...rest] = a?.picks ?? []

  return (
    <div className="askpage">
      <section className="beer beer-short">
        <div className="wrap">
          <h1>{t`Ask for a game`}</h1>
          <AskBar value={q} onAsk={go} autoFocus={!q} />
          {a && a.heard.length > 0 && (
            <p className="heard">{t`We heard:`}{' '}
              {a.heard.map((h) => (
                <span key={h} dir="auto">
                  {h}
                </span>
              ))}
            </p>
          )}
          {a && a.heard.length === 0 && <p className="heard">{t`We didn’t catch a game in that, so here’s the biggest one coming up.`}</p>}
        </div>
      </section>

      <div className="wrap asked">
        {!q && (
          <ul className="examples">
            {EXAMPLES.map((e) => (
              <li key={e}>
                <button onClick={() => go(e)} dir="auto">
                  {e}
                </button>
              </li>
            ))}
          </ul>
        )}
        {a && !m && <p className="nothing">{t`Nothing on the schedule fits that. Try another team or another day.`}</p>}
        {m && !best && (
          <p className="nothing">{t`No bar in ${getCity(city).name} is showing ${matchTitle(m)} yet.`}{' '}<Link to={`/match/${m.id}#put-it-on`}>{t`Ask one to put it on.`}</Link>
          </p>
        )}
        {m && best && (
          <>
            {a!.otherDay && <p className="other-day">{t`Nothing fits that day. This is the next one.`}</p>}
            <h2 className="asked-game">
              <Link to={`/match/${m.id}`}>{matchTitle(m)}</Link>
              <small>{statusOf(m, now) === 'live' ? t`On now` : t`${relativeDay(m.start, now)} at ${fmtTime(m.start)}`}</small>
            </h2>
            <article className="answer">
              <ProofPint b={best.b} size={150} />
              <div>
                <p className="answer-lead">{best.b.lead ? best.b.partner ? t`Not on their screens yet. Ask` : t`Nobody has confirmed a bar yet. Start with` : t`Go to`}</p>
                <h3>{best.venue.name}</h3>
                <PartnerBadge venueId={best.venue.id} />
                <p className="answer-meta">{t`${t(best.venue.area)}, ${fmtKm(best.km)} from ${origin.gps ? t`you` : t`the centre`}. ${proofLine(best.b)}.`}</p>
                <ul className="reasons">
                  {best.reasons.map((r) => (
                    <li key={r.text} className={r.ok ? 'ok' : 'no'}>
                      {r.text}
                    </li>
                  ))}
                </ul>
                <div className="answer-actions">
                  {!best.b.partner && best.venue.phone && (
                    <a className="btn btn-ghost" href={`tel:${best.venue.phone.replace(/[^+\d]/g, '')}`}>{t`Call them`}</a>
                  )}
                  {best.b.tablesLeft > 0 && (
                    <Link className="btn btn-beer" to={`/venue/${best.venue.id}?match=${m.id}&book=1`}>{t`Reserve a table`}</Link>
                  )}
                  <Link className={`btn ${best.b.tablesLeft > 0 ? 'btn-ghost' : 'btn-beer'}`} to={`/venue/${best.venue.id}?match=${m.id}`}>{t`See the bar`}</Link>
                </div>
              </div>
            </article>
            {rest.length > 0 && (
              <>
                <h2 className="sub">{t`Next best`}</h2>
                <ul className="barlist">
                  {rest.map((p) => (
                    <li key={p.venue.id}>
                      <Link to={`/venue/${p.venue.id}?match=${m.id}`}>
                        <ProofPint b={p.b} size={58} />
                        <span>
                          <b>{p.venue.name}</b>
                          <small>
                            {t(p.venue.area)}, {fmtKm(p.km)}
                          </small>
                          <small>{p.reasons.slice(0, 2).map((r) => r.text).join(', ') || proofLine(p.b)}</small>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {a!.others.length > 0 && (
              <>
                <h2 className="sub">{t`Meant another game?`}</h2>
                <div className="alts">
                  {a!.others.map((o) => (
                    <button key={o.id} onClick={() => setParams({ q, m: o.id })}>
                      {matchTitle(o)}
                      <small>{statusOf(o, now) === 'live' ? t`on now` : `${relativeDay(o.start, now)} ${fmtTime(o.start)}`}</small>
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}
