'use client';

import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { DOC_KIND } from '@/lib/crm/format';
import type { DocKind } from '@/lib/crm/types';
import { createDocument } from '../../actions';
import { Button, Dialog, Field, Select, useAction } from '../../_components/ui';

type O = { id: string; name: string; clientId?: string };

export function NewDocumentButton({ clients, projects, sites, autoKind, autoClient }: { clients: O[]; projects: O[]; sites: O[]; autoKind?: DocKind; autoClient?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(!!autoKind);
  const { run, pending, error } = useAction();
  const [kind, setKind] = useState<Exclude<DocKind, 'payment_notice'>>(autoKind && autoKind !== 'payment_notice' ? autoKind : 'quote');
  const [client, setClient] = useState(autoClient ?? clients[0]?.id ?? '');
  const [project, setProject] = useState('');
  const [site, setSite] = useState('');
  const ps = projects.filter((p) => p.clientId === client);
  const ss = sites.filter((s) => s.clientId === client);
  const needsProject = kind === 'quote' || kind === 'agreement';
  const ok = client && (!needsProject || project) && (kind !== 'maintenance_annex' || site || project);
  return <>
    <Button variant="primary" onClick={() => setOpen(true)} disabled={!clients.length}><Plus aria-hidden />מסמך מתבנית</Button>
    <Dialog open={open} onClose={() => setOpen(false)} title="מסמך חדש" footer={<><Button variant="primary" busy={pending} disabled={!ok}
      onClick={async () => { const r = await run(() => createDocument({ kind, clientId: client, projectId: project || null, siteId: site || null }), { ok: 'נפתחה טיוטה' }); if (r.ok) router.push(`/crm/documents/${(r.data as { id: string }).id}`); }}>יצירת טיוטה</Button>
      <Button variant="ghost" onClick={() => setOpen(false)}>ביטול</Button></>}>
      <div className="cform">
        <Field label="סוג">{(a) => <Select {...a} value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
          {(['quote', 'agreement', 'maintenance_annex'] as const).map((k) => <option key={k} value={k}>{DOC_KIND[k]}</option>)}</Select>}</Field>
        <Field label="לקוח">{(a) => <Select {...a} value={client} onChange={(e) => { setClient(e.target.value); setProject(''); setSite(''); }}>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
        <Field label="פרויקט" optional={!needsProject} hint={needsProject && !ps.length ? 'ללקוח הזה אין פרויקט. פתח פרויקט קודם.' : undefined}>{(a) => <Select {...a} value={project} onChange={(e) => setProject(e.target.value)}>
          <option value="">{needsProject ? 'בחר פרויקט' : 'ללא'}</option>{ps.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>}</Field>
        {kind === 'maintenance_annex' ? <Field label="אתר" optional>{(a) => <Select {...a} value={site} onChange={(e) => setSite(e.target.value)}>
          <option value="">ללא</option>{ss.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>}</Field> : null}
        <p className="small muted">אישור קבלת תשלום נוצר מתוך תשלום שנרשם בכספים.</p>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  </>;
}
