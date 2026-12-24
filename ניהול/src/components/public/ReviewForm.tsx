'use client';

import { useState, useTransition } from 'react';
import { submitReview } from './actions';

export function ReviewForm({ token, client }: { token: string; client: string }) {
  const [f, setF] = useState({ name: '', role: client, quote: '', consent: false });
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  if (done) return <div role="status"><h2>תודה רבה!</h2><p className="pb__lead">המילים שלך הגיעו אלינו.</p></div>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); setError(''); start(async () => { const r = await submitReview(token, f); if (r.ok) setDone(true); else setError(r.error); }); }}>
      <div className="pb__f">
        <label htmlFor="quote">איך היה לעבוד איתנו?</label>
        <small id="quote-h">שניים או שלושה משפטים מספיקים. מה השתנה אצלך בזכות הפרויקט?</small>
        <textarea id="quote" aria-describedby="quote-h" rows={5} required minLength={5} maxLength={600} value={f.quote} onChange={(e) => setF({ ...f, quote: e.target.value })} />
      </div>
      <div className="pb__f"><label htmlFor="name">השם שלך</label><input id="name" type="text" required minLength={2} maxLength={60} autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
      <div className="pb__f"><label htmlFor="role">תפקיד ושם העסק</label><input id="role" type="text" maxLength={80} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} /></div>
      <label className="pb__check"><input type="checkbox" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} /><span>אפשר לפרסם את ההמלצה עם השם שלי באתר של RIMOV</span></label>
      {error ? <p className="pb__err" role="alert">{error}</p> : null}
      <button className="pb__send" disabled={pending}>{pending ? 'שולח…' : 'שליחת ההמלצה'}</button>
      {!f.consent ? <p className="pb__note">בלי הסימון, ההמלצה נשארת אצלנו ולא תפורסם.</p> : null}
    </form>
  );
}
