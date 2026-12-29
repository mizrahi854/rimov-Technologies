/** Scripts made before this moment bring only mails with an attachment. */
export const SCRIPT_SINCE = '2026-12-28T20:00:00Z';

/** The script the owner pastes into script.google.com. It runs inside their own account, hourly. */
export const gmailScript = (url: string, token: string) => `// RIMOV: שולח קבלות וחשבוניות מה-Gmail שלי לאזור ההוצאות ב-CRM. בוחרים את setup ולוחצים "הפעלה" פעם אחת.
const URL_ = '${url}';
const TOKEN = '${token}';
const WORDS = ['חשבונית', 'החשבונית', 'קבלה', 'הקבלה', 'invoice', 'receipt', 'e-receipt'];
const PAID = WORDS.concat(['"אישור תשלום"', '"נרכש בהצלחה"', '"payment successful"', '"payment received"', '"payment confirmation"', '"order confirmation"', '"your order"', '"for your purchase"', '"subscription renewed"', '"renewal confirmation"']);
const MINE = ' -in:sent -in:spam -in:trash -category:promotions -category:social';
const TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const MAX = 3 * 1024 * 1024;

function setup() {
  PropertiesService.getScriptProperties().deleteAllProperties();
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sync').timeBased().everyHours(1).create();
  sync();
}

function sync() {
  const store = PropertiesService.getScriptProperties();
  const state = { store: store, done: JSON.parse(store.getProperty('done') || '[]'), tried: {}, sent: 0, failed: 0, end: Date.now() + 4.5 * 60 * 1000 };
  // פעם ראשונה: שנה שלמה, גם אם זה לוקח כמה סיבובים. אחר כך רק השבועיים האחרונים.
  const when = ' newer_than:' + (store.getProperty('year') ? '14d' : '365d');
  const all = ['has:attachment {' + WORDS.join(' ') + '}', '{' + PAID.map(w => 'subject:' + w).join(' ') + '}'];
  for (const q of all) {
    for (let page = 0; page < 10; page++) {
      const threads = GmailApp.search(q + MINE + when, page * 50, 50);
      for (const t of threads) for (const m of t.getMessages()) {
        if (Date.now() > state.end) return save(state, false);
        one(state, m);
      }
      if (threads.length < 50) break;
    }
  }
  save(state, state.failed === 0);
}

function one(state, m) {
  const id = m.getId();
  if (state.done.includes(id) || state.tried[id]) return;
  state.tried[id] = true;
  const files = m.getAttachments({ includeInlineImages: false }).map((f, i) => ({ f: f, key: id + ':' + i }))
    .filter(x => TYPES.includes(x.f.getContentType()) && x.f.getSize() <= MAX);
  let ok = true;
  if (files.length) files.forEach(x => { ok = send(state, m, x.key, x.f, x.f.getName()) && ok; });
  // קבלה שהיא המייל עצמו (דומיין, מנוי, חנות אפליקציות): המייל נשמר כ-PDF
  else if (PAID.some(w => m.getSubject().toLowerCase().includes(w.replace(/"/g, '')))) {
    try {
      const html = m.getBody().replace(/<img[^>]*>/gi, '').replace(/<script[\\s\\S]*?<\\/script>/gi, '');
      ok = send(state, m, id + ':mail', Utilities.newBlob(html, 'text/html', 'mail.html').getAs('application/pdf'), (m.getSubject() || 'קבלה').slice(0, 120) + '.pdf');
    } catch (e) { ok = false; Logger.log('המייל לא הומר ל-PDF: ' + m.getSubject()); }
  }
  if (ok) state.done.push(id); else state.failed++;
}

function send(state, m, key, blob, name) {
  const bytes = blob.getBytes();
  if (bytes.length > MAX) return true;
  const res = UrlFetchApp.fetch(URL_, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + TOKEN },
    payload: JSON.stringify({
      key: key, from: m.getFrom(), subject: m.getSubject(), text: m.getPlainBody().slice(0, 20000),
      date: Utilities.formatDate(m.getDate(), 'Asia/Jerusalem', 'yyyy-MM-dd'),
      fileName: name, mime: blob.getContentType(), base64: Utilities.base64Encode(bytes)
    })
  });
  const code = res.getResponseCode();
  if (code === 401) { save(state, false); throw new Error('החיבור בוטל. יוצרים חיבור חדש ב-CRM'); }
  if (code === 201) state.sent++;
  if (code !== 200 && code !== 201 && code !== 422) Logger.log('לא נשלח, ינוסה שוב (' + code + ')');
  return code === 200 || code === 201 || code === 422;
}

function save(state, finished) {
  state.store.setProperty('done', JSON.stringify(state.done.slice(-400)));
  if (finished) state.store.setProperty('year', '1');
  Logger.log('נשלחו ' + state.sent + ' קבלות חדשות' + (finished ? '' : '. ההמשך בסיבוב הבא'));
}
`;
