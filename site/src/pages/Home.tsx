import { usePageMeta } from '../lib/meta'
import { Hero } from '../sections/landing/Hero'
import { Build } from '../sections/landing/Build'
import { Work } from '../sections/landing/Work'
import { Services } from '../sections/landing/Services'
import { Compare } from '../sections/landing/Compare'
import { Crm } from '../sections/landing/Crm'
import { Story } from '../sections/landing/Story'
import { Faq } from '../components/Faq'
import '@fontsource-variable/rubik'
import '../styles/home.css'

export function Home() {
  usePageMeta(
    'RIMOV Technologies | אתרים, חנויות ומערכות CRM בהתאמה אישית',
    'רימוב טכנולוגיות – עיצוב ופיתוח אתרי תדמית, דפי נחיתה, חנויות אונליין ומערכות CRM מותאמות לעסקים.',
  )
  return (
    <div className="home">
      <Hero />
      <Build />
      <Work />
      <Services />
      <Compare />
      <Crm />
      <Story />
      <Faq />
    </div>
  )
}
