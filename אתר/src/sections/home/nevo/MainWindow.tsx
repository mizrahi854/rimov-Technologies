import { AppLogo, Av, Chk, Ic, MONTHS, NevoMark, Num, REVENUE, revPath, revX, revY, type Face, type IconName } from './ui'

const NAV: [IconName, string, string?][] = [['grid', 'סקירה כללית', 'dash'], ['users', 'לקוחות'], ['funnel', 'לידים'], ['stack', 'עסקאות', 'deals'], ['layers', 'פרויקטים'], ['check', 'משימות'], ['calendar', 'יומן'], ['doc', 'מסמכים'], ['bolt', 'אוטומציות', 'auto'], ['bars', 'דוחות'], ['gear', 'הגדרות']]
const GANTT: { t: string; f: Face[]; r: number; w: number; c: string }[] = [
  { t: 'הטמעת מערכת CRM', f: ['daniel', 'michal', 'ofir'], r: 26, w: 62, c: 'blue' },
  { t: 'פרויקט אתר חדש', f: ['michal', 'daniel'], r: 4, w: 58, c: 'green' },
  { t: 'שדרוג תהליכי מכירה', f: ['ofir', 'me', 'daniel'], r: 12, w: 72, c: 'violet' },
]
const ACTIVITY: { id?: string; t: string; n: string; f: Face; h: string; c: string }[] = [
  { id: 'lead', t: 'התקבל ליד חדש', n: 'נועה רז', f: 'noa', h: 'עכשיו', c: 'blue' },
  { t: 'עסקה נסגרה', n: 'מיכל אברהם', f: 'michal', h: '15:20', c: 'green' },
  { t: 'פגישה נקבעה', n: 'אופיר שקד', f: 'ofir', h: '11:40', c: 'violet' },
  { t: 'הצעה אושרה', n: 'דניאל לוי', f: 'daniel', h: '10:05', c: 'orange' },
]
const TEAM: [string, Face, number, string][] = [['דניאל לוי', 'daniel', 92, 'blue'], ['מיכל אברהם', 'michal', 86, 'green'], ['אופיר שקד', 'ofir', 79, 'violet']]
const BARS = [28, 42, 56, 66, 82, 100]

export type Deal = { id?: string; n: string; s: string; v: string }
const COLS: { t: string; n: string; c: string; deals: Deal[] }[] = [
  { t: 'לידים חדשים', n: 'c1', c: 'blue', deals: [{ id: 'nexus', n: 'קבוצת נקסוס', s: 'הטמעת CRM', v: '65,000' }, { n: 'אלפא מדיה', s: 'פיתוח אתר', v: '38,000' }, { n: 'מרין מערכות', s: 'רישיון שנתי', v: '28,000' }] },
  { t: 'בדיקת היתכנות', n: 'c2', c: 'violet', deals: [{ n: 'רונית כץ', s: 'הטמעת מערכות', v: '82,000' }, { n: 'גלוב׳ טק', s: 'ייעוץ אסטרטגי', v: '50,000' }] },
  { t: 'הצעת מחיר', n: '8', c: 'orange', deals: [{ n: 'דוד שחר', s: 'רישוי תוכנה מורחב', v: '45,000' }, { n: 'אורן פתרונות', s: 'פיתוח מותאם', v: '95,000' }] },
  { t: 'משא ומתן', n: '4', c: 'ink', deals: [{ n: 'קבוצת ברק', s: 'פרויקט ייעוץ שנתי', v: '120,000' }, { n: 'וידן בע״מ', s: 'הקמת תשתית', v: '110,000' }] },
  { t: 'סגירה מוצלחת', n: '9', c: 'green', deals: [{ n: 'לביא הנדסה', s: 'מערכת ניהול', v: '180,000' }, { n: 'סולאר קורפ', s: 'הסכם שירות', v: '75,000' }] },
]

const Kpi = ({ i, t, id, v, dark }: { i: IconName; t: string; id?: string; v: string; dark?: boolean }) => (
  <div className={`nv-card nv-kpi nv-in${dark ? ' nv-kpi--dark' : ''}`}>
    <span><small>{t}</small><b>{id ? <Num id={id}>{v}</Num> : <bdi dir="ltr">₪<Num id="rev">{v}</Num></bdi>}</b></span>
    <i><Ic n={i} /></i>
  </div>
)

function Dashboard() {
  return (
    <div className="nv-page nv-dash" data-page="dash">
      <div className="nv-kpis">
        <Kpi dark i="trend" t="הכנסות החודש" v="342,800" />
        <Kpi i="users" t="לקוחות פעילים" id="clients" v="128" />
        <Kpi i="userPlus" t="לידים חדשים" id="leads" v="34" />
        <Kpi i="brief" t="עסקאות פעילות" id="deals" v="48" />
      </div>
      <div className="nv-row nv-row--mid">
        <section className="nv-card nv-gantt nv-in">
          <h4><Ic n="calendar" />ציר זמן לפרויקטים</h4>
          <div className="nv-gantt__x">{['01.06', '08.06', '15.06', '22.06', '29.06'].map((d) => <span key={d}><bdi>{d}</bdi></span>)}</div>
          <div className="nv-gantt__b">
            {GANTT.map((g) => (
              <span key={g.t} className="nv-gbar" style={{ marginInlineStart: `${g.r}%`, width: `${g.w}%` }}>
                <i className={`nv-dot c-${g.c}`} />{g.t}<span className="nv-faces">{g.f.map((f) => <Av key={f} who={f} />)}</span>
              </span>
            ))}
          </div>
        </section>
        <section className="nv-card nv-rev nv-in">
          <h4>הכנסות<em className="nv-tag c-green"><bdi>+14.2%</bdi></em></h4>
          <div className="nv-chart">
            <div className="nv-chart__y">{['₪450K', '₪350K', '₪250K', '₪150K', '₪50K'].map((y) => <span key={y}><bdi dir="ltr">{y}</bdi></span>)}</div>
            <div className="nv-chart__p">
              <div className="nv-chart__line">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                  <defs><linearGradient id="nv-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5B86F5" stopOpacity=".26" /><stop offset="1" stopColor="#5B86F5" stopOpacity="0" /></linearGradient></defs>
                  <path d={`${revPath()} L${revX(5)} 100 L${revX(0)} 100Z`} fill="url(#nv-area)" />
                  <path d={revPath()} fill="none" stroke="#111" strokeWidth={1.6} vectorEffect="non-scaling-stroke" strokeLinecap="round" />
                </svg>
              </div>
              {REVENUE.map((v, i) => <i key={i} className={`nv-pt${i === 5 ? ' nv-pt--now' : ''}`} style={{ left: `${revX(i)}%`, top: `${revY(v)}%` }} />)}
              <span className="nv-tip" style={{ left: `${revX(5)}%`, top: `${revY(342.8)}%` }}><bdi dir="ltr">₪342,800</bdi></span>
            </div>
            <div className="nv-chart__x">{MONTHS.map((m, i) => <span key={m} style={{ left: `${revX(i)}%` }}>{m}</span>)}</div>
          </div>
        </section>
        <section className="nv-card nv-goal nv-in">
          <h4>יעד חודשי</h4>
          <div className="nv-ring">
            <svg viewBox="0 0 120 120">
              <defs><linearGradient id="nv-ring" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#111" /><stop offset=".55" stopColor="#111" /><stop offset="1" stopColor="#5B7DF2" /></linearGradient></defs>
              <circle cx="60" cy="60" r="52" className="nv-ring__bg" />
              <circle cx="60" cy="60" r="52" className="nv-ring__fg" pathLength={100} strokeDasharray="76 100" transform="rotate(-90 60 60)" />
            </svg>
            <b><bdi dir="ltr"><Num id="goal">76</Num>%</bdi></b>
          </div>
        </section>
      </div>
      <div className="nv-row nv-row--low">
        <section className="nv-card nv-feed nv-in">
          <h4><Ic n="pulse" />פעילות אחרונה</h4>
          <div className="nv-roll"><ul className="nv-roll__in" data-roll="feed">
            {ACTIVITY.map((a) => <li key={a.t}><i className={`nv-dot c-${a.c}`} /><b>{a.t}</b><Av who={a.f} /><span>{a.n}</span><time>{a.h}</time></li>)}
          </ul></div>
        </section>
        <section className="nv-card nv-todo nv-in">
          <h4><Ic n="check" />משימות</h4>
          <div className="nv-roll"><ul className="nv-roll__in" data-roll="todo">
            <li className="nv-new"><Chk />שיחת מעקב · נועה רז</li>
            <li data-flag="quoteTask"><Chk />שליחת הצעת מחיר</li>
            <li><Chk />מעקב אחר ליד</li>
            <li><Chk />תיאום פגישה</li>
          </ul></div>
        </section>
        <section className="nv-card nv-docs nv-in">
          <h4><Ic n="doc" />מסמכים</h4>
          <div className="nv-roll"><ul className="nv-roll__in" data-roll="docs">
            <li className="nv-new"><Ic n="doc" />הצעת מחיר נקסוס<em>pdf</em></li>
            <li><Ic n="doc" />הסכם שירות<em>pdf</em></li>
            <li><Ic n="doc" />תיאור פרויקט<em>pdf</em></li>
            <li><Ic n="doc" />מסמך אפיון<em>pdf</em></li>
          </ul></div>
        </section>
      </div>
      <section className="nv-team nv-in">
        <div className="nv-team__a"><h4><Ic n="users" />ביצועי צוות</h4><p><span><b><bdi dir="ltr">86%</bdi></b>עמידה ביעדים</span><span><b>5</b>פרויקטים פעילים</span></p></div>
        <ul className="nv-team__b">{TEAM.map(([n, f, v, c]) => <li key={n}><Av who={f} /><span>{n}</span><i><i className={`nv-fill b-${c}`} style={{ width: `${v}%` }} /></i><bdi dir="ltr">{v}%</bdi></li>)}</ul>
        <div className="nv-team__c">{BARS.map((h, i) => <span key={i}><i className="nv-bar" style={{ height: `${h}%` }} /><small>{MONTHS[i]}</small></span>)}</div>
      </section>
    </div>
  )
}

function Deals() {
  return (
    <div className="nv-page nv-deals" data-page="deals">
      <div className="nv-deals__bar">
        <span className="nv-pill nv-pill--field"><Ic n="funnel" />משפך מכירות ראשי<Ic n="chev" /></span>
        <span className="nv-pill nv-pill--field nv-deals__s"><Ic n="search" />חיפוש</span>
        <p>סה״כ עסקאות: <b>32</b> <bdi dir="ltr">(₪1,420,000)</bdi></p>
        <span className="nv-toast" data-el="dealToast"><i><Ic n="tick" /></i>הסטטוס עודכן בהצלחה</span>
      </div>
      <div className="nv-cols">
        {COLS.map((c, k) => (
          <section key={c.t} className="nv-col" data-col={k}>
            <h4><i className={`nv-dot c-${c.c}`} />{c.t} <span>({c.n.startsWith('c') ? <Num id={c.n}>{k ? '5' : '6'}</Num> : c.n})</span></h4>
            <span className="nv-slot" data-slot={k} />
            {c.deals.map((d) => (
              <article key={d.n} className="nv-deal" data-deal={d.id ?? k}><b>{d.n}</b><small>{d.s}</small><strong><bdi dir="ltr">₪{d.v}</bdi></strong></article>
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}

const Head = ({ children, sub, right }: { children: React.ReactNode; sub?: string; right?: React.ReactNode }) => (
  <header className="nv-modal__h"><span><b>{children}</b>{sub && <small>{sub}</small>}</span>{right ?? <Ic n="close" />}</header>
)

function Modals() {
  return (
    <>
      <div className="nv-menu" data-el="menu">
        {([['userPlus', 'ליד חדש'], ['brief', 'עסקה'], ['doc', 'הצעת מחיר'], ['check', 'משימה']] as [IconName, string][]).map(([i, t]) => <span key={t} data-t={i === 'doc' ? 'menuQuote' : undefined} data-flag={i === 'doc' ? 'menuQuote' : undefined}><Ic n={i} />{t}</span>)}
      </div>

      <div className="nv-note" data-el="note"><span className="nv-note__i"><AppLogo n="site" /></span><span><b>ליד חדש התקבל</b><small>טופס אתר · קבוצת נקסוס</small></span></div>

      <div className="nv-modal nv-lead" data-el="lead">
        <div className="nv-modal__h"><span className="nv-swap"><b data-el="leadT1">ליד חדש התקבל</b><b data-el="leadT2">הליד נוסף בהצלחה</b></span><Ic n="close" /></div>
        <div className="nv-who"><Av who="noa" /><span><b>נועה רז</b><small>קבוצת נקסוס</small></span></div>
        <div className="nv-swap nv-lead__body">
          <dl data-el="leadB1"><div><dt>מקור</dt><dd><em className="nv-tag c-blue"><AppLogo n="site" />טופס אתר</em></dd></div><div><dt>תקציב</dt><dd><b><bdi dir="ltr">₪65,000</bdi></b></dd></div></dl>
          <div data-el="leadB2" className="nv-ok"><p><i><Ic n="tick" /></i>נוצר כרטיס לקוח <bdi dir="ltr">#1042</bdi></p><small>נפתחה עסקה · נוצרה משימה: שיחת היכרות</small></div>
        </div>
        <footer>
          <span className="nv-btn nv-btn--dark" data-t="leadOk"><span className="nv-swap"><span data-el="leadF1">אישור והוספה למערכת</span><span data-el="leadF2">פתח כרטיס לקוח</span></span></span>
          <span className="nv-btn"><span className="nv-swap"><span data-el="leadG1">העבר לבירור</span><span data-el="leadG2">סגור</span></span></span>
        </footer>
      </div>

      <div className="nv-modal nv-rec" data-el="rec">
        <Head right={<em className="nv-tag nv-tag--glass">קבוצת נקסוס</em>}>כרטיס לקוח <bdi dir="ltr">#1042</bdi></Head>
        <div className="nv-rec__g">
          <div className="nv-box nv-rec__top nv-st"><Av who="noa" /><span><b>נועה רז</b><small>סמנכ״לית טכנולוגיות, קבוצת נקסוס</small><span className="nv-rec__c"><span><Ic n="mail" /><bdi>noa@nexus.example</bdi></span><span><Ic n="phone" /><bdi>054-000-0000</bdi></span><span className="nv-hide-m"><Ic n="pin" />הרצליה פיתוח</span></span></span></div>
          <div className="nv-box nv-rec__act nv-st">
            <h5>פעילות אחרונה</h5>
            <ul className="nv-tl">
              <li className="nv-st2"><i className="c-blue" />התקבל ליד דרך טופס האתר<time>היום, 14:15</time></li>
              <li className="nv-st2"><i className="c-green" />הליד אושר על ידי רוני כהן<time>עכשיו</time></li>
              <li className="nv-st2"><i className="c-violet" />שיחת היכרות ותיאום אפיון<time>מחר, 17:30</time></li>
            </ul>
          </div>
          <div className="nv-box nv-rec__inf nv-st">
            <h5>פרטי לקוח</h5>
            <dl><div><dt>ענף</dt><dd>טכנולוגיה ופיתוח</dd></div><div><dt>עובדים</dt><dd>45</dd></div><div><dt>שלב</dt><dd><em className="nv-tag c-blue">לקוח חדש</em></dd></div><div><dt>תקציב</dt><dd><bdi dir="ltr">₪65,000</bdi></dd></div></dl>
          </div>
          <div className="nv-box nv-rec__deal nv-st"><h5>עסקאות קשורות</h5><p><span>פרויקט CRM וניהול פרויקטים</span><b><bdi dir="ltr">₪65,000</bdi></b><em className="nv-tag c-violet">חדש</em></p></div>
          <footer className="nv-st"><span className="nv-btn"><Ic n="mail" />שלח אימייל</span><span className="nv-btn"><Ic n="check" />יצירת משימה</span><span className="nv-btn nv-btn--dark"><Ic n="pen" />עדכן סטטוס</span></footer>
        </div>
      </div>

      <div className="nv-modal nv-quote" data-el="quote">
        <div className="nv-modal__h"><span className="nv-swap"><b data-el="qT1">יצירת הצעת מחיר חדשה</b><b data-el="qT2">הצעת מחיר מוכנה לשליחה</b></span><bdi className="nv-modal__id">QU-2026-08</bdi></div>
        <div className="nv-swap nv-quote__s">
          <div data-el="qEdit" className="nv-quote__e">
            <div className="nv-box nv-quote__who"><span><Ic n="users" />לקוח: <b>קבוצת נקסוס</b></span><span className="nv-hide-m"><Ic n="userPlus" />איש קשר: <b>נועה רז</b></span><span><Ic n="calendar" />תוקף: 30 יום</span></div>
            <div className="nv-tbl"><p><span>תיאור פריט / שירות</span><span>כמות</span><span>מחיר</span></p>
              {[['רישוי מערכת NEVO', 'q1', '35,000'], ['אפיון והטמעה', 'q2', '19,800'], ['ליווי וייעוץ עסקי', 'q3', '10,200']].map(([t, id, v]) => <p key={id} className="nv-qrow"><span>{t}</span><span>1</span><span><bdi dir="ltr">₪<Num id={id}>{v}</Num></bdi></span></p>)}
            </div>
            <div className="nv-sum"><p><span>סה״כ לפני מע״מ</span><bdi dir="ltr">₪<Num id="sub">65,000</Num></bdi></p><p><span>סה״כ כולל מע״מ (18%)</span><b><bdi dir="ltr">₪<Num id="tot">76,700</Num></bdi></b></p></div>
            <footer><span className="nv-btn nv-btn--dark" data-t="quoteGo">הפקת הצעה ותצוגה מקדימה</span><span className="nv-btn">שמור טיוטה</span></footer>
          </div>
          <div data-el="qView" className="nv-quote__v">
            <div className="nv-quote__ok"><span><Ic n="tick" />ההצעה הופקה בהצלחה</span><em className="nv-tag c-green" data-el="qChip"><i className="nv-dot" />מוכנה לשליחה</em></div>
            <div className="nv-paper" data-el="paper">
              <div><b>הצעת מחיר</b><NevoMark /></div>
              <small>לקוח: קבוצת נקסוס</small>
              {[['רישוי מערכת NEVO', '35,000'], ['אפיון והטמעה', '19,800'], ['ליווי וייעוץ עסקי', '10,200']].map(([t, v]) => <p key={t}><span>{t}</span><bdi dir="ltr">₪{v}</bdi></p>)}
              <p className="nv-paper__t"><span>סה״כ כולל מע״מ</span><b><bdi dir="ltr">₪76,700</bdi></b></p>
            </div>
            <footer><span className="nv-btn nv-btn--dark"><Ic n="send" />שלח ללקוח</span><span className="nv-btn"><Ic n="doc" />הורד PDF</span><span className="nv-btn nv-hide-m"><Ic n="pen" />ערוך</span></footer>
          </div>
        </div>
      </div>

      <div className="nv-modal nv-auto" data-el="auto">
        <Head sub="תהליך קליטת ליד מהיר" right={<em className="nv-tag nv-tag--glass" data-flag="autoOn"><i className="nv-dot c-green" />פעיל</em>}>בונה אוטומציות</Head>
        <div className="nv-flow">
          {([['userPlus', 'קליטת ליד חדש', 'site', 'blue'], ['calendar', 'יצירת משימה', 'gcal', 'violet'], ['doc', 'הכנת הצעת מחיר', 'gmail', 'orange'], ['tick', 'עדכון סטטוס לקוח', 'whatsapp', 'green']] as const).map(([i, t, a, c], k) => (
            <div key={t} className="nv-node" data-node={k}>
              {k > 0 && <span className="nv-wire"><i /><b className={`b-${c}`} /></span>}
              <span className={`nv-node__i c-${c}`}><Ic n={i} /></span><span>{t}</span><span className="nv-node__a"><AppLogo n={a} /></span><span className="nv-node__ok"><Ic n="tick" /></span>
            </div>
          ))}
        </div>
        <div className="nv-auto__f"><span><b><Num id="runs">124</Num></b> הפעלות החודש</span><span><b><bdi dir="ltr">100%</bdi></b> הצלחה</span><span className="nv-btn nv-hide-m">בדיקת תקינות</span><span className="nv-btn nv-btn--dark">שמור והפעל</span></div>
      </div>
    </>
  )
}

export function MainWindow() {
  return (
    <div className="nv-win nv-main" data-win="main">
      <aside className="nv-side">
        <NevoMark />
        <span className="nv-pill nv-pill--field nv-co">חברת אלפא<Ic n="chev" /></span>
        <nav className="nv-nav"><i className="nv-nav__on" />{NAV.map(([i, t, k], n) => <span key={t} data-nav={n} data-t={k && `nav-${k}`}><i><Ic n={i} /></i><span>{t}</span>{k === 'auto' && <em data-el="autoBadge">1</em>}</span>)}</nav>
        <div className="nv-apps"><small>אפליקציות מחוברות</small><span>{(['whatsapp', 'gmail', 'gcal', 'slack'] as const).map((a) => <i key={a}><AppLogo n={a} /></i>)}</span></div>
        <div className="nv-user"><Av who="me" /><span><b>רוני כהן</b><small>מנהל מערכת</small></span></div>
      </aside>
      <div className="nv-body">
        <header className="nv-top">
          <span className="nv-only-m"><NevoMark /></span>
          <span className="nv-swap nv-title"><b data-el="title-dash">סקירה כללית</b><b data-el="title-deals">עסקאות ומשפך מכירות</b></span>
          <span className="nv-search"><i><Ic n="search" /></i>חיפוש</span>
          <span className="nv-btn nv-btn--dark nv-create" data-t="create"><Ic n="plus" /><span>יצירה חדשה</span></span>
          <span className="nv-round nv-round--dark" data-el="bell"><Ic n="bell" /><em data-el="badge">1</em></span>
          <span className="nv-round nv-mailb"><Ic n="mail" /></span>
          <Av who="me" className="nv-top__me" />
        </header>
        <div className="nv-pages"><Dashboard /><Deals /></div>
        <nav className="nv-tabs">{([['grid', 'dash'], ['stack', 'deals'], ['check', ''], ['bolt', 'auto'], ['bars', '']] as [IconName, string][]).map(([i, k]) => <span key={i} data-t={k ? `nav-${k}` : undefined} data-tab={k}><Ic n={i} /></span>)}</nav>
      </div>
      <i className="nv-veil" data-el="veil" />
      <Modals />
      <span className="nv-launch" data-t="launch" data-el="launch"><Ic n="spark" /></span>
      <i className="nv-sheen" />
    </div>
  )
}
