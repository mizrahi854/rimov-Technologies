import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { startSmoothScroll } from './lib/smooth'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource/heebo/400.css'
import '@fontsource/heebo/500.css'
import '@fontsource/heebo/700.css'
import '@fontsource/heebo/800.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/800.css'
import '@fontsource/michroma/400.css'
import '@fontsource/comfortaa/latin-400.css'
import '@fontsource/comfortaa/latin-700.css'
import '@fontsource/heebo/300.css'
import '@fontsource/plus-jakarta-sans/latin-400.css'
import '@fontsource/plus-jakarta-sans/latin-500.css'
import '@fontsource/plus-jakarta-sans/latin-600.css'
import '@fontsource/plus-jakarta-sans/latin-700.css'
import './styles/base.css'
import './styles/chrome.css'
import './styles/stage.css'
import './styles/sections.css'
import './styles/process.css'
import './styles/crm.css'
import './styles/sara.css'
import './styles/foccus.css'
import './styles/pages.css'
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
