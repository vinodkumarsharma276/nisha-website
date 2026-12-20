import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { initMotion } from './lib/motion'
import { initAnalytics } from './lib/analytics'
import { legacyHashToPath } from './lib/legacyUrl'

initMotion()

// Old hash URLs (/#/blog) and public/404.html's redirect for not-yet-built pages both land
// here as `/#/<path>`; turn them into the real path before the router starts (and if an old
// link is opened while the site is already loaded).
function redirectLegacyHash() {
  const path = legacyHashToPath(window.location.hash, window.location.search)
  if (!path) return false
  window.history.replaceState(null, '', path)
  return true
}
redirectLegacyHash()
window.addEventListener('hashchange', () => {
  // BrowserRouter listens for popstate, so this makes it render the new path.
  if (redirectLegacyHash()) window.dispatchEvent(new PopStateEvent('popstate'))
})

initAnalytics()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
