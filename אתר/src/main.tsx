import { StrictMode, useEffect } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { startSmoothScroll } from './lib/smooth'
import { BrowserRouter } from 'react-router-dom'
import './styles/fonts.css'
import './styles/base.css'
import './styles/chrome.css'
import './styles/stage.css'
import './styles/sections.css'
import './styles/crm.css'
import './styles/sara.css'
import './styles/pages.css'
import './styles/a11y.css'
import './styles/mobile.css'
import { App, preloadRoute } from './App'

if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
startSmoothScroll()

/** Uncovers the page (public/rimov-boot.js) once it is live and its entrance animation has set its first frame. */
function Uncover() {
  useEffect(() => {
    requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove('rv-boot', 'rv-boot--top')))
  }, [])
  return null
}

/*
  The page arrives as HTML, written at build time from these same components. The code of this address is loaded first, so
  there is no blank screen on the way. Then React takes over the HTML that is already there. The home page is the
  exception: its opening screen and its layouts depend on the visitor's screen, so there React replaces the HTML in one step.
*/
const root = document.getElementById('root')!
const app = (
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
    <Uncover />
  </StrictMode>
)
void preloadRoute(location.pathname).catch(() => {}).then(() => {
  // the 404 page is one file for every unknown address, so its HTML was not written for this one (it has no canonical)
  const written = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href
  if (location.pathname === '/' || !root.firstElementChild || !written || new URL(written).pathname !== location.pathname) createRoot(root).render(app)
  // 419: a part of the page that is only drawn in the browser, as planned (Suspense). Anything else is a real mismatch.
  else hydrateRoot(root, app, { onRecoverableError: (e) => { if (!/419|Suspense/.test(String(e))) console.error(e) } })
})
