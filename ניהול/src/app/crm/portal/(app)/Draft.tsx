import { Download, ExternalLink } from 'lucide-react';
import { BASE_PATH } from '@/config/base-path';
import { dateTime } from '@/lib/crm/format';
import type { Approval } from '@/lib/crm/types';
import { DecideBox } from './PortalBits';

const IMAGE = ['image/jpeg', 'image/png', 'image/webp'];

/** One draft as the client sees it: the thing itself first, then the decision. */
export function Draft({ clientId, a, canDecide, canApprove }: { clientId: string; a: Approval; canDecide: boolean; canApprove: boolean }) {
  const file = a.fileId ? `${BASE_PATH}/api/crm/files/${a.fileId}` : null;
  const image = file && a.mime && IMAGE.includes(a.mime);
  const viewable = image || a.mime === 'application/pdf';
  return (
    <section className="card dr" aria-label={`טיוטה ${a.version}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- private file, checked on every request */}
      {image ? <a href={`${file}?view=1`} target="_blank" rel="noopener" className="dr__img"><img src={`${file}?view=1`} alt={`טיוטה ${a.version}: ${a.fileName ?? ''}`} /></a> : null}
      <div className="dr__body">
        <div className="between"><h2 className="h2">טיוטה {a.version}</h2><DraftState state={a.state} /></div>
        {a.message ? <p className="tl__note">{a.message}</p> : null}
        <div className="row">
          {a.linkUrl ? <a className="cb cb--dark" href={a.linkUrl} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />פתיחת הטיוטה</a> : null}
          {file && viewable ? <a className="cb cb--line" href={`${file}?view=1`} target="_blank" rel="noopener"><ExternalLink aria-hidden />{image ? 'צפייה בגודל מלא' : 'צפייה בקובץ'}</a> : null}
          {file ? <a className="cb cb--ghost" href={file}><Download aria-hidden />הורדה</a> : null}
        </div>
        <p className="small muted">נשלחה {dateTime(a.publishedAt)}</p>
        {a.decision ? <p className={`alert ${a.decision.outcome === 'approved' ? 'alert--ok' : 'alert--info'}`}><span>{a.decision.outcome === 'approved' ? 'אושרה' : 'נשלחה בקשת תיקונים'} · {dateTime(a.decision.at)}{a.decision.reason ? <><br />״{a.decision.reason}״</> : null}</span></p>
          : canDecide ? <DecideBox clientId={clientId} id={a.id} version={a.version} />
          : <p className="small muted">{canApprove ? 'הטיוטה הזו כבר לא פתוחה להחלטה.' : 'לחשבון שלך אין הרשאה לאשר טיוטות. אפשר לבקש שינוי, או לפנות ל־RIMOV.'}</p>}
      </div>
    </section>
  );
}

export function DraftState({ state }: { state: Approval['state'] }) {
  return <span className={`bdg ${state === 'approved' ? 'bdg--ok' : state === 'open' ? 'bdg--warn' : 'bdg--line'}`}>{{ open: 'מחכה לך', approved: 'אושרה', changes: 'בתיקונים', replaced: 'הוחלפה', draft: '' }[state]}</span>;
}
