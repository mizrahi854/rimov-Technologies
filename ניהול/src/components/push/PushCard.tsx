'use client';

import { BellRing, Share, SquarePlus, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useToast } from '@/app/crm/_components/ui';
import { BASE_PATH } from '@/config/base-path';
import { knownPush, removePush, savePush, testPush } from './actions';
import './push.css';

type State = 'loading' | 'on' | 'off' | 'blocked' | 'install' | 'app' | 'unsupported';
const HIDE = 'rs-push-later';
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** The Xcode app is a WKWebView: Apple gives it no web push, and native push needs a paid developer account. */
const inApp = () => navigator.userAgent.includes('RIMOVApp');
const device = () => (isIos() ? 'אייפון' : /Android/.test(navigator.userAgent) ? 'אנדרואיד' : 'מחשב');
const register = () => navigator.serviceWorker.register(`${BASE_PATH}/sw.js`, { scope: `${BASE_PATH}/` });
const bytes = (k: string) => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** compact: on "היום" it shows only while there is something to turn on, and can be put aside. */
export function PushCard({ publicKey, compact = false }: { publicKey: string | null; compact?: boolean }) {
  const toast = useToast();
  const [state, setState] = useState<State>('loading');
  const [busy, setBusy] = useState(false);
  const [later, setLater] = useState(false);

  const look = useCallback(async (): Promise<State> => {
    if (!publicKey) return 'unsupported';
    if (inApp()) return 'app';
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return isIos() ? 'install' : 'unsupported';
    if (Notification.permission === 'denied') return 'blocked';
    const sub = await (await navigator.serviceWorker.getRegistration(`${BASE_PATH}/`))?.pushManager.getSubscription();
    if (!sub) return 'off';
    const r = await knownPush(sub.endpoint);
    return r.ok && r.data ? 'on' : 'off';
  }, [publicKey]);

  useEffect(() => {
    let live = true;
    look().catch((): State => 'off').then((s) => { if (live) { setLater(localStorage.getItem(HIDE) === '1'); setState(s); } });
    return () => { live = false; };
  }, [look]);

  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); } catch { toast('זה לא הצליח. אפשר לנסות שוב.', 'err'); } finally { setBusy(false); }
  };
  const turnOn = () => act(async () => {
    if ((await Notification.requestPermission()) !== 'granted') { setState(Notification.permission === 'denied' ? 'blocked' : 'off'); return; }
    await register();
    const reg = await navigator.serviceWorker.ready;
    await (await reg.pushManager.getSubscription())?.unsubscribe();
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publicKey!) });
    const j = sub.toJSON();
    const r = await savePush({ endpoint: sub.endpoint, p256dh: j.keys?.p256dh ?? '', auth: j.keys?.auth ?? '', label: device() });
    if (!r.ok) { await sub.unsubscribe(); toast(r.error, 'err'); return; }
    setState('on');
    const t = await testPush();
    toast(t.ok ? 'הופעל. שלחנו התראת ניסיון' : 'הופעל, אבל התראת הניסיון לא נשלחה', t.ok ? undefined : 'err');
  });
  const turnOff = () => act(async () => {
    const sub = await (await navigator.serviceWorker.getRegistration(`${BASE_PATH}/`))?.pushManager.getSubscription();
    if (sub) {
      const r = await removePush(sub.endpoint);
      if (!r.ok) { toast(r.error, 'err'); return; }
      await sub.unsubscribe();
    }
    setState('off');
    toast('כובה במכשיר הזה');
  });
  const test = () => act(async () => { const r = await testPush(); toast(r.ok ? 'נשלחה התראת ניסיון' : 'ההתראה לא נשלחה', r.ok ? undefined : 'err'); if (!r.ok) setState(await look()); });

  if (state === 'loading' || (compact && (later || state === 'on' || state === 'unsupported'))) return null;
  return (
    <section className="push" data-on={state === 'on'} aria-labelledby="push-t">
      <BellRing className="push__bell" size={28} strokeWidth={1.8} aria-hidden />
      <div className="push__text">
        <h2 id="push-t">{state === 'on' ? 'ההתראות פועלות כאן' : 'להפעיל התראות במכשיר הזה'}</h2>
        {state === 'app' ? <p>האפליקציה מ־Xcode לא יכולה לקבל התראות. פותחים את rimov-technologies.com/app ב־Safari, שיתוף, ״הוספה למסך הבית״, ומפעילים התראות מהאייקון החדש.</p> : state === 'install' ? (
          <ol>
            <li>פותחים את הדף הזה ב־Safari או ב־Chrome</li>
            <li><Share size={17} aria-hidden />שיתוף</li>
            <li><SquarePlus size={17} aria-hidden />הוספה למסך הבית</li>
            <li>נכנסים מהאייקון החדש ל־CRM ומפעילים</li>
          </ol>
        ) : state === 'blocked' ? <p>ההתראות חסומות במכשיר. פותחים אותן בהגדרות של RIMOV או של הדפדפן.</p>
          : state === 'unsupported' ? <p>הדפדפן הזה לא תומך בהתראות.</p> : null}
      </div>
      <div className="push__go">
        {state === 'off' ? <button type="button" className="cb cb--dark cb--big" disabled={busy} onClick={turnOn}>{busy ? 'מפעיל…' : 'הפעלה'}</button> : null}
        {state === 'on' ? <>
          <button type="button" className="cb" disabled={busy} onClick={test}>התראת ניסיון</button>
          <button type="button" className="cb cb--ghost" disabled={busy} onClick={turnOff}>כיבוי</button>
        </> : null}
        {compact ? <button type="button" className="push__x" aria-label="לא עכשיו" onClick={() => { localStorage.setItem(HIDE, '1'); setLater(true); }}><X size={20} aria-hidden /></button> : null}
      </div>
    </section>
  );
}
