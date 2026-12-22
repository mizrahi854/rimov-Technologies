import { Suspense } from 'react'
import { page } from '../lib/page'
import { usePageMeta } from '../lib/meta'
import { Hero } from '../sections/landing/Hero'

const loadRest = () => import('../sections/home/HomeRest')
export const HomeRest = page(loadRest)
// start fetching right away, in parallel with the hero, instead of after the first render
if (typeof location !== 'undefined' && location.pathname === '/') void loadRest()

/*
  Home, v2 ("Liquid Glass"): the approved hero stays; then work → services → connected systems → custom systems →
  process → about → client stories → plans → FAQ. Contact and footer are the site-wide SaraFooter (App.tsx).
*/
export function Home() {
  usePageMeta(
    'רימוב טכנולוגיות | RIMOV Technologies – בניית אתרים ומערכות לעסקים',
    'רימוב טכנולוגיות (RIMOV Technologies) היא סטודיו דיגיטלי ובית תוכנה: בניית אתרים לעסקים, מערכות CRM, אפליקציות ואוטומציות בהתאמה אישית.',
  )
  return (
    <div className="home home2">
      <Hero />
      <Suspense fallback={<div data-pending style={{ minHeight: '300vh' }} />}><HomeRest /></Suspense>
    </div>
  )
}
