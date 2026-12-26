import { AlarmClock, ArrowUpLeft, BellRing, FolderPlus, Inbox, ListChecks, PencilLine, PhoneCall, Plus, Sparkles, Zap } from 'lucide-react';
import Link from 'next/link';
import { can, SOURCE_LABEL, STATUS_LABEL, STATUSES, type Dashboard } from '@/lib/site/types';
import { ago, dueState, initial, when } from './format';

const STATUS_COLOR: Record<string, string> = {
  new: '#f5685a',
  contacted: '#b9cdf3',
  discovery: '#cdbbf2',
  quoting: '#f6c1dc',
  proposal: '#ffd29e',
  thinking: '#cdc9d4',
  waiting: '#fbb0a5',
  won: '#9fdcb5',
  irrelevant: '#d3d5d9',
};

function greeting() {
  const h = Number(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jerusalem', hour: 'numeric', hourCycle: 'h23' }));
  return h < 12 ? 'בוקר טוב' : h < 17 ? 'צהריים טובים' : h < 21 ? 'ערב טוב' : 'לילה טוב';
}

function Donut({ data }: { data: Partial<Record<string, number>> }) {
  const rows = STATUSES.map((s) => ({ ...s, n: data[s.id] ?? 0 })).filter((r) => r.n > 0);
  const total = rows.reduce((a, r) => a + r.n, 0);
  const R = 52;
  const C = 2 * Math.PI * R;
  const offsets = rows.reduce<number[]>((o, r, i) => [...o, i === 0 ? 0 : o[i - 1]! + (rows[i - 1]!.n / total) * C], []);
  return (
    <div className="donut">
      <svg width="132" height="132" viewBox="0 0 132 132" role="img" aria-label={`${total} פניות לפי סטטוס`}>
        <circle cx="66" cy="66" r={R} fill="none" stroke="rgba(16,16,16,.06)" strokeWidth="16" />
        {rows.map((r, i) => {
          const len = (r.n / total) * C;
          return (
            <circle key={r.id} cx="66" cy="66" r={R} fill="none" stroke={STATUS_COLOR[r.id]} strokeWidth="16"
              strokeDasharray={`${Math.max(0, len - 2)} ${C}`} strokeDashoffset={-offsets[i]!} transform="rotate(-90 66 66)" strokeLinecap="butt" />
          );
        })}
        <text x="66" y="62" textAnchor="middle" fontSize="30" fontWeight="300" fill="#232127" style={{ fontVariantNumeric: 'tabular-nums' }}>{total}</text>
        <text x="66" y="82" textAnchor="middle" fontSize="12" fill="#62646b">פניות</text>
      </svg>
      <ul className="donut__legend">
        {total === 0 && <li className="note">עוד אין פניות.</li>}
        {rows.map((r) => (
          <li key={r.id} className="donut__item"><i style={{ background: STATUS_COLOR[r.id] }} />{r.label}<b>{r.n}</b></li>
        ))}
      </ul>
    </div>
  );
}

export function DashboardView({ data }: { data: Dashboard }) {
  const L = data.leads;
  const series = L?.series ?? [];
  const max = Math.max(1, ...series.map((s) => s.n));
  const week = series.slice(-7).reduce((a, s) => a + s.n, 0);
  const prevWeek = series.slice(0, 7).reduce((a, s) => a + s.n, 0);
  const diff = week - prevWeek;
  const q = data.quiz;
  const funnel = [
    { label: 'התחילו את השאלון', n: q.started },
    { label: 'סיימו וקיבלו המלצה', n: q.completed },
    { label: 'צפו בהדמיה', n: q.sawDemo },
    { label: 'ביקשו שיחה', n: q.requestedCall },
  ];
  const fmax = Math.max(1, q.started);

  return (
    <>
      <header className="ph">
        <div className="ph__text">
          <p className="ph__eyebrow">{greeting()}</p>
          <h1 className="ph__title">מה קורה באתר היום</h1>
          <p className="ph__sub">פניות שמחכות לך, ההתקדמות בשאלון ההתאמה ומה שצריך לפרסם.</p>
        </div>
        <div className="ph__actions">
          {can.leads(data.role) && <Link href="/site/leads?new=1" className="btn btn--lime btn--sm"><Plus size={16} aria-hidden /> פנייה חדשה</Link>}
          {can.content(data.role) && <Link href="/site/projects/new" className="btn btn--glass btn--sm"><FolderPlus size={16} aria-hidden /> פרויקט חדש</Link>}
        </div>
      </header>

      <div className="dash">
        {L && (
          <>
            <Link href="/site/leads?f=new" className={`g kpi dash__kpi rise${L.new ? ' kpi--hot' : ''}`}>
              <span className="kpi__head"><span className="kpi__icon"><Inbox size={17} aria-hidden /></span>פניות חדשות</span>
              <span className="kpi__value">{L.new}</span>
              <span className="kpi__foot">{L.newToday ? <span className="kpi__tag">+{L.newToday} היום</span> : <span>אין חדשות היום</span>}<ArrowUpLeft size={16} aria-hidden /></span>
            </Link>
            <Link href="/site/leads?f=new" className="g kpi dash__kpi rise">
              <span className="kpi__head"><span className="kpi__icon"><BellRing size={17} aria-hidden /></span>מחכות לתגובה ראשונה</span>
              <span className="kpi__value">{L.awaiting}</span>
              <span className="kpi__foot"><span>עוד לא נוצר קשר</span><ArrowUpLeft size={16} aria-hidden /></span>
            </Link>
            <Link href="/site/leads?f=today" className={`g kpi dash__kpi rise${L.overdue ? ' kpi--hot' : ''}`}>
              <span className="kpi__head"><span className="kpi__icon"><AlarmClock size={17} aria-hidden /></span>לחזור היום</span>
              <span className="kpi__value">{L.today}</span>
              <span className="kpi__foot">{L.overdue ? <span className="kpi__tag kpi__tag--warn">{L.overdue} באיחור</span> : <span>הכול בזמן</span>}<ArrowUpLeft size={16} aria-hidden /></span>
            </Link>
            <Link href="/site/leads?f=open" className="g kpi dash__kpi rise">
              <span className="kpi__head"><span className="kpi__icon"><Zap size={17} aria-hidden /></span>פתוחות בטיפול</span>
              <span className="kpi__value">{L.open}</span>
              <span className="kpi__foot"><span>{L.won30} נסגרו ב־30 יום</span><ArrowUpLeft size={16} aria-hidden /></span>
            </Link>

            <section className="g g--dark chart dash__wide rise" aria-label="פניות ב־14 הימים האחרונים">
              <div className="chart__head">
                <div>
                  <p className="chart__title"><i><Zap size={16} aria-hidden /></i>פניות מהאתר</p>
                  <p className="chart__big" style={{ marginTop: 14 }}>{week}<small>השבוע</small></p>
                  <p className="chart__delta">{diff === 0 ? 'כמו בשבוע שעבר' : diff > 0 ? `+${diff} מהשבוע שעבר` : `${diff} מהשבוע שעבר`}</p>
                </div>
                <ul className="chips" aria-label="מקורות ב־30 יום">
                  {Object.entries(L.bySource).map(([k, n]) => (
                    <li key={k} className="chip-ghost" style={{ background: 'rgba(255,255,255,.08)', color: 'rgba(255,255,255,.8)' }}>{SOURCE_LABEL[k as keyof typeof SOURCE_LABEL]} · {n}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="bars">
                  {series.map((s, i) => (
                    <div key={s.day} className={`bars__col${i === series.length - 1 ? ' is-hi' : ''}`} tabIndex={0} aria-label={`${new Date(s.day).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' })}: ${s.n} פניות`}>
                      <span className="bars__tip">{s.n} פניות</span>
                      <span className="bars__bar" style={{ height: `${Math.max(3, (s.n / max) * 100)}%`, animationDelay: `${i * 30}ms` }} />
                    </div>
                  ))}
                </div>
                <div className="bars__axis" aria-hidden>
                  {series.map((s, i) => <span key={s.day}>{i % 2 === 1 || i === series.length - 1 ? new Date(s.day).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' }) : ''}</span>)}
                </div>
              </div>
            </section>

            <section className="g dash__side rise" aria-label="פניות לפי סטטוס">
              <div className="panel-head"><h2>לפי סטטוס</h2><Link href="/site/leads?f=all">לכל הפניות</Link></div>
              <Donut data={L.byStatus} />
            </section>

            <section className="g dash__wide rise" aria-label="פניות שדורשות טיפול">
              <div className="panel-head"><h2>דורשות טיפול</h2><Link href="/site/leads?f=today">לרשימה המלאה</Link></div>
              {L.attention.length === 0 ? (
                <div className="empty"><span className="empty__icon"><Inbox size={22} aria-hidden /></span><b>אין פניות שמחכות</b><p>פנייה חדשה מהאתר או מהשאלון תופיע כאן.</p></div>
              ) : (
                <div className="list">
                  {L.attention.map((l) => {
                    const due = dueState(l.nextActionAt);
                    return (
                      <Link key={l.id} href={`/site/leads/${l.id}`} className={`lrow${l.status === 'new' ? ' is-new' : ''}`}>
                        <span className="lrow__avatar" aria-hidden>{initial(l.businessName || l.contactName)}</span>
                        <span className="lrow__name">{l.businessName || l.contactName || l.phone || l.email}</span>
                        <span className="lrow__side">
                          <span className={`pill pill--${l.status}`}>{STATUS_LABEL[l.status]}</span>
                          <span className={`lrow__when${due === 'late' ? ' is-late' : due === 'today' ? ' is-today' : ''}`}>
                            {l.nextActionAt ? when(l.nextActionAt) : ago(l.createdAt)}
                          </span>
                        </span>
                        <span className="lrow__meta">{l.nextAction || SOURCE_LABEL[l.source]}{l.contactName && l.businessName ? ` · ${l.contactName}` : ''}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        <section className={`g funnel ${L ? 'dash__side' : 'dash__half'} rise`} aria-label="שאלון ההתאמה ב־30 יום">
          <p className="funnel__title">שאלון ההתאמה <span>30 יום אחרונים</span></p>
          {funnel.map((f) => (
            <div key={f.label} className="funnel__row">
              <div className="funnel__label"><span>{f.label}</span><b>{f.n}</b></div>
              <div className="funnel__track"><div className="funnel__fill" style={{ width: `${(f.n / fmax) * 100}%` }} /></div>
            </div>
          ))}
          {q.started > 0 && <p className="note">{Math.round((q.requestedCall / q.started) * 100)}% מהמתחילים ביקשו שיחה.</p>}
          <div className="row">
            <Link href="/match" className="btn btn--glass btn--sm" target="_blank"><PhoneCall size={15} aria-hidden /> לשאלון כפי שלקוח רואה</Link>
            {can.content(data.role) && <Link href="/site/quiz" className="btn btn--ghost btn--sm"><ListChecks size={15} aria-hidden /> עריכה</Link>}
          </div>
        </section>

        <section className={`${L ? 'dash__wide' : 'dash__half'} rise`} aria-label="קיצורי דרך">
          <div className="shortcuts">
            {can.content(data.role) && <Link href="/site/projects/new" className="g shortcut"><i><FolderPlus size={18} aria-hidden /></i>הוספת פרויקט</Link>}
            {can.content(data.role) && <Link href="/site/content/plans" className="g shortcut"><i><Sparkles size={18} aria-hidden /></i>עריכת מסלולים</Link>}
            {can.leads(data.role) && <Link href="/site/leads?new=1" className="g shortcut"><i><Plus size={18} aria-hidden /></i>פנייה חדשה</Link>}
            {can.content(data.role) && <Link href="/site/content/home" className="g shortcut"><i><PencilLine size={18} aria-hidden /></i>עריכת דף הבית</Link>}
          </div>
          {can.content(data.role) && (
            <p className="note" style={{ marginTop: 12 }}>
              {data.content.drafts ? `${data.content.drafts} שינויים מחכים לפרסום · ` : 'הכול מפורסם · '}
              {data.content.projects} פרויקטים ו־{data.content.services} שירותים באתר · {data.content.media} קבצים בספרייה
            </p>
          )}
        </section>
      </div>
    </>
  );
}
