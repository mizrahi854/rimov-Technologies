import { createRoot } from 'react-dom/client'
import '../styles/fonts.css'
import './velora.css'
import './phone.css'
import './more.css'
import { Shell } from './Shell'

// ?still: the finished frame at once, with no motion (used by scripts/velora-shots.mjs)
if (new URLSearchParams(location.search).has('still')) document.documentElement.classList.add('still')
createRoot(document.getElementById('velora')!).render(<Shell />)
