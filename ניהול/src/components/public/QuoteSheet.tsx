import { Wordmark } from '@/components/Wordmark';
import { fmtDate } from '@/lib/agreements/format';
import type { QuoteData } from '@/lib/crm/quote';
import '@/components/agreements/document.css';
import './quote.css';

const nis = (agorot: number) => `${(agorot / 100).toLocaleString('he-IL')} ₪`;

/**
 * The quote as the customer sees it, on the same paper as the agreement (document.css), without signatures:
 * a quote is an offer, only the agreement is signed. The same sheet is the live preview in the CRM.
 */
export function QuoteSheet({ d, at, id }: { d: QuoteData; at: string; id: string }) {
  const until = fmtDate(new Date(Date.parse(at) + d.validDays * 864e5));
  const number = `RQ-${id.slice(0, 6).toUpperCase()}`;
  const parties: [string, string][] = [['ספק השירות', 'ינאי מזרחי | RIMOV Technologies'], ['הלקוח', d.to], ['זמן עבודה', d.time], ['תשלום', d.payment], ['בתוקף עד', until]];
  return (
    <article className="agd qs" dir="rtl" lang="he" aria-label="הצעת מחיר">
      <header className="agd__head">
        <Wordmark className="agd__logo" title="RIMOV" />
        <dl className="agd__meta">
          <div><dt>מספר הצעה</dt><dd dir="ltr">{number}</dd></div>
          <div><dt>תאריך</dt><dd>{fmtDate(at)}</dd></div>
        </dl>
      </header>

      <p className="agd__badge">הצעת מחיר</p>
      <div className="agd__title">
        <h1>{d.title}</h1>
        {d.intro ? <p className="agd__sub">{d.intro}</p> : null}
      </div>

      <section className="agd__sec">
        <h2>פרטי ההצעה</h2>
        <dl className="agd__parties">{parties.map(([k, v]) => (v ? <div key={k}><dt>{k}</dt><dd>{v}</dd></div> : null))}</dl>
      </section>

      {d.items.length ? (
        <section className="agd__sec">
          <h2>מה כלול</h2>
          <ol className="agd__clauses">{d.items.map((x, i) => <li key={i}><span className="agd__n" aria-hidden>{i + 1}.</span><p>{x}</p></li>)}</ol>
        </section>
      ) : null}

      {d.note ? <section className="agd__sec"><h2>הערות</h2><p className="qs__note">{d.note}</p></section> : null}

      <section className="agd__sec agd__services">
        <h2>שירותים ותמחור</h2>
        <table className="agd__table">
          <thead><tr><th scope="col">שירות</th><th scope="col">מה כלול</th><th scope="col">מחיר</th></tr></thead>
          <tbody>
            <tr>
              <th scope="row" data-label="שירות">{d.title}</th>
              <td data-label="מה כלול">{d.items.length ? 'כל הסעיפים שברשימה למעלה' : d.intro}</td>
              <td data-label="מחיר" className="agd__price">{d.price ? nis(d.price) : '₪'}</td>
            </tr>
            {d.monthly ? (
              <tr>
                <th scope="row" data-label="שירות">תחזוקה וליווי</th>
                <td data-label="מה כלול">תשלום חודשי, בנפרד ממחיר העבודה</td>
                <td data-label="מחיר" className="agd__price">{nis(d.monthly)} לחודש</td>
              </tr>
            ) : null}
          </tbody>
          <tfoot><tr><th scope="row" colSpan={2}>{d.monthly ? 'סה״כ חד־פעמי' : 'סה״כ'}</th><td data-label="מחיר" className="agd__price">{d.price ? nis(d.price) : '₪'}</td></tr></tfoot>
        </table>
      </section>

      <footer className="agd__foot"><p>RIMOV · הצעת מחיר · מספר {number} · בתוקף עד {until}</p></footer>
    </article>
  );
}
