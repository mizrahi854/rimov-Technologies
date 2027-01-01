'use client';

import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Site, SiteAsset } from '@/lib/crm/types';
import { saveAsset, saveSite } from '../../actions';
import { Button, Dialog, Field, Input, Select, useAction } from '../../_components/ui';

type Opt = { id: string; name: string };
type ProjOpt = { id: string; title: string; clientId: string };

export function SiteDialog({ onClose, clients, projects, site }: { onClose: () => void; clients: Opt[]; projects: ProjOpt[]; site?: Omit<Site, 'checks'> }) {
  const router = useRouter();
  const { run, pending, error } = useAction();
  const [clientId, setClientId] = useState(site?.clientId ?? clients[0]?.id ?? '');
  const [projectId, setProjectId] = useState(site?.projectId ?? '');
  const [name, setName] = useState(site?.name ?? '');
  const [url, setUrl] = useState(site?.url ?? 'https://');
  const [platform, setPlatform] = useState(site?.platform ?? 'next');
  const [github, setGithub] = useState(site?.githubUrl ?? '');
  const [vercel, setVercel] = useState(site?.vercelProject ?? '');
  const [lifecycle, setLifecycle] = useState(site?.lifecycle ?? 'live');
  const [plan, setPlan] = useState(site?.plan ?? 'none');
  const [monitor, setMonitor] = useState(site?.monitorEnabled ?? false);
  const [path, setPath] = useState(site?.monitorPath ?? '/');
  const urlOk = /^https:\/\/[a-z0-9.-]+(:[0-9]+)?(\/.*)?$/i.test(url.trim());
  const ghOk = !github || /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/?$/.test(github.trim());
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlOk || !ghOk) return;
    const data = { clientId, projectId: projectId || null, name: name || url.replace('https://', ''), url: url.trim(), platform, githubUrl: github, vercelProject: vercel,
      lifecycle, plan, monitorEnabled: monitor, monitorPath: path };
    const r = await run(() => saveSite(site?.id ?? null, site?.revision ?? null, data), { ok: site ? 'נשמר' : 'האתר נוסף' });
    if (r.ok) { onClose(); if (!site) router.push(`/crm/sites/${(r.data as { id: string }).id}`); }
  };
  return (
    <Dialog open onClose={onClose} title={site ? 'עריכת אתר' : 'אתר חדש'} wide
      footer={<><Button variant="primary" type="submit" form="site-form" busy={pending} disabled={!clientId}>שמירה</Button><Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <form id="site-form" className="cform" onSubmit={submit}>
        <div className="cgrid">
          {!site ? <Field label="לקוח">{(a) => <Select {...a} value={clientId} onChange={(e) => { setClientId(e.target.value); setProjectId(''); }} required>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field> : null}
          <Field label="פרויקט" optional>{(a) => <Select {...a} value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            <option value="">בלי פרויקט</option>{projects.filter((p) => p.clientId === clientId).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</Select>}</Field>
          <Field label="כתובת האתר" error={url.length > 8 && !urlOk ? 'כתובת https מלאה' : null}>{(a) => <Input {...a} value={url} onChange={(e) => setUrl(e.target.value)} dir="ltr" inputMode="url" required />}</Field>
          <Field label="שם" optional>{(a) => <Input {...a} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />}</Field>
          <Field label="פלטפורמה">{(a) => <Select {...a} value={platform} onChange={(e) => setPlatform(e.target.value)}>
            {[['next', 'Next.js'], ['vite', 'Vite / React'], ['wordpress', 'WordPress'], ['shopify', 'Shopify'], ['wix', 'Wix'], ['other', 'אחר']].map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>}</Field>
          <Field label="מצב">{(a) => <Select {...a} value={lifecycle} onChange={(e) => setLifecycle(e.target.value as Site['lifecycle'])}>
            <option value="building">בהקמה</option><option value="live">פעיל</option><option value="paused">מושהה</option><option value="archived">בארכיון</option></Select>}</Field>
          <Field label="GitHub" optional error={!ghOk ? 'https://github.com/owner/repo' : null}>{(a) => <Input {...a} value={github} onChange={(e) => setGithub(e.target.value)} dir="ltr" placeholder="https://github.com/…" />}</Field>
          <Field label="פרויקט Vercel" optional>{(a) => <Input {...a} value={vercel} onChange={(e) => setVercel(e.target.value)} dir="ltr" />}</Field>
          <Field label="חבילת תחזוקה">{(a) => <Select {...a} value={plan} onChange={(e) => setPlan(e.target.value as Site['plan'])}>
            <option value="none">ללא</option><option value="basic">בסיסית</option><option value="full">מלאה</option></Select>}</Field>
          <Field label="נתיב לבדיקה" hint="עמוד ציבורי שאמור להחזיר 200">{(a) => <Input {...a} value={path} onChange={(e) => setPath(e.target.value)} dir="ltr" />}</Field>
        </div>
        <label className="cc"><input type="checkbox" checked={monitor} onChange={(e) => setMonitor(e.target.checked)} />ניטור זמינות (בקשת GET אחת לאתר, בלי JavaScript ובלי שליחת טפסים)</label>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </form>
    </Dialog>
  );
}

export function NewSiteButton({ clients, projects }: { clients: Opt[]; projects: ProjOpt[] }) {
  const [open, setOpen] = useState(false);
  return <>
    <Button variant="primary" onClick={() => setOpen(true)} disabled={!clients.length} title={clients.length ? undefined : 'קודם הוסף לקוח'}><Plus aria-hidden />אתר חדש</Button>
    {open ? <SiteDialog onClose={() => setOpen(false)} clients={clients} projects={projects} /> : null}
  </>;
}

export function AssetDialog({ siteId, asset, onClose }: { siteId: string; asset?: SiteAsset; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [kind, setKind] = useState(asset?.kind ?? 'domain');
  const [label, setLabel] = useState(asset?.label ?? '');
  const [provider, setProvider] = useState(asset?.provider ?? '');
  const [renew, setRenew] = useState(asset?.renewOn ?? '');
  const [payer, setPayer] = useState<NonNullable<SiteAsset['payer']>>(asset?.payer ?? 'unknown');
  const [auto, setAuto] = useState(asset?.autoRenew ?? false);
  const [verified, setVerified] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await run(() => saveAsset(siteId, asset?.id ?? null, { kind, label, provider, renewOn: renew, payer, autoRenew: auto, verified }), { ok: 'נשמר' });
    if (r.ok) onClose();
  };
  return (
    <Dialog open onClose={onClose} title={asset ? 'עריכת נכס' : 'דומיין / אחסון / SSL'}
      footer={<><Button variant="primary" type="submit" form="asset-form" busy={pending}>שמירה</Button><Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <form id="asset-form" className="cform" onSubmit={submit}>
        <div className="cgrid">
          <Field label="סוג">{(a) => <Select {...a} value={kind} onChange={(e) => setKind(e.target.value as SiteAsset['kind'])}><option value="domain">דומיין</option><option value="hosting">אחסון</option><option value="ssl">SSL</option></Select>}</Field>
          <Field label="שם / כתובת">{(a) => <Input {...a} value={label} onChange={(e) => setLabel(e.target.value)} required maxLength={120} dir="ltr" />}</Field>
          <Field label="ספק" optional>{(a) => <Input {...a} value={provider} onChange={(e) => setProvider(e.target.value)} maxLength={80} placeholder="Namecheap, Vercel…" />}</Field>
          <Field label="תאריך חידוש" optional hint="בלי תאריך תוצג אזהרה ״נדרש תאריך״">{(a) => <Input {...a} type="date" value={renew} onChange={(e) => setRenew(e.target.value)} dir="ltr" />}</Field>
          <Field label="מי משלם">{(a) => <Select {...a} value={payer ?? 'unknown'} onChange={(e) => setPayer(e.target.value as NonNullable<SiteAsset['payer']>)}><option value="studio">RIMOV</option><option value="client">הלקוח</option><option value="unknown">לא ידוע</option></Select>}</Field>
        </div>
        <label className="cc"><input type="checkbox" checked={!!auto} onChange={(e) => setAuto(e.target.checked)} />חידוש אוטומטי מוגדר אצל הספק</label>
        <label className="cc"><input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} />בדקתי עכשיו את התאריך מול הספק</label>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </form>
    </Dialog>
  );
}
