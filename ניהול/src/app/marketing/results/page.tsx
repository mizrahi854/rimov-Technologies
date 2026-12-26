import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { load } from '@/app/crm/_lib/load';
import { Empty } from '@/app/crm/_components/ui';
import { relDay } from '@/lib/crm/format';
import { results, type Prospect } from '@/lib/crm/outreach';
import '../outreach.css';

export const metadata: Metadata = { title: 'תוצאות' };
export const dynamic = 'force-dynamic';

export default async function ResultsPage() {
  const r = await load<Prospect[]>('crm_prospects');
  if (!r.ok) return <div className="alert alert--err" role="alert">{r.error}</div>;
  const { steps, groups, waiting } = results(r.data, new Date());
  const top = steps[0]!.n;
  if (!top) return <><div className="fl-head"><h1>תוצאות</h1></div><Empty title="עוד לא נשלחו הודעות" action={<Link className="cb cb--primary" href="/marketing">לרשימת העסקים</Link>}>אחרי ההודעה הראשונה רואים כאן מי ענה ומי הפך ללקוח.</Empty></>;
  return (
    <>
      <div className="fl-head"><h1>תוצאות</h1></div>
      <ol className="rz-steps">
        {steps.map((s) => (
          <li key={s.label}><span>{s.label}</span><b>{s.n}</b><i aria-hidden><u style={{ transform: `scaleX(${s.n / top})` }} /></i><small>{Math.round((s.n / top) * 100)}% מכל מי שכתבת להם</small></li>
        ))}
      </ol>
      <div className="rz-two">
        <section className="rz-card">
          <h2>איזה תחום עונה</h2>
          <table>
            <thead><tr><th scope="col">תחום</th><th scope="col">נשלחו</th><th scope="col">ענו</th></tr></thead>
            <tbody>{groups.map((g) => <tr key={g.name}><th scope="row">{g.name}</th><td>{g.sent}</td><td data-some={g.replied > 0}>{g.replied}</td></tr>)}</tbody>
          </table>
        </section>
        <section className="rz-card">
          <h2>הגיע הזמן לתזכורת</h2>
          {waiting.length ? <ul>{waiting.map((p) => <li key={p.id}><Link href={`/marketing?open=${p.id}`}><span><b><bdi>{p.name}</bdi></b><small>נשלח {relDay(p.sentAt!)}</small></span><ArrowLeft size={18} aria-hidden /></Link></li>)}</ul>
            : <p className="muted">מי שלא ענה שלושה ימים יופיע כאן.</p>}
        </section>
      </div>
    </>
  );
}
