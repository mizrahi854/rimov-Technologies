import { usePageMeta } from '../lib/meta'
import { Hero } from '../sections/landing/Hero'
import { SelectedWork } from '../sections/home/SelectedWork'
import { ServicesAccordion } from '../sections/home/ServicesAccordion'
import { RobotConnected } from '../sections/home/RobotConnected'
import { CustomSystems } from '../sections/home/CustomSystems'
import { ProcessTimeline } from '../sections/home/ProcessTimeline'
import { AboutBadge } from '../sections/home/AboutBadge'
import { ClientStories } from '../sections/home/ClientStories'
import { Plans } from '../sections/home/Plans'
import { LiquidFilter } from '../components/LiquidCta'
import { FaqGlass } from '../sections/home/FaqGlass'
import '@fontsource-variable/rubik'
import '../styles/home.css'
import '../styles/glass.css'
import '../styles/home-v2.css'
import '../styles/process-about.css'
import '../styles/home-shots.css'
import '../styles/home-final.css'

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
      <LiquidFilter />
      <Hero />
      <SelectedWork />
      <ServicesAccordion />
      <RobotConnected />
      <CustomSystems />
      <ProcessTimeline />
      <AboutBadge />
      <ClientStories />
      <Plans />
      <FaqGlass />
    </div>
  )
}
