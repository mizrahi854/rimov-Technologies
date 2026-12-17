const TZ = 'Asia/Jerusalem';

export function dayKey(d: Date) {
  return d.toLocaleDateString('en-CA', { timeZone: TZ });
}

/** "היום 14:30", "מחר 09:00", "אתמול", "12.11" — short and scannable. */
export function when(iso: string | null | undefined) {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const time = d.toLocaleTimeString('he-IL', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
  const k = dayKey(d);
  const today = dayKey(now);
  const tomorrow = dayKey(new Date(now.getTime() + 86_400_000));
  const yesterday = dayKey(new Date(now.getTime() - 86_400_000));
  if (k === today) return `היום ${time}`;
  if (k === tomorrow) return `מחר ${time}`;
  if (k === yesterday) return `אתמול ${time}`;
  return d.toLocaleDateString('he-IL', { timeZone: TZ, day: 'numeric', month: 'numeric' }) + ` ${time}`;
}

export function ago(iso: string | null | undefined) {
  if (!iso) return '';
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'עכשיו';
  const m = Math.round(s / 60);
  if (m < 60) return `לפני ${m} דק׳`;
  const h = Math.round(m / 60);
  if (h < 24) return `לפני ${h === 1 ? 'שעה' : h === 2 ? 'שעתיים' : `${h} שעות`}`;
  const d = Math.round(h / 24);
  if (d < 30) return `לפני ${d === 1 ? 'יום' : d === 2 ? 'יומיים' : `${d} ימים`}`;
  return new Date(iso).toLocaleDateString('he-IL', { timeZone: TZ });
}

export function dateTime(iso: string | null | undefined) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('he-IL', { timeZone: TZ, day: 'numeric', month: 'numeric', year: '2-digit', hour: '2-digit', minute: '2-digit' });
}

/** Due-state of a next action: late, today or later. */
export function dueState(iso: string | null | undefined): 'late' | 'today' | 'later' | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (d.getTime() < Date.now()) return 'late';
  return dayKey(d) === dayKey(new Date()) ? 'today' : 'later';
}

/** Value for <input type="datetime-local"> in Israel time. */
export function toLocalInput(iso: string | null | undefined) {
  if (!iso) return '';
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d);
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return `${g('year')}-${g('month')}-${g('day')}T${g('hour')}:${g('minute')}`;
}

/** Israel-local "YYYY-MM-DDTHH:MM" → ISO. */
export function fromLocalInput(v: string) {
  if (!v) return '';
  const guess = new Date(v + 'Z');
  // Offset of Israel at that moment (handles DST).
  const local = new Date(guess.toLocaleString('en-US', { timeZone: TZ }));
  const utc = new Date(guess.toLocaleString('en-US', { timeZone: 'UTC' }));
  return new Date(guess.getTime() - (local.getTime() - utc.getTime())).toISOString();
}

/** A preset time: today/tomorrow/in N days at HH:MM Israel time. */
export function preset(daysAhead: number, hour: number) {
  const base = new Date(Date.now() + daysAhead * 86_400_000);
  const day = dayKey(base);
  return fromLocalInput(`${day}T${String(hour).padStart(2, '0')}:00`);
}

export function initial(s: string | null | undefined) {
  return (s || '?').trim().charAt(0) || '?';
}

export function size(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))}KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
}
