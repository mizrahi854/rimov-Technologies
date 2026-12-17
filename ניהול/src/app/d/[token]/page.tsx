import type { Metadata } from 'next';
import { findTemplate, type Demos } from '@/lib/site/demos';
import type { Capability } from '@/lib/site/quiz';
import { anonRpc, getUser } from '@/server/session';
import { DemoClient } from './DemoClient';
import '../../site/admin.css';
import '@/components/site/site-public.css';

export const metadata: Metadata = { title: { absolute: 'הדמיה · RIMOV' }, robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

type PublicDemo = { template: string; businessName: string; capabilities: string[]; demos: Demos | null; capabilityInfo: Capability[] | null; callRequested: boolean } | null;

export default async function DemoPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ internal?: string }> }) {
  const { token } = await params;
  const { internal } = await searchParams;
  let d: PublicDemo = null;
  if (/^[0-9a-f]{32}$/.test(token)) {
    try {
      d = await anonRpc('site_public_demo', { p_token: token });
    } catch {
      d = null;
    }
  }
  const tpl = d ? findTemplate(d.demos, d.template) : null;
  if (!d || !tpl || !d.demos) {
    return (
      <div className="adm dv__gone">
        <div className="g g--solid g--pad empty">
          <b>ההדמיה לא זמינה</b>
          <p>ייתכן שהקישור בוטל. אפשר למלא את השאלון מחדש ולקבל הדמיה חדשה.</p>
          <a className="btn btn--lime" href="../match">לשאלון</a>
        </div>
      </div>
    );
  }
  // "Open what the client saw" from the admin: same screens, no call form.
  const isInternal = internal === '1' && !!(await getUser());
  return (
    <div className="adm">
      <DemoClient token={token} template={tpl} businessName={d.businessName} capabilities={d.capabilities}
        capabilityInfo={d.capabilityInfo ?? []} copy={d.demos.copy} callRequested={d.callRequested} internal={isInternal} />
    </div>
  );
}
