import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './styles/bar.css'
import './styles/venues.css'
import './styles/social.css'
import './styles/owner.css'
import './styles/controls.css'
import './styles/header.css'
import './styles/app.css'
import { registerServiceWorker } from './components/Install'
import { t } from './lib/i18n'
import { loadLanguage } from './lib/lang'
import { loadCatalog } from './state/catalog'

const root = createRoot(document.getElementById('root')!)

// The schedule has to be in place before any screen is imported.
async function start() {
  await loadLanguage()
  let App
  try {
    await loadCatalog()
    App = (await import('./App.tsx')).default
  } catch {
    root.render(
      <main className="offline">
        <h1>{t`No signal down here`}</h1>
        <p>{t`We can’t reach the schedule. Check your connection and try again.`}</p>
        <button className="btn btn-beer" onClick={start}>
          {t`Try again`}
        </button>
      </main>,
    )
    return
  }
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
// A page left open while a new version went out asks for files that are gone: load the new one.
window.addEventListener('vite:preloadError', (e) => {
  const last = Number(sessionStorage.getItem('cc-reloaded') ?? 0)
  if (Date.now() - last < 20_000) return
  sessionStorage.setItem('cc-reloaded', String(Date.now()))
  e.preventDefault()
  location.reload()
})
void start()
registerServiceWorker()
