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
import { loadCatalog } from './state/catalog'

const root = createRoot(document.getElementById('root')!)

// The schedule has to be in place before any screen is imported.
async function start() {
  try {
    await loadCatalog()
  } catch {
    root.render(
      <main className="offline">
        <h1>No signal down here</h1>
        <p>We can’t reach the schedule. Check your connection and try again.</p>
        <button className="btn btn-beer" onClick={start}>
          Try again
        </button>
      </main>,
    )
    return
  }
  const { default: App } = await import('./App.tsx')
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
void start()
registerServiceWorker()
