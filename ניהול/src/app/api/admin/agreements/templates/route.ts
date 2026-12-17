import type { NextRequest } from 'next/server';
import { ContentError, parseContent } from '@/lib/agreements/content';
import { adminTemplates } from '@/server/agreements/data';
import { dbFail, fail, jsonResponse, readBody, requireOwnerApi, UUID } from '@/server/agreements/http';
import { rpc } from '@/server/session';

export const dynamic = 'force-dynamic';

export async function GET() {
  const denied = await requireOwnerApi();
  if (denied) return denied;
  try {
    return jsonResponse({ ok: true, templates: await adminTemplates() });
  } catch (e) {
    return dbFail(e);
  }
}

/** Save the current text as a template (new, or overwrite one by id). */
export async function POST(req: NextRequest) {
  const denied = await requireOwnerApi();
  if (denied) return denied;
  const b = await readBody(req, 120_000);
  if (!b) return fail(400, 'הבקשה לא תקינה', 'bad_request');
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  if (!name || name.length > 120) return fail(422, 'צריך שם לתבנית', 'name');
  let content;
  try {
    content = parseContent(b.content);
  } catch (e) {
    if (e instanceof ContentError) return fail(422, `שדה לא תקין בנוסח: ${e.field}`, 'content');
    throw e;
  }
  const id = typeof b.id === 'string' && UUID.test(b.id) ? b.id : null;
  try {
    const r = await rpc<{ id: string }>('agreement_admin_template_save', { p_name: name, p_content: content, p_id: id });
    return jsonResponse({ ok: true, id: r.id }, 201);
  } catch (e) {
    return dbFail(e);
  }
}
