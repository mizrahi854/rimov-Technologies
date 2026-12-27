'use client';

import { ArrowLeft } from 'lucide-react';
import { AUTOMATIONS, type Automation } from '@/lib/crm/flow';
import { useAction } from '../../_components/ui';
import { setAutomation } from '../../flow-actions';

export function AutomationsView({ list, push }: { list: Automation[]; push: React.ReactNode }) {
  const { run, pending } = useAction();
  return (
    <>
      <div className="fl-head"><h1>דברים שקורים לבד</h1></div>
      {push}
      <ul className="autos">
        {AUTOMATIONS.map((a) => {
          const s = list.find((x) => x.key === a.key);
          if (!s) return null;
          return (
            <li key={a.key} data-on={s.enabled}>
              <div className="autos__rule"><b>{a.when}</b><ArrowLeft size={18} aria-hidden /><span>{a.then}</span></div>
              <label className="autos__days">
                <select value={s.days} disabled={pending || !s.enabled} onChange={(e) => run(() => setAutomation(a.key, s.enabled, Number(e.target.value)), { ok: 'נשמר' })} aria-label={`מתי: ${a.then}`}>
                  {[...new Set([...(a.choices ?? [0, 1, 2, 3, 5, 7, 14, 30, 60]), s.days])].sort((x, y) => x - y).map((d) => <option key={d} value={d}>{d === 0 ? 'מיד' : d === 1 ? 'יום אחרי' : `${d} ימים אחרי`}</option>)}
                </select>
              </label>
              <button type="button" role="switch" className="sw" aria-checked={s.enabled} aria-label={`${a.when}: ${a.then}`} disabled={pending}
                onClick={() => run(() => setAutomation(a.key, !s.enabled, s.days), { ok: s.enabled ? 'כובה' : 'הופעל' })}><i aria-hidden /></button>
            </li>
          );
        })}
      </ul>
      <p className="muted" style={{ marginTop: 18, maxWidth: '58ch' }}>התזכורות מופיעות במסך ״היום״. הודעות ללקוחות לא נשלחות לבד: הן מחכות מוכנות, ואתה לוחץ שליחה.</p>
    </>
  );
}
