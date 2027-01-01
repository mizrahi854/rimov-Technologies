/** The calendar as an .ics document, the format Google, Apple and Outlook subscribe to. */
export interface FeedItem { key: string; title: string; day: string; endDay: string; at: string | null; endsAt: string | null; place: string | null; clientName: string | null; path: string; done: boolean }

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
const utc = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, '');
const plain = (day: string, add = 0) => new Date(Date.parse(`${day}T12:00:00Z`) + add * 864e5).toISOString().slice(0, 10).replace(/-/g, '');
/** A line holds up to 75 bytes; the rest continues on the next one after a space. */
function fold(line: string) {
  const out: string[] = []; let cur = '', size = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (size + n > 73) { out.push(cur); cur = ' '; size = 1; }
    cur += ch; size += n;
  }
  return [...out, cur].join('\r\n');
}

export function toIcs(items: FeedItem[], now = new Date().toISOString()) {
  const rows = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//RIMOV//Calendar//HE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:RIMOV', 'X-WR-TIMEZONE:Asia/Jerusalem', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H'];
  for (const i of items) {
    // the end of a repeating event is stored for its first day only: keep the length, not the date
    const end = i.at ? (i.endsAt && Date.parse(i.endsAt) > Date.parse(i.at) && Date.parse(i.endsAt) - Date.parse(i.at) < 14 * 864e5 ? i.endsAt : new Date(Date.parse(i.at) + 36e5).toISOString()) : null;
    rows.push('BEGIN:VEVENT', `UID:${i.key}@rimov`, `DTSTAMP:${utc(now)}`, ...(i.at ? [`DTSTART:${utc(i.at)}`, `DTEND:${utc(end!)}`] : [`DTSTART;VALUE=DATE:${plain(i.day)}`, `DTEND;VALUE=DATE:${plain(i.endDay, 1)}`]),
      `SUMMARY:${esc((i.done ? '✓ ' : '') + i.title)}`, ...(i.clientName ? [`DESCRIPTION:${esc(i.clientName)}`] : []), ...(i.place ? [`LOCATION:${esc(i.place)}`] : []), 'END:VEVENT');
  }
  return [...rows, 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
