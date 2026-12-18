import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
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
import { App } from './App'

if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
startSmoothScroll()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
