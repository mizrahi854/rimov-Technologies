import { usePageMeta } from '../lib/meta'
import { Hero } from '../sections/landing/Hero'
import { SelectedWork } from '../sections/home/SelectedWork'
import { ServicesFolder } from '../sections/home/ServicesFolder'
import { Packages } from '../sections/home/Packages'
import { RobotConnected } from '../sections/home/RobotConnected'
import { CustomSystems } from '../sections/home/CustomSystems'
import { ProcessTimeline } from '../sections/home/ProcessTimeline'
import { AboutBadge } from '../sections/home/AboutBadge'
import { ClientStories } from '../sections/home/ClientStories'
import { Care } from '../sections/home/Care'
import { FaqGlass } from '../sections/home/FaqGlass'
import '@fontsource-variable/rubik'
import '../styles/home.css'
import '../styles/glass.css'
import '../styles/home-v2.css'
import '../styles/process-about.css'
import '../styles/home-shots.css'

/*
  Home, v2 ("Liquid Glass"): the approved hero stays; then work → services → connected systems → custom systems →
  process → about → client stories → RIMOV Care → FAQ. Contact and footer are the site-wide SaraFooter (App.tsx).
*/
export function Home() {
  usePageMeta(
    'RIMOV Technologies | סטודיו דיגיטלי לאתרים ומערכות בהתאמה אישית',
    'RIMOV Technologies – סטודיו דיגיטלי ובית תוכנה: עיצוב ופיתוח אתרים, חנויות אונליין, מערכות CRM ואוטומציות בהתאמה אישית לעסק.',
  )
  return (
    <div className="home home2">
      <Hero />
      <SelectedWork />
      <ServicesFolder />
      <Packages />
      <RobotConnected />
      <CustomSystems />
      <ProcessTimeline />
      <AboutBadge />
      <ClientStories />
      <Care />
      <FaqGlass />
    </div>
  )
}
