/**
 * Builds an AI prompt from the references in one category: every link, with the
 * user's own title and note, plus a clear ask — study the references and explain
 * step by step how to build the same thing. Pure; runs in the browser.
 */
import type { RefItem } from './types';

const SOURCE_LABEL: Record<string, string> = {
  post: 'פוסט מאינסטגרם',
  reel: 'Reel מאינסטגרם',
  video: 'סרטון מאינסטגרם',
  tiktok: 'סרטון מטיקטוק',
};

export function describeRef(item: Pick<RefItem, 'kind' | 'media'>) {
  if (item.kind === 'file') return item.media?.type.startsWith('image/') ? 'תמונה ששמרתי (בלי קישור)' : 'סרטון ששמרתי (בלי קישור)';
  return SOURCE_LABEL[item.kind] ?? 'רפרנס';
}

/** A reference is useful to an AI only if it has a link or some words about it. */
export function isPromptable(item: Pick<RefItem, 'url' | 'title' | 'note'>) {
  return !!(item.url || item.title?.trim() || item.note?.trim());
}

export function buildPrompt({
  goal,
  categoryName,
  items,
}: {
  goal: string;
  categoryName: string;
  items: Pick<RefItem, 'kind' | 'media' | 'url' | 'title' | 'note'>[];
}) {
  const what = goal.trim() || categoryName.trim();
  const refs = items.filter(isPromptable);
  const lines: string[] = [];

  lines.push(`אני רוצה לבנות: ${what}.`);
  lines.push('');
  lines.push(
    refs.length === 1
      ? `אספתי רפרנס אחד בקטגוריה "${categoryName}". צפה בו דרך הקישור ונתח מה רואים בו.`
      : `אספתי ${refs.length} רפרנסים בקטגוריה "${categoryName}". צפה בכל אחד מהם דרך הקישורים ונתח מה רואים בהם.`,
  );
  lines.push('');
  lines.push('הרפרנסים:');
  refs.forEach((it, i) => {
    lines.push(`${i + 1}. ${it.url ?? describeRef(it)}`);
    if (it.url) lines.push(`   סוג: ${describeRef(it)}`);
    if (it.title?.trim()) lines.push(`   כותרת: ${oneLine(it.title)}`);
    if (it.note?.trim()) lines.push(`   ההערה שלי: ${oneLine(it.note)}`);
  });
  lines.push('');
  lines.push('מה אני צריך ממך:');
  lines.push('1. לכל רפרנס: תאר בקצרה מה רואים בו, ומה אפשר לקחת ממנו (רעיון, סגנון, חומר או טכניקה).');
  lines.push('2. מצא את המכנה המשותף: מה חוזר בין הרפרנסים ומה הופך אותם למוצלחים.');
  lines.push(`3. כתוב מדריך מלא, שלב אחרי שלב, איך לבנות ${what} בעצמי בהשראת הרפרנסים:`);
  lines.push('   • תכנון ומידות');
  lines.push('   • רשימת חומרים, כלים או טכנולוגיות, עם כמויות משוערות');
  lines.push('   • שלבי ביצוע מסודרים');
  lines.push('   • טיפים וטעויות נפוצות שכדאי להימנע מהן');
  lines.push('4. הערכה של עלות וזמן עבודה.');
  lines.push('5. אם אין לך גישה לקישור מסוים, אמור לי איזה, והסתמך על הכותרת וההערה שכתבתי לו.');
  lines.push('');
  lines.push('ענה בעברית.');
  return lines.join('\n');
}

function oneLine(s: string) {
  return s.replace(/\s+/g, ' ').trim();
}

/** Opens the prompt in a new Claude chat (claude.ai supports ?q=). */
export function claudeUrl(prompt: string) {
  return `https://claude.ai/new?q=${encodeURIComponent(prompt)}`;
}
