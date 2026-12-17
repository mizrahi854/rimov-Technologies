import type { NextRequest } from 'next/server';
import { findTemplate, type Demos } from '@/lib/site/demos';
import { evaluate, type Answers, type Quiz } from '@/lib/site/quiz';
import { DbError, anonRpc } from '@/server/session';
import { allow, json, readJson, str } from '@/server/site-public';

export const dynamic = 'force-dynamic';

type Published = { version: number; quiz: Quiz; demos: Demos | null } | null;

/** Keeps only answers to real questions, in the shapes the questionnaire allows. */
function cleanAnswers(quiz: Quiz, raw: unknown): Answers {
  const out: Answers = {};
  if (!raw || typeof raw !== 'object') return out;
  const src = raw as Record<string, unknown>;
  for (const step of quiz.steps) {
    for (const q of step.questions) {
      const v = src[q.id];
      if (q.type === 'text' || q.type === 'business') {
        if (typeof v === 'string' && v.trim()) out[q.id] = v.trim().slice(0, 300);
      } else {
        const ids = (Array.isArray(v) ? v : [v]).filter((x): x is string => typeof x === 'string' && q.options.some((o) => o.id === x));
        if (ids.length) out[q.id] = q.type === 'single' ? ids[0]! : [...new Set(ids)];
      }
    }
  }
  return out;
}

/** {action: 'start'} → {session}. {action: 'submit', session, answers} → {token, result}. */
export async function POST(req: NextRequest) {
  if (!(await allow(req, 'quiz', 20))) return json({ ok: false, error: 'יותר מדי בקשות. נסו שוב בעוד רגע' }, 429);
  const b = await readJson(req, 30_000);
  if (!b) return json({ ok: false, error: 'הבקשה לא תקינה' }, 400);
  try {
    const pub = await anonRpc<Published>('site_public_quiz');
    if (!pub?.quiz) return json({ ok: false, error: 'השאלון לא זמין כרגע' }, 404);

    if (b.action === 'start') {
      const r = await anonRpc<{ session: string }>('site_public_quiz_start', { p_version: pub.version });
      return json({ ok: true, session: r.session });
    }
    if (b.action === 'submit') {
      const answers = cleanAnswers(pub.quiz, b.answers);
      const result = evaluate(pub.quiz, answers);
      const tpl = findTemplate(pub.demos, result.template);
      const session = str(b.session, 40);
      const r = await anonRpc<{ session: string; token: string }>('site_public_quiz_submit', {
        p_session: /^[0-9a-f-]{36}$/.test(session) ? session : null,
        p_version: pub.version,
        p_answers: answers,
        p_result: result,
        p_template: tpl?.id ?? result.template,
        p_business: result.business,
        p_capabilities: result.capabilities,
      });
      return json({ ok: true, token: r.token, result });
    }
    return json({ ok: false, error: 'פעולה לא מוכרת' }, 400);
  } catch (e) {
    console.error('[site quiz] failed:', e instanceof DbError ? e.code : 'unknown');
    return json({ ok: false, error: 'השמירה נכשלה. נסו שוב' }, 503);
  }
}
