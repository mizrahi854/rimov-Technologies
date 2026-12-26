import { date, ils } from '@/lib/crm/format';
import type { QuoteData } from '@/lib/crm/quote';
import './quote.css';

/** The quote as the customer sees it. The same sheet is the live preview in the CRM. */
export function QuoteSheet({ d, at, as: H = 'h1' }: { d: QuoteData; at: string; as?: 'h1' | 'h2' }) {
  const until = new Date(Date.parse(at) + d.validDays * 864e5).toISOString();
  const terms: [string, string][] = [['זמן עבודה', d.time], ['תשלום', d.payment], ['בתוקף עד', date(until)]];
  return (
    <article className="qs">
      <header>
        <p>הצעת מחיר{d.to ? <> עבור <b><bdi>{d.to}</bdi></b></> : null}<span>{date(at)}</span></p>
        <H className="qs__t">{d.title}</H>
        {d.intro ? <p className="qs__intro">{d.intro}</p> : null}
      </header>
      {d.items.length ? <section><h3>מה כלול</h3><ul>{d.items.map((x, i) => <li key={i}>{x}</li>)}</ul></section> : null}
      <div className="qs__price">
        <span>מחיר</span><b><bdi dir="ltr">{d.price ? ils(d.price) : '₪'}</bdi></b>
        {d.monthly ? <small>ועוד <bdi dir="ltr">{ils(d.monthly)}</bdi> בחודש לתחזוקה ולליווי</small> : null}
      </div>
      <dl>{terms.map(([k, v]) => (v ? <div key={k}><dt>{k}</dt><dd>{v}</dd></div> : null))}</dl>
      {d.note ? <p className="qs__note">{d.note}</p> : null}
    </article>
  );
}
