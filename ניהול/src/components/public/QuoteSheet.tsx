import { Wordmark } from '@/components/Wordmark';
import { fmtDate } from '@/lib/agreements/format';
import { quoteNumber } from '@/lib/crm/quote-search';
import { GIFT, isChoice, TRACKS, packId, packTitle, totals, type QuoteData } from '@/lib/crm/quote';
import '@/components/agreements/michal.css';
import '@/components/agreements/document.css';
import './quote.css';

const nis = (agorot: number) => `${(agorot / 100).toLocaleString('he-IL')} ₪`;

/**
 * The quote as the customer sees it, on the same paper as the agreement (document.css), without signatures:
 * a quote is an offer, only the agreement is signed. The same sheet is the live preview in the CRM.
 */
export function QuoteSheet({ d, at, id }: { d: QuoteData; at: string; id: string }) {
  const until = fmtDate(new Date(Date.parse(at) + d.validDays * 864e5));
  const packs = d.packs ?? [], sum = totals(d), upkeep = d.monthly, choice = isChoice(d);
  const amount = (v: number | null, monthly?: boolean) => (v ? `${nis(v)}${monthly ? ' לחודש' : ''}` : '₪');
  const number = quoteNumber(id);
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

      {choice ? (
        <section className="agd__sec">
          <h2>שני מסלולים לבחירתכם</h2>
          <div className="qs__two">
            {packs.map((p, i) => (
              <div className="qs__track" key={packId(p)} data-pick={d.pick === packId(p) || undefined}>
                <div className="qs__trackHead">
                  <p>{TRACKS[i]}{d.pick === packId(p) ? <b>ההמלצה שלנו</b> : null}</p>
                  <h3><bdi>{packTitle(p)}</bdi></h3>
                  <p className="qs__trackPrice">{amount(p.price, p.monthly)}</p>
                  {upkeep ? <p className="qs__trackMore">ועוד {amount(upkeep, true)} תחזוקה וליווי</p> : null}
                </div>
                <ul>
                  {p.items.map((x, k) => <li key={k}>{x}</li>)}
                  {d.gift ? <li className="qs__trackGift">{GIFT} במתנה</li> : null}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ) : packs.map((p) => (
        <section className="agd__sec qs__pack" key={packId(p)}>
          <h2>חבילת <bdi>{packTitle(p)}</bdi></h2>
          <table className="qs__t2">
            <thead><tr><th scope="col">#</th><th scope="col">מה כלול בחבילה</th></tr></thead>
            <tbody>{p.items.map((x, i) => <tr key={i}><td>{i + 1}</td><td>{x}</td></tr>)}</tbody>
          </table>
        </section>
      ))}

      {d.items.length ? (
        <section className="agd__sec">
          <h2>{choice ? 'כלול בשני המסלולים' : packs.length ? 'בנוסף' : 'מה כלול'}</h2>
          <ol className="agd__clauses">{d.items.map((x, i) => <li key={i}><span className="agd__n" aria-hidden>{i + 1}.</span><p>{x}</p></li>)}</ol>
        </section>
      ) : null}

      {d.note ? <section className="agd__sec"><h2>הערות</h2><p className="qs__note">{d.note}</p></section> : null}

      {choice ? null : (
      <section className="agd__sec agd__services">
        <h2>שירותים ותמחור</h2>
        <table className="agd__table">
          <thead><tr><th scope="col">שירות</th><th scope="col">מה כלול</th><th scope="col">מחיר</th></tr></thead>
          <tbody>
            {packs.length ? packs.map((p) => (
              <tr key={packId(p)}>
                <th scope="row" data-label="שירות">חבילת <bdi>{packTitle(p)}</bdi></th>
                <td data-label="מה כלול">{p.items.length} סעיפים, לפי הפירוט למעלה</td>
                <td data-label="מחיר" className="agd__price">{amount(p.price, p.monthly)}</td>
              </tr>
            )) : (
              <tr>
                <th scope="row" data-label="שירות">{d.title}</th>
                <td data-label="מה כלול">{d.items.length ? 'כל הסעיפים שברשימה למעלה' : d.intro}</td>
                <td data-label="מחיר" className="agd__price">{amount(d.price)}</td>
              </tr>
            )}
            {upkeep ? (
              <tr>
                <th scope="row" data-label="שירות">תחזוקה וליווי</th>
                <td data-label="מה כלול">תשלום חודשי, בנפרד ממחיר העבודה</td>
                <td data-label="מחיר" className="agd__price">{amount(upkeep, true)}</td>
              </tr>
            ) : null}
            {d.gift ? (
              <tr>
                <th scope="row" data-label="שירות">{GIFT}</th>
                <td data-label="מה כלול">מתנה מאיתנו</td>
                <td data-label="מחיר" className="agd__price">במתנה</td>
              </tr>
            ) : null}
          </tbody>
          <tfoot>
            {sum.once || !sum.monthly ? <tr><th scope="row" colSpan={2}>{sum.monthly ? 'סה״כ חד־פעמי' : 'סה״כ'}</th><td data-label="מחיר" className="agd__price">{amount(sum.once)}</td></tr> : null}
            {sum.monthly && (packs.some((p) => p.monthly) || !sum.once) ? <tr><th scope="row" colSpan={2}>סה״כ בחודש</th><td data-label="מחיר" className="agd__price">{amount(sum.monthly)}</td></tr> : null}
          </tfoot>
        </table>
      </section>
      )}

      <footer className="agd__foot"><p>RIMOV · הצעת מחיר · מספר {number} · בתוקף עד {until}</p></footer>
    </article>
  );
}
