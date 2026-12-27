import { ArrowLeft } from 'lucide-react'
import { ME } from '../data'
import { Face, N, nav, Symbol } from '../ui'

/** A picture of a sign-in page: the fields are fixed, nothing is typed or sent. */
export function Login() {
  return (
    <div className="v-login">
      <section className="v-card v-card--deep" data-card><div className="v-brand"><Symbol size={26} /><b dir="ltr">VELORA</b></div><div className="v-login__mark" aria-hidden="true"><Symbol size={560} /></div><p>כל הלקוחות,<br />העסקאות והיומן<br />במקום אחד.</p></section>
      <form onSubmit={(e) => { e.preventDefault(); nav('home') }}>
        <h1><span data-title>טוב לראות אותך</span></h1><p data-sub>כניסה למרחב העבודה של הצוות</p>
        <div className="v-login__me" data-row><Face src={ME.pic} name="" size={64} /><div><b>{ME.name}</b><small>{ME.role}</small></div></div>
        <label data-row>אימייל<input readOnly dir="ltr" value="noa@velora.example" className="v-sec" /></label>
        <label data-row>סיסמה<input readOnly dir="ltr" value="••••••••••" /></label>
        <button className="v-btn v-btn--ink" data-row>כניסה<ArrowLeft size={19} strokeWidth={1.5} /></button>
        <p className="v-login__by" data-sub><N>Velora Workspace</N></p>
      </form>
    </div>
  )
}
