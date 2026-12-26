import { ArrowLeft, ArrowUpLeft, ExternalLink, FileQuestion, FolderPlus, Images, Layers, LayoutTemplate, MonitorSmartphone, MessageSquareQuote, PencilRuler, Phone, Plus } from 'lucide-react';
import Link from 'next/link';
import type { Devices, Live } from '@/lib/site/analytics';
import type { DocSummary, Lead, SiteItem } from '@/lib/site/types';
import { FormsInbox } from './FormsInbox';
import { ago } from './format';
import '@/app/crm/(owner)/today.css';
import './site-home.css';

const EDIT = [
  { href: '/site/content/home', key: 'live:home', label: 'דף הבית', Icon: LayoutTemplate },
  { href: '/site/projects', key: 'projects', label: 'פרויקטים בדף הבית', Icon: FolderPlus },
  { href: '/site/content/work', key: 'live:work', label: 'תמונות בעמוד העבודות', Icon: Images },
  { href: '/site/content/plans', key: 'live:plans', label: 'מסלולים', Icon: Layers },
  { href: '/site/content/faq', key: 'live:faq', label: 'שאלות ותשובות', Icon: FileQuestion },
  { href: '/site/content/form', key: 'live:form', label: 'הטופס באתר', Icon: PencilRuler },
  { href: '/site/reviews', key: 'live:reviews', label: 'המלצות', Icon: MessageSquareQuote },
  { href: '/site/content/contact', key: 'live:contact', label: 'פרטי קשר', Icon: Phone },
];
const DAY = 86_400_000;

/** The owner's view of the site: what comes in, what can be changed, and where it continues in the CRM. */
export function SiteHome({ leads, docs, projects, devices, live, now }: { leads: Lead[]; docs: DocSummary[]; projects: SiteItem[]; devices: Devices | null; live: Live | null; now: number }) {
  const sent = leads.filter((l) => l.source !== 'manual');
  const month = sent.filter((l) => now - Date.parse(l.createdAt) < 30 * DAY);
  const fresh = sent.filter((l) => l.status === 'new').length;
  const flow = [
    { label: 'נכנסו לאתר', n: devices?.devices ?? null, href: '/site/analytics', at: 'site' },
    { label: 'שלחו טופס', n: month.length, href: '/site/leads', at: 'site' },
    { label: 'בטיפול', n: month.filter((l) => l.status !== 'won' && l.status !== 'irrelevant').length, href: '/crm/leads', at: 'crm' },
    { label: 'הפכו ללקוח', n: month.filter((l) => l.status === 'won').length, href: '/crm/clients', at: 'crm' },
  ];
  const onSite = projects.filter((p) => p.publishedAt);
  return (
    <div className="crm"><div className="today"><div className="today__g">
      <section className="td td--hero">
        <div className="td__h">
          <div><small>30 הימים האחרונים</small><h1>מהאתר <em>אל ה־CRM</em></h1></div>
          <div className="td__acts">
            {live ? <Link className="online" href="/site/analytics"><i data-on={live.active > 0} aria-hidden />{live.active} באתר עכשיו</Link> : null}
            <a className="cb cb--primary" href="https://rimov-technologies.com" target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />לאתר</a>
          </div>
        </div>
        <ol className="flow">{flow.map((f) => <li key={f.label} data-at={f.at}><Link href={f.href}><small>{f.at === 'site' ? 'באתר' : 'ב־CRM'}</small><b>{f.n ?? '—'}</b><span>{f.label}</span></Link></li>)}</ol>
      </section>

      <section className="td td--day" aria-label="לשנות באתר">
        <div className="td__h"><h2>לשנות באתר</h2></div>
        <ul className="due">{EDIT.map(({ href, key, label, Icon }) => {
          const d = docs.find((x) => x.key === key);
          return <li key={key}><i aria-hidden><Icon size={18} strokeWidth={1.9} /></i><Link href={href}><b>{label}</b><small data-late={!!d?.dirty}>{d?.dirty ? 'יש טיוטה שלא פורסמה' : d?.publishedAt ? `פורסם ${ago(d.publishedAt)}` : ''}</small></Link><Link className="due__go" href={href}>עריכה</Link></li>;
        })}
          <li><i aria-hidden><FolderPlus size={18} strokeWidth={1.9} /></i><Link href="/site/showcase"><b>פרויקט חדש</b><small>מדביקים קישור לאתר</small></Link><Link className="due__go" href="/site/showcase">הוספה</Link></li>
          <li><i aria-hidden><MonitorSmartphone size={18} strokeWidth={1.9} /></i><Link href="/site/studio"><b>הדמיות</b><small>מחשב וטלפון, מצילום של אתר</small></Link><Link className="due__go" href="/site/studio">יצירה</Link></li>
        </ul>
      </section>

      <section className="td td--pipe" aria-label="פרויקטים באתר">
        <div className="td__h"><div><h2>פרויקטים באתר</h2><b className="mid">{onSite.length}</b></div><Link className="td__o" href="/site/showcase" aria-label="הוספת פרויקט"><Plus size={20} aria-hidden /></Link></div>
        {onSite.length ? <ul className="team">{onSite.slice(0, 3).map((p) => <li key={p.id}><Link className="site-p" href={`/site/projects/${p.id}`}><i className="ava" aria-hidden>{String(p.draft.title ?? '').trim().charAt(0)}</i><span><b>{String(p.draft.title ?? '')}</b><small>{p.featured ? 'בדף הבית' : 'בעמוד העבודות'}{p.dirty ? ' · יש טיוטה' : ''}</small></span><ArrowLeft size={17} aria-hidden /></Link></li>)}</ul> : <p className="td__none">עוד אין פרויקטים מפורסמים.</p>}
      </section>

      <section className="td td--hot" aria-label="טפסים חדשים">
        <div className="td__h"><h2>טפסים חדשים</h2><Link className="td__o" href="/site/leads" aria-label="לכל הטפסים"><ArrowUpLeft size={20} aria-hidden /></Link></div>
        <p className="hotn"><b>{fresh}</b><span>{fresh ? <>מחכים<br />לשיחה</> : <>הכול<br />מטופל</>}</span></p>
        <Link className="hot__go" href="/crm/leads">לטפל ב־CRM<ArrowLeft size={17} aria-hidden /></Link>
      </section>

      <div className="site-last"><div className="td__h"><h2>נשלחו לאחרונה</h2><Link className="td__all" href="/site/leads">לכולם<ArrowLeft size={16} aria-hidden /></Link></div><FormsInbox leads={sent} limit={4} /></div>
    </div></div></div>
  );
}
