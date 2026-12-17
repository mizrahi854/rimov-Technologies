/* מדידה פנימית, ללא ספק חיצוני. שולחת רק לנקודת הקצה של אותו אתר (/api/track).
   - בלי הסכמה למדידה: לא נשלח שום אירוע התנהגות. נרשמת רק ההחלטה עצמה (אישור/דחייה), בלי מזהה.
   - עם הסכמה: כניסה, מעבר בין עמודים, לחיצות על קישורים/כפתורים. לא נאספים שמות, טלפונים, טקסט מטפסים או הקלדות. */
(function () {
  'use strict';
  var ENDPOINT = (document.currentScript && document.currentScript.dataset.endpoint) || '/api/track';
  var queue = [], timer = null;
  function id() { var a = new Uint8Array(12); crypto.getRandomValues(a); return Array.from(a, function (b) { return b.toString(16).padStart(2, '0'); }).join(''); }
  function consent() { try { return JSON.parse(localStorage.getItem('rimov_consent') || 'null'); } catch (e) { return null; } }
  function allowed() { var c = consent(); return !!(c && c.measure); }
  function ids() {
    var v, s; try {
      v = localStorage.getItem('rimov_vid') || (localStorage.setItem('rimov_vid', v = id()), v);
      s = sessionStorage.getItem('rimov_sid') || (sessionStorage.setItem('rimov_sid', s = id()), s);
    } catch (e) { v = s = null; } return { v: v, s: s };
  }
  function device() { var w = innerWidth; return w < 768 ? 'mobile' : w < 1100 ? 'tablet' : 'desktop'; }
  function ref() { try { return document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) { return ''; } }
  function flush() {
    if (!queue.length) return; var body = JSON.stringify({ events: queue.splice(0, 20) });
    if (navigator.sendBeacon) navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'application/json' }));
    else fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body, keepalive: true });
  }
  function push(e) { queue.push(e); clearTimeout(timer); timer = setTimeout(flush, 1500); }

  /* אירוע התנהגות — נשלח רק עם הסכמה */
  window.rimovTrack = function (type, extra) {
    if (!allowed()) return; var i = ids(), c = consent();
    var e = { type: type, visitor_id: i.v, session_id: i.s, path: location.pathname, referrer: ref(), device: device(), consent_v: c.v };
    if (extra && extra.target) e.target = String(extra.target).slice(0, 120); push(e);
  };
  /* החלטת הסכמה — נרשמת תמיד (דחייה/ביטול בלי מזהה; אישור עם מזהה) */
  window.rimovTrackConsent = function (type, v) {
    var e = { type: type, path: location.pathname, device: device(), consent_v: v };
    if (type === 'consent_accept' || type === 'consent_custom') { var i = ids(); e.visitor_id = i.v; e.session_id = i.s; }
    push(e); flush();
  };
  window.rimovTrackStart = function () {
    if (!allowed()) return; if (!sessionStorage.getItem('rimov_started')) { sessionStorage.setItem('rimov_started', '1'); window.rimovTrack('visit'); }
    window.rimovTrack('page_view');
  };
  /* לחיצות: קישורים וכפתורים. data-track="שם" מקבל קדימות; אחרת href/טקסט קצר (בלי שדות טופס) */
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest && ev.target.closest('a,button,[data-track]'); if (!el || el.closest('form input, form textarea')) return;
    var t = el.getAttribute('data-track') || (el.tagName === 'A' ? el.getAttribute('href') : (el.getAttribute('aria-label') || el.textContent || '').trim());
    window.rimovTrack('click', { target: t });
  }, true);
  /* מעבר בין עמודים באפליקציות SPA */
  ['pushState', 'replaceState'].forEach(function (m) { var o = history[m]; history[m] = function () { var r = o.apply(this, arguments); setTimeout(window.rimovTrackStart, 0); return r; }; });
  addEventListener('popstate', function () { setTimeout(window.rimovTrackStart, 0); });
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(); });
  if (document.readyState !== 'loading') window.rimovTrackStart(); else document.addEventListener('DOMContentLoaded', window.rimovTrackStart);
  window.addEventListener('rimov:consent', window.rimovTrackStart); // אחרי אישור — נרשמת הכניסה הנוכחית
})();
