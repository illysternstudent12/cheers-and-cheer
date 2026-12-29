import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import { Crest } from '../../components/Crest'
import { errText, toast } from '../../components/Social'
import { getMatch, getTeam } from '../../data/demo'
import { t } from '../../lib/i18n'
import { matchTitle, statusOf } from '../../lib/match'
import { fmtTime, relativeDay, useMinute } from '../../lib/time'
import { useLive } from '../../state/live'
import type { Venue } from '../../types'

interface FansData {
  regulars: { name: string; visits: number; people: number; last: string }[]
  teams: { id: string; n: number }[]
  ratings: [great: number, fine: number, notGood: number]
}

/** Who comes, who they cheer for, what they said, and what they wish was on. */
export function Fans({ venue }: { venue: Venue }) {
  const now = useMinute()
  const live = useLive()
  const [d, setD] = useState<FansData | null>(null)
  useEffect(() => {
    api<FansData>('GET', '/owner/fans').then(setD, (e) => toast(errText(e), 'err'))
  }, [])
  if (!d) return <div className="page-loading" />
  const said = d.ratings.reduce((a, b) => a + b, 0)
  const top = Math.max(1, ...d.teams.map((x) => x.n))
  const asked = live.requests
    .filter((r) => r.venueId === venue.id)
    .map((r) => ({ m: getMatch(r.matchId), guests: r.guests }))
    .filter((r) => r.m && statusOf(r.m, now) === 'upcoming')
    .sort((a, b) => b.guests - a.guests)
    .slice(0, 5)
  return (
    <section className="dash">
      <article className="dash-card">
        <h2>{t`How was it?`}</h2>
        {said ? (
          <>
            <p className="dash-big">
              <b>{Math.round((d.ratings[0] / said) * 100)}%</b> {t`said the night was great`}
            </p>
            <ul className="dash-bars">
              {[t`Great`, t`Fine`, t`Not good`].map((label, i) => (
                <li key={label}>
                  <span>{label}</span>
                  <i style={{ inlineSize: `${(d.ratings[i] / said) * 100}%` }} />
                  <b>{d.ratings[i]}</b>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="dash-none">{t`Guests you scan in are asked after the game. Their answers show here.`}</p>
        )}
      </article>
      <article className="dash-card">
        <h2>{t`Who they cheer for here`}</h2>
        {d.teams.length ? (
          <ul className="dash-bars">
            {d.teams.map((x) => {
              const team = getTeam(x.id)
              return (
                team && (
                  <li key={x.id}>
                    <span>
                      <Crest team={team} size={24} /> {team.name}
                    </span>
                    <i style={{ inlineSize: `${(x.n / top) * 100}%` }} />
                    <b>{x.n}</b>
                  </li>
                )
              )
            })}
          </ul>
        ) : (
          <p className="dash-none">{t`Shows up once fans pick a side on their way to you.`}</p>
        )}
      </article>
      <article className="dash-card">
        <h2>{t`Your regulars`}</h2>
        {d.regulars.length ? (
          <ul className="dash-people">
            {d.regulars.map((r, i) => (
              <li key={i}>
                <i aria-hidden="true">{r.name[0]}</i>
                <span>
                  <b>{r.name}</b>
                  <small>{t`Last here ${relativeDay(new Date(r.last), now).toLowerCase()}`}</small>
                </span>
                <em>{r.visits === 1 ? t`1 visit` : t`${r.visits} visits`}</em>
              </li>
            ))}
          </ul>
        ) : (
          <p className="dash-none">{t`Fans who come back show here.`}</p>
        )}
      </article>
      <article className="dash-card dash-next">
        <h2>{t`Games they asked for`}</h2>
        {asked.length ? (
          <ul>
            {asked.map(({ m, guests }) => (
              <li key={m!.id}>
                <b>{matchTitle(m!)}</b>
                <span>
                  {relativeDay(m!.start, now)}, {fmtTime(m!.start)}
                  <b>{t`${guests} want it`}</b>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="dash-none">{t`No requests waiting.`}</p>
        )}
      </article>
    </section>
  )
}
