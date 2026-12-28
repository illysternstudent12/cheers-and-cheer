import { useEffect, useState } from 'react'
import { t } from '../lib/i18n'
import { DEMO, PREVIEW } from '../api/client'

interface InstallEvent extends Event {
  prompt(): Promise<void>
}
let saved: InstallEvent | null = null
const subs = new Set<() => void>()
// Chrome fires this once, early, so catch it at module load.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  saved = e as InstallEvent
  subs.forEach((s) => s())
})

const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1)

export function InstallCard() {
  const [, bump] = useState(0)
  useEffect(() => {
    const f = () => bump((n) => n + 1)
    subs.add(f)
    window.addEventListener('appinstalled', f)
    return () => {
      subs.delete(f)
      window.removeEventListener('appinstalled', f)
    }
  }, [])
  if (PREVIEW || DEMO || installed() || (!saved && !isIos)) return null
  return (
    <section className="install wrap">
      <div>
        <h2>{t`Keep it on your home screen`}</h2>
        <p>{saved ? t`Opens like any other app, and your tickets work without signal.` : t`Tap Share in Safari, then “Add to Home Screen”.`}</p>
      </div>
      {saved && (
        <button
          className="btn btn-dark"
          onClick={async () => {
            await saved?.prompt()
            saved = null
            bump((n) => n + 1)
          }}
        >{t`Install`}</button>
      )}
    </section>
  )
}

export function registerServiceWorker() {
  if (!import.meta.env.PROD || PREVIEW || DEMO || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => void startOffline().catch(() => undefined))
}

/** The files of the very first visit load before the service worker can store them, so hand them over. */
async function startOffline() {
  await navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js')
  await navigator.serviceWorker.ready
  const files = performance.getEntriesByType('resource').map((r) => r.name)
  const ours = files.filter((f) => f.startsWith(location.origin) && f.includes('/assets/'))
  const cache = await caches.open('cheers-v3') // the same name as in public/sw.js
  await Promise.all(ours.map(async (f) => (await cache.match(f)) || cache.add(f)))
}
