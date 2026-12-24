import { deliver } from '@/server/push';

export const maxDuration = 30;

/** Called by the database when a lead arrives. The one-time token is the authorization. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { token?: unknown } | null;
  if (typeof b?.token !== 'string' || !/^[0-9a-f]{32}$/.test(b.token)) return Response.json({ ok: false }, { status: 400 });
  try {
    const r = await deliver(b.token);
    return Response.json({ ok: !!r }, { status: r ? 200 : 404 });
  } catch (e) {
    console.error('push deliver', (e as Error).message);
    return Response.json({ ok: false }, { status: 500 });
  }
}
