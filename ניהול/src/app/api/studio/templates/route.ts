import { NextResponse } from 'next/server';
import { TEMPLATES } from '@/studio/engine/templates';
import { studioUser, unauthorized } from '@/studio/server/auth';

export const runtime = 'nodejs';

export async function GET() {
  if (!(await studioUser())) return unauthorized();
  return NextResponse.json({
    templates: TEMPLATES.map((t) => ({ id: t.id, name: t.name, width: t.width, height: t.height, screens: t.screens.map((s) => ({ id: s.id, kind: s.kind })) })),
  });
}
