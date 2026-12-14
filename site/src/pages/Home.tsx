import { usePageMeta } from '../lib/meta'
import { Hero } from '../sections/landing/Hero'
import { Build } from '../sections/landing/Build'
import { Work } from '../sections/landing/Work'
import { Services } from '../sections/landing/Services'
import { Compare } from '../sections/landing/Compare'
import { Crm } from '../sections/landing/Crm'
import { Story } from '../sections/landing/Story'
import { RobotSystems } from '../sections/shared/RobotSystems'
import { TLink } from '../components/Transition'
import { ArrowUpLeft } from '../components/Icons'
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
      <RobotSystems
        short
        linkBase="/systems"
        heading={<h2 className="duo" id="rs-title"><span>ומאחורי הקלעים,</span><strong>מערכת שמנהלת את העסק.</strong></h2>}
      >
        <div className="rs-bridge">
          <h3>מה קורה כשהלידים, התורים והתשלומים מתחברים?</h3>
          <p>אנחנו בונים מערכות לפי הדרך שבה העסק שלכם עובד. תראו איך פנייה חדשה הופכת להצעת מחיר, איך היומן מתעדכן ואיך הגבייה נכנסת לתמונה.</p>
          <TLink to="/systems" className="pill pill--orange">לראות את המערכות בפעולה<span className="pill__dot"><ArrowUpLeft /></span></TLink>
        </div>
      </RobotSystems>
      <Compare />
      <Crm />
      <Story />
      <Faq />
    </div>
  )
}
