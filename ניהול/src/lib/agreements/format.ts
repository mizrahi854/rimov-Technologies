const TZ = 'Asia/Jerusalem';

function parts(iso: string | Date) {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const o: Record<string, string> = {};
  for (const p of f.formatToParts(d)) o[p.type] = p.value;
  return o;
}

/** DD.MM.YYYY (Asia/Jerusalem) */
export function fmtDate(iso: string | Date) {
  const p = parts(iso);
  return `${p.day}.${p.month}.${p.year}`;
}
/** DD.MM.YYYY HH:mm (Asia/Jerusalem) */
export function fmtDateTime(iso: string | Date) {
  const p = parts(iso);
  return `${p.day}.${p.month}.${p.year} ${p.hour}:${p.minute}`;
}
