import { usePageMeta } from '../lib/meta'
import { HeroStage } from '../sections/home/HeroStage'
import { SaraWork } from '../sections/sara/SaraWork'
import { FoccusFeatures } from '../sections/foccus/FoccusFeatures'
import { CrmShowcase, Connected, Offer } from '../sections/crm/Ottorize'
import { Process } from '../sections/home/Process'
import { About } from '../sections/home/About'
import { Reasons } from '../sections/home/Reasons'
import { Faq } from '../components/Faq'

export function Home() {
  usePageMeta(
    'RIMOV Technologies | אתרים, חנויות ומערכות CRM בהתאמה אישית',
    'רימוב טכנולוגיות – עיצוב ופיתוח אתרי תדמית, דפי נחיתה, חנויות אונליין ומערכות CRM מותאמות לעסקים.',
  )
  return (
    <>
      <HeroStage />
      <SaraWork />
      <FoccusFeatures />
      <CrmShowcase />
      <Connected />
      <Offer />
      <Process />
      <About />
      <Reasons />
      <Faq />
    </>
  )
}
