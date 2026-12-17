import { NextResponse } from 'next/server';
import { studioUser, unauthorized } from '@/studio/server/auth';
import { capturePath, loadJob } from '@/studio/server/job';
import { listJobIds, urlsFor } from '@/studio/server/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Recent sessions, so a finished set of screenshots can be reopened and reused. */
export async function GET() {
  if (!(await studioUser())) return unauthorized();
  const ids = await listJobIds();
  const jobs = (await Promise.all(ids.map(({ id }) => loadJob(id)))).filter((j): j is NonNullable<typeof j> => !!j);
  const thumbs = jobs.map((j) => {
    const c = j.captures.find((x) => x.device === 'desktop' && x.kind === 'hero') ?? j.captures[0];
    return c ? capturePath(j.id, c.id) : null;
  });
  const urls = await urlsFor(thumbs.filter((t): t is string => !!t));
  return NextResponse.json({
    jobs: jobs
      .map((j, i) => ({ id: j.id, url: j.url, title: j.title, mode: j.mode, createdAt: j.createdAt, captures: j.captures.length, thumb: thumbs[i] ? urls[thumbs[i]!] ?? '' : '' }))
      .sort((a, b) => b.createdAt - a.createdAt),
  });
}
