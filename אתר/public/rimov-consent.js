/* באנר והעדפות עוגיות. בלי ספקים חיצוניים. הבחירה נשמרת ב-localStorage תחת "rimov_consent" {v, measure, ts}.
   כללים: לא מסומן מראש; ״דחיית אופציונליות״ באותה בולטות כמו ״אישור הכול״; סגירה/גלילה אינן הסכמה; תוקף 12 חודשים; כפתור בפוטר [data-cookie-open]. */
(function () {
  'use strict';
  var KEY = 'rimov_consent', V = 1, TTL = 365 * 864e5;
  function read() { try { var c = JSON.parse(localStorage.getItem(KEY) || 'null'); return c && c.v === V && Date.now() - c.ts < TTL ? c : null; } catch (e) { return null; } }
  function save(measure, type) {
    var had = read();
    try { localStorage.setItem(KEY, JSON.stringify({ v: V, measure: !!measure, ts: Date.now() })); } catch (e) { }
    if (!measure) { try { localStorage.removeItem('rimov_vid'); sessionStorage.removeItem('rimov_sid'); sessionStorage.removeItem('rimov_started'); } catch (e) { } }
    if (window.rimovTrackConsent) window.rimovTrackConsent(had && had.measure && !measure ? 'consent_withdraw' : type, V);
    dispatchEvent(new Event('rimov:consent'));
  }
  function el(t, a, kids) { var n = document.createElement(t); Object.keys(a || {}).forEach(function (k) { k === 'text' ? n.textContent = a[k] : n.setAttribute(k, a[k]); }); (kids || []).forEach(function (c) { n.appendChild(c); }); return n; }
  var box;
  function close() { if (box) { box.remove(); box = null; } }
  function open(manage) {
    close();
    var cur = read(), measure = el('input', { type: 'checkbox', id: 'rc-measure' }); measure.checked = !!(cur && cur.measure); // לעולם לא מסומן מראש
    var btnAll = el('button', { type: 'button', class: 'rc__btn', text: 'אישור הכול' });
    var btnNo = el('button', { type: 'button', class: 'rc__btn', text: 'דחיית אופציונליות' });
    var btnManage = el('button', { type: 'button', class: 'rc__btn rc__btn--ghost', text: 'ניהול העדפות' });
    var btnSave = el('button', { type: 'button', class: 'rc__btn', text: 'שמירת בחירה' });
    var detail = el('div', { class: 'rc__detail', hidden: '' }, [
      el('p', { text: 'חיוניות: שמירת בחירת העוגיות עצמה והעדפות נגישות. תמיד פעילות.' }),
      el('label', { class: 'rc__row', for: 'rc-measure' }, [measure, el('span', { text: 'מדידה: אילו עמודים נצפו ועל מה לוחצים, כדי לשפר את האתר. הנתונים נשמרים במערכת של האתר בלבד ואינם מועברים לצד שלישי.' })]),
      btnSave]);
    box = el('section', { class: 'rc', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'rc-t', dir: 'rtl' }, [
      el('h2', { id: 'rc-t', text: 'העדפות עוגיות' }),
      el('p', { text: 'האתר משתמש באחסון חיוני, ובאישורך גם במדידה פנימית של כניסות ולחיצות. אין שימוש בכלי מדידה חיצוניים.' }),
      el('a', { href: '/privacy', text: 'מדיניות פרטיות' }),
      el('div', { class: 'rc__actions' }, [btnAll, btnNo, btnManage]), detail]);
    document.body.appendChild(box);
    if (manage) { detail.hidden = false; btnManage.setAttribute('aria-expanded', 'true'); measure.focus(); } else btnAll.focus();
    btnAll.onclick = function () { save(true, 'consent_accept'); close(); };
    btnNo.onclick = function () { save(false, 'consent_reject'); close(); };
    btnSave.onclick = function () { save(measure.checked, measure.checked ? 'consent_custom' : 'consent_reject'); close(); };
    btnManage.onclick = function () { detail.hidden = !detail.hidden; btnManage.setAttribute('aria-expanded', String(!detail.hidden)); };
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });       // סגירה = בלי בחירה (לא הסכמה)
  }
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-cookie-open]'); if (b) { e.preventDefault(); open(true); } });
  function init() {
    if (read()) return;
    // do not cover the opening animation: wait until the loader is gone (max ~15s)
    var tries = 0, t = setInterval(function () {
      if (!document.documentElement.classList.contains('is-intro') || ++tries > 50) { clearInterval(t); if (!read()) open(false); }
    }, 300);
  }
  if (document.readyState !== 'loading') init(); else document.addEventListener('DOMContentLoaded', init);
})();
