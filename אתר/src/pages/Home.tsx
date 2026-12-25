import { Suspense } from 'react'
import { page } from '../lib/page'
import { usePageMeta } from '../lib/meta'
import { Lap } from '../components/Lap'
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
    'רימוב טכנולוגיה (RIMOV Technologies) | בניית אתרים, אפליקציות ומערכות CRM',
    'רימוב טכנולוגיה (RIMOV Technologies) היא סטודיו דיגיטלי ובית תוכנה: בניית אתרים וחנויות אינטרנטיות, מערכות CRM, אפליקציות ומערכות לקביעת תורים לעסקים.',
  )
  return (
    <div className="home home2">
      <Lap exit="sheet"><Hero /></Lap>
      <Suspense fallback={<div data-pending style={{ minHeight: '300vh' }} />}><HomeRest /></Suspense>
    </div>
  )
}
