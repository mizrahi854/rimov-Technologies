import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { site } from '../config/site'
import { Phone } from './Icons'

/**
 * Phone only: WhatsApp and a call, within reach of the thumb. It shows when the visitor scrolls back up (looking for
 * something) and leaves on the way down, near the contact form, while typing and while the menu is open.
 */
export function Dock() {
  const [on, setOn] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => {
    setOn(false)
    if (!matchMedia('(max-width: 760px)').matches) return
    let last = scrollY, up = 0, form = false
    const contact = document.querySelector('footer.site-footer')
    const io = new IntersectionObserver(([e]) => { form = e.isIntersecting || e.boundingClientRect.top < 0; if (form) setOn(false) })
    if (contact) io.observe(contact)
    const onScroll = () => {
      const y = scrollY, d = y - last
      last = y
      up = d < 0 ? up - d : 0
      if (d > 2 || y < innerHeight * 0.7) setOn(false)
      else if (up > 24 && !form && !document.body.classList.contains('menu-open')) setOn(true)
    }
    addEventListener('scroll', onScroll, { passive: true })
    return () => { removeEventListener('scroll', onScroll); io.disconnect() }
  }, [pathname])
  return (
    <div className="dock" data-on={on}>
      <a className="dock__wa" href={site.whatsapp} target="_blank" rel="noopener noreferrer">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20l1.2-4A8.2 8.2 0 1 1 8.300 19L4 20z" /><path d="M9 9.200c0 3 2.800 5.800 5.800 5.800l.9-1.700-2-1-.9.8a4.600 4.600 0 0 1-1.900-1.900l.8-.9-1-2L9 9.200z" /></svg>
        וואטסאפ<span className="sr-only"> (נפתח בחלון חדש)</span>
      </a>
      <a className="dock__tel" href={`tel:${site.phone.replace(/\D/g, '')}`} aria-label={`שיחה ל-${site.phone}`}><Phone /></a>
    </div>
  )
}
