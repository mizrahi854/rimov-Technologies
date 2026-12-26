/** The script the owner pastes into script.google.com. It runs inside their own account, hourly. */
export const gmailScript = (url: string, token: string) => `// RIMOV: שולח חשבוניות מה-Gmail שלי לאזור ההוצאות ב-CRM. בוחרים את setup ולוחצים "הפעלה" פעם אחת.
const URL_ = '${url}';
const TOKEN = '${token}';
const SEARCH = 'has:attachment newer_than:365d -in:sent -in:spam -in:trash {חשבונית קבלה invoice receipt}';
const TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

function setup() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sync').timeBased().everyHours(1).create();
  sync();
}

function sync() {
  const store = PropertiesService.getScriptProperties();
  const done = JSON.parse(store.getProperty('done') || '[]');
  const started = Date.now();
  let sent = 0;
  for (const thread of GmailApp.search(SEARCH, 0, 100)) {
    for (const m of thread.getMessages()) {
      const files = m.getAttachments({ includeInlineImages: false });
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const key = m.getId() + ':' + i;
        if (done.includes(key) || !TYPES.includes(f.getContentType()) || f.getSize() > 3 * 1024 * 1024) continue;
        if (Date.now() - started > 5 * 60 * 1000) return save(store, done, sent);
        const res = UrlFetchApp.fetch(URL_, {
          method: 'post', contentType: 'application/json', muteHttpExceptions: true,
          headers: { Authorization: 'Bearer ' + TOKEN },
          payload: JSON.stringify({
            key: key, from: m.getFrom(), subject: m.getSubject(), text: m.getPlainBody().slice(0, 20000),
            date: Utilities.formatDate(m.getDate(), 'Asia/Jerusalem', 'yyyy-MM-dd'),
            fileName: f.getName(), mime: f.getContentType(), base64: Utilities.base64Encode(f.getBytes())
          })
        });
        const code = res.getResponseCode();
        if (code === 401) { save(store, done, sent); throw new Error('החיבור בוטל. יוצרים חיבור חדש ב-CRM'); }
        if (code === 200 || code === 201 || code === 422) { done.push(key); sent += code === 201 ? 1 : 0; }
        else Logger.log('לא נשלח, ינוסה שוב (' + code + ')');
      }
    }
  }
  save(store, done, sent);
}

function save(store, done, sent) {
  store.setProperty('done', JSON.stringify(done.slice(-350)));
  Logger.log('נשלחו ' + sent + ' חשבוניות חדשות');
}
`;
