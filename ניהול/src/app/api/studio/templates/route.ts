import { NextResponse } from 'next/server';
import { TEMPLATES } from '@/studio/engine/templates';
import { studioUser, unauthorized } from '@/studio/server/auth';
import { listCustomTemplates } from '@/studio/server/custom-templates';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await studioUser())) return unauthorized();
  const custom = await listCustomTemplates().catch(() => []);
  const dto = (t: (typeof TEMPLATES)[number], isCustom: boolean) => ({
    id: t.id, name: t.name, width: t.width, height: t.height, custom: isCustom, plate: !!t.plate, backdrop: !!t.backdrop, retired: !!t.retired, grey: !!t.plate && t.plate !== 'glow',
    screens: t.screens.map((s) => ({ id: s.id, kind: s.kind, aspect: s.aspect })),
  });
  return NextResponse.json({ templates: [...TEMPLATES.map((t) => dto(t, false)), ...custom.map((t) => dto(t, true))] });
}
