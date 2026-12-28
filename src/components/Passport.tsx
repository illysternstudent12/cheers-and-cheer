import { useEffect, useState } from 'react'
import { api, type Passport as Data } from '../api/client'
import { t } from '../lib/i18n'
import { bestRoar } from '../lib/roars'

/** Beer-mat stamps for what you actually did. Nothing is awarded for opening the app. */
export function Passport() {
  const [p, setP] = useState<Data | null>(null)
  useEffect(() => {
    api<Data>('GET', '/me/passport').then(setP).catch(() => undefined)
  }, [])
  if (!p) return null
  const roar = bestRoar()
  const mats = [
    { name: t`First round`, how: t`Check in at a bar`, n: p.nights, need: 1 },
    { name: t`Eyewitness`, how: t`Report from inside a bar`, n: p.checks, need: 1 },
    { name: t`Playmaker`, how: t`Ask a bar to put a game on`, n: p.requests, need: 1 },
    { name: t`Captain`, how: t`Host a watch party`, n: p.hosted, need: 1 },
    { name: t`Regular`, how: t`Watch at 3 different bars`, n: p.bars, need: 3 },
    { name: t`Loud one`, how: t`Roar past 80`, n: roar, need: 80 },
  ]
  const got = mats.filter((m) => m.n >= m.need).length
  return (
    <section className="passport">
      <h2>{t`Fan passport`}{' '}<small>{t`${got} of ${mats.length} mats`}</small>
      </h2>
      <ul>
        {mats.map((m) => (
          <li key={m.name} className={m.n >= m.need ? 'got' : ''}>
            <b>{m.name}</b>
            <small>{m.n >= m.need ? t`Earned` : m.need > 1 ? `${m.how} (${m.n}/${m.need})` : m.how}</small>
          </li>
        ))}
      </ul>
    </section>
  )
}
