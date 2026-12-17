import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { actions, OFFICE } from './data'
import { Dialog, Ico, Toast } from './ui'
import { Overview } from './screens/Overview'
import { Clients } from './screens/Clients'
import { ClientFile } from './screens/ClientFile'
import { Documents } from './screens/Documents'
import { Tasks } from './screens/Tasks'
import './demo.css'

/*
  Accounting-office demo (fictional office "לוטם"). Built from the four supplied screens as
  real components over one shared in-memory store. No server, no messages, no uploads.
*/

const NAV = [
  { to: '/demo', end: true, t: 'סקירה כללית', i: 'home' },
  { to: '/demo/clients', t: 'לקוחות', i: 'users' },
  { to: '/demo/documents', t: 'מסמכים', i: 'file' },
  { to: '/demo/tasks', t: 'משימות', i: 'check' },
]
const OFF = [{ t: 'חיובים', i: 'card' }, { t: 'צוות', i: 'team' }]

function OfficeMark() {
  return (
    <svg className="dm-brand__mark" viewBox="0 0 44 32" aria-hidden="true">
      <path d="M4 26C9 11 21 4 40 4c-3 15-14 24-30 24" fill="#df4f11" />
      <path d="M4 26C13 22 21 15 27 9" fill="none" stroke="#a93300" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  )
}

export default function DemoApp() {
  const { pathname } = useLocation()
  const [info, setInfo] = useState(false)
  const [menu, setMenu] = useState(false)

  useEffect(() => {
    document.title = 'מערכת דמו למשרד רואי חשבון | RIMOV Technologies'
    document.documentElement.classList.add('is-demo')
    return () => document.documentElement.classList.remove('is-demo')
  }, [])
  useEffect(() => { setMenu(false) }, [pathname])

  const onClients = pathname.startsWith('/demo/clients')
  return (
    <div className="dm" dir="rtl" data-lenis-prevent>
      <div className="dm-bg" aria-hidden="true"><i /><i /><i /><i /><i /></div>

      <aside className={`dm-side glass${menu ? ' is-open' : ''}`} aria-label="ניווט במערכת">
        <div className="dm-brand">
          <span className="dm-brand__row"><OfficeMark /><b>{OFFICE.name}</b></span>
          <small>{OFFICE.sub}</small>
        </div>
        <button type="button" className="dm-side__toggle dm-icobtn" aria-expanded={menu} aria-controls="dm-nav" aria-label={menu ? 'סגירת התפריט' : 'פתיחת התפריט'} onClick={() => setMenu((v) => !v)}><Ico n={menu ? 'x' : 'menu'} s={22} /></button>
        <nav className="dm-nav" id="dm-nav">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `dm-nav__a${isActive || (n.to === '/demo/clients' && onClients) ? ' is-on' : ''}`}>
              <Ico n={n.i} s={24} /><span>{n.t}</span>
            </NavLink>
          ))}
          {OFF.map((n) => (
            <button key={n.t} type="button" className="dm-nav__a is-off" onClick={() => actions.toast(`מסך ה${n.t} לא כלול בדמו הזה`)}>
              <Ico n={n.i} s={24} /><span>{n.t}</span><em>לא בדמו</em>
            </button>
          ))}
          <span className="dm-nav__sep" aria-hidden="true" />
          <button type="button" className="dm-nav__a is-off" onClick={() => actions.toast('ההגדרות לא כלולות בדמו הזה')}><Ico n="gear" s={24} /><span>הגדרות</span><em>לא בדמו</em></button>
        </nav>
        <div className="dm-side__foot">
          <Link to="/#systems" className="dm-back"><Ico n="arrowR" s={18} />חזרה לאתר RIMOV</Link>
          <button type="button" className="dm-demo-btn" onClick={() => setInfo(true)}><Ico n="db" s={22} />נתוני הדגמה</button>
        </div>
      </aside>

      <Routes>
        <Route index element={<Overview />} />
        <Route path="clients" element={<Clients />} />
        <Route path="clients/:id" element={<ClientFile />} />
        <Route path="documents" element={<Documents />} />
        <Route path="tasks" element={<Tasks />} />
        <Route path="*" element={<Overview />} />
      </Routes>

      {info && (
        <Dialog title="נתוני הדגמה" onClose={() => setInfo(false)}>
          <div className="dm-form">
            <p>מערכת דמו למשרד רואי חשבון · כל הנתונים להמחשה בלבד.</p>
            <p className="dm-form__note">המשרד, הלקוחות והאנשים בדמו בדויים. השינויים שתעשו נשמרים רק בעמוד הזה ונמחקים ברענון. שום הודעה, מסמך או מידע לא נשלחים לשום מקום.</p>
            <div className="dm-form__acts">
              <button type="button" className="dm-btn dm-btn--ghost" onClick={() => { actions.reset(); setInfo(false) }}>איפוס הנתונים</button>
              <button type="button" className="dm-btn dm-btn--lime" onClick={() => setInfo(false)}>הבנתי</button>
            </div>
          </div>
        </Dialog>
      )}
      <Toast />
    </div>
  )
}
