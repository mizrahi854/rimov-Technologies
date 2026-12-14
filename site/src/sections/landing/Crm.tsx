import { LiveDemo } from '../../components/LiveDemo'
import { TLink } from '../../components/Transition'
import { ArrowUpLeft } from '../../components/Icons'

export function Crm() {
  return (
    <section className="lc" id="crm" aria-labelledby="crm-title">
      <div className="lc__panel on-dark">
        <header className="hhead">
          <h2 className="duo" id="crm-title" data-rv="title"><span>ומה קורה עם הפניות?</span><strong>נכנסות למערכת.</strong></h2>
          <p data-rv="text">זו מערכת דמו שבנינו למשרד רואי חשבון. לחצו בתוכה ותסתובבו.</p>
          <div data-rv="text">
            <TLink to="/systems" className="pill pill--orange">למערכות שלנו<span className="pill__dot"><ArrowUpLeft /></span></TLink>
          </div>
        </header>
        <div className="lc__demo"><LiveDemo /></div>
      </div>
    </section>
  )
}
