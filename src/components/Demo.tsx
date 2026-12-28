import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { DEMO, api } from '../api/client'
import { DEMO_BAR, DEMO_FAN, DEMO_PASSWORD, demoOwner } from '../lib/demo'
import { t } from '../lib/i18n'
import { useSession } from '../state/session'

/** In the demo everyone is already someone: a fan, or with one tap, a bar. */
export function useDemoSides() {
  const { login } = useSession()
  const nav = useNavigate()
  return {
    asFan: async (to = '/') => {
      await login(DEMO_FAN.email, DEMO_FAN.password)
      nav(to)
    },
    asBar: async (venueId = DEMO_BAR, to = '/owner') => {
      await login(demoOwner(venueId), DEMO_PASSWORD)
      nav(to)
    },
  }
}

export function DemoSwitch() {
  const { user, ready, login } = useSession()
  const { asFan, asBar } = useDemoSides()
  const { pathname } = useLocation()
  const [busy, setBusy] = useState(false)
  const entering = useRef(false)
  useEffect(() => {
    if (!ready || user || entering.current) return
    entering.current = true
    void login(DEMO_FAN.email, DEMO_FAN.password).finally(() => (entering.current = false))
  }, [ready, user, login, pathname])
  const bar = user?.role === 'venue'
  const go = async () => {
    setBusy(true)
    await (bar ? asFan() : asBar()).finally(() => setBusy(false))
  }
  return (
    <button className="demo-switch" onClick={go} disabled={busy || !user}>
      {bar ? t`Be a fan` : t`Be the bar`}
    </button>
  )
}

/** On a coupon in the demo: play the bar's part and scan it. */
export function DemoScan({ venueId, code }: { venueId: string; code: string }) {
  const { asBar } = useDemoSides()
  if (!DEMO) return null
  return (
    <button className="btn btn-beer btn-block" onClick={() => void asBar(venueId, `/checkin/${code}`)}>
      {t`Scan it as the bar`}
    </button>
  )
}

/** Clears everything done in the demo, so it can be shown again. */
export async function restartDemo() {
  await api('POST', '/demo/restart')
  location.assign(import.meta.env.BASE_URL)
}
