import { lazy, Suspense } from 'react'
import { usePageMeta } from '../lib/meta'
import { Hero } from '../sections/landing/Hero'

const loadRest = () => import('../sections/home/HomeRest')
const HomeRest = lazy(loadRest)
// start fetching right away, in parallel with the hero, instead of after the first render
if (location.pathname === '/') void loadRest()

/*
  Home, v2 ("Liquid Glass"): the approved hero stays; then work → services → connected systems → custom systems →
  process → about → client stories → plans → FAQ. Contact and footer are the site-wide SaraFooter (App.tsx).
*/
export function Home() {
  usePageMeta(
    'רימוב | RIMOV Technologies – סטודיו דיגיטלי לאתרים ומערכות בהתאמה אישית',
    'רימוב (RIMOV Technologies) – סטודיו דיגיטלי ובית תוכנה: עיצוב ופיתוח אתרים, חנויות אונליין, מערכות CRM ואוטומציות בהתאמה אישית לעסק.',
  )
  return (
    <div className="home home2">
      <Hero />
      <Suspense fallback={<div data-pending style={{ minHeight: '300vh' }} />}><HomeRest /></Suspense>
    </div>
  )
}
