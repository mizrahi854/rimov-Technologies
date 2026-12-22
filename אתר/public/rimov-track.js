/* מדידה פנימית, ללא ספק חיצוני. שולחת רק לנקודת הקצה של אותו אתר (/api/track).
   - בלי הסכמה למדידה: לא נשלח שום אירוע התנהגות. נרשמת רק ההחלטה עצמה (אישור/דחייה), בלי מזהה.
   - עם הסכמה: כניסה, מעבר בין עמודים, גלילה (25/50/75/100), זמן מעורבות, לחיצות (שירות, פרויקט, CTA, וואטסאפ, טלפון, מייל),
     פתיחה/התחלת מילוי/נטישה של טופס יצירת הקשר, ומקור הגעה (referrer + UTM).
   - לא נאספים שמות, טלפונים, טקסט מטפסים או הקלדות. אירוע "פנייה" נרשם בשרת, רק אחרי שהפנייה נשמרה במסד הנתונים.
   - לא נמדדים בוטים (navigator.webdriver) ומכשיר שסימן "לא למדוד אותי" (localStorage rimov_notrack=1). */
(function () {
  'use strict';
  var ENDPOINT = (document.currentScript && document.currentScript.dataset.endpoint) || '/api/track';
  var queue = [], timer = null;
  var TEST = false; try { TEST = localStorage.getItem('rimov_track_test') === '1'; } catch (e) { }
  var OFF = false; try { OFF = localStorage.getItem('rimov_notrack') === '1'; } catch (e) { }
  var BOT = !!navigator.webdriver && !TEST;

  function id() { var a = new Uint8Array(12); crypto.getRandomValues(a); return Array.from(a, function (b) { return b.toString(16).padStart(2, '0'); }).join(''); }
  function consent() { try { return JSON.parse(localStorage.getItem('rimov_consent') || 'null'); } catch (e) { return null; } }
  function allowed() { var c = consent(); return !!(c && c.measure) && !OFF && !BOT; }
  function ids() {
    var v, s; try {
      v = localStorage.getItem('rimov_vid') || (localStorage.setItem('rimov_vid', v = id()), v);
      s = sessionStorage.getItem('rimov_sid') || (sessionStorage.setItem('rimov_sid', s = id()), s);
    } catch (e) { v = s = null; } return { v: v, s: s };
  }
  function device() { var w = innerWidth; return w < 768 ? 'mobile' : w < 1100 ? 'tablet' : 'desktop'; }

  /* מקור הגעה: ה-referrer החיצוני הראשון בסשן ופרמטרי UTM מהכניסה הראשונה בסשן */
  function sget(k) { try { return sessionStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function sset(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { } }
  function clean(v, n) { return String(v || '').replace(/[^A-Za-z0-9_.:+ -]/g, '').slice(0, n); }
  /* כלי AI ששלחו את המבקר, לפי הדומיין או ה-UTM שהם מוסיפים בעצמם (ChatGPT). בלי זה Gemini נספר כגוגל והשאר כ"אתר מפנה" */
  var AI = [[/(^|\.)(chatgpt\.com|chat\.openai\.com)$/i, 'chatgpt'], [/(^|\.)perplexity\.ai$/i, 'perplexity'], [/^gemini\.google\.com$/i, 'gemini'], [/^copilot\.(microsoft|cloud\.microsoft)(\.com)?$/i, 'copilot'], [/(^|\.)claude\.ai$/i, 'claude']];
  function aiOf(h) { for (var i = 0; i < AI.length; i++) if (AI[i][0].test(h || '')) return AI[i][1]; return ''; }
  function origin() {
    if (sget('rimov_src') === '1') return { ref: sget('rimov_ref'), us: sget('rimov_us'), um: sget('rimov_um'), uc: sget('rimov_uc') };
    var host = ''; try { host = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) { }
    if (host === location.hostname) host = '';
    var q = new URLSearchParams(location.search);
    var o = { ref: host.slice(0, 100), us: clean(q.get('utm_source'), 60), um: clean(q.get('utm_medium'), 60), uc: clean(q.get('utm_campaign'), 80) };
    var ai = aiOf(o.us) || (o.us ? '' : aiOf(host)); if (ai) { o.us = 'ai-' + ai; o.um = o.um || 'ai'; }
    sset('rimov_src', '1'); sset('rimov_ref', o.ref); sset('rimov_us', o.us); sset('rimov_um', o.um); sset('rimov_uc', o.uc);
    return o;
  }

  function flush() {
    if (!queue.length) return; var body = JSON.stringify({ events: queue.splice(0, 20) });
    if (navigator.sendBeacon) navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'application/json' }));
    else fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body, keepalive: true });
  }
  function push(e) { e.event_id = id(); queue.push(e); if (queue.length >= 20) { flush(); return; } clearTimeout(timer); timer = setTimeout(flush, 1500); }

  /* אירוע התנהגות — נשלח רק עם הסכמה */
  window.rimovTrack = function (type, extra) {
    if (!allowed()) return; var i = ids(), c = consent(), o = origin();
    var e = { type: type, visitor_id: i.v, session_id: i.s, path: location.pathname, referrer: o.ref, device: device(), consent_v: c.v,
              utm_source: o.us, utm_medium: o.um, utm_campaign: o.uc };
    if (extra) {
      if (extra.target) e.target = String(extra.target).replace(/\s+/g, ' ').trim().slice(0, 120);
      if (extra.value != null) e.value = Math.round(extra.value);
    }
    push(e);
  };
  /* החלטת הסכמה — נרשמת תמיד (דחייה/ביטול בלי מזהה; אישור עם מזהה) */
  window.rimovTrackConsent = function (type, v) {
    if (BOT || OFF) return;
    var e = { type: type, path: location.pathname, device: device(), consent_v: v };
    if (type === 'consent_accept' || type === 'consent_custom') { var i = ids(); e.visitor_id = i.v; e.session_id = i.s; }
    push(e); flush();
  };

  /* מצב לכל עמוד: גלילה, מעורבות וטופס */
  var pg = { path: '', scroll: 0, formView: false, formStart: false, formDone: false };
  var active = 0, lastAct = Date.now(), engaged = 0, sentEngaged = 0;
  function resetPage() { flushEngage(); pg = { path: location.pathname, scroll: 0, formView: false, formStart: false, formDone: false }; }
  function flushEngage() {
    var d = engaged - sentEngaged; if (d >= 1000 && pg.path) { sentEngaged = engaged; window.rimovTrack('engage', { value: d }); }
  }
  ['scroll', 'pointerdown', 'keydown', 'touchstart', 'mousemove'].forEach(function (n) { addEventListener(n, function () { lastAct = Date.now(); }, { passive: true, capture: true }); });
  setInterval(function () {
    if (!allowed() || document.visibilityState !== 'visible') return;
    if (Date.now() - lastAct < 30000) { engaged += 1000; if (engaged - sentEngaged >= 15000) flushEngage(); }
  }, 1000);

  var scrollTick = 0;
  function onScroll() {
    if (scrollTick) return; scrollTick = setTimeout(function () {
      scrollTick = 0; if (!allowed()) return;
      var h = document.documentElement.scrollHeight, y = (window.scrollY || document.documentElement.scrollTop || 0) + innerHeight;
      var pct = h > 0 ? Math.min(100, Math.round(100 * y / h)) : 0;
      [25, 50, 75, 100].forEach(function (m) { if (pct >= (m === 100 ? 98 : m) && pg.scroll < m) { pg.scroll = m; window.rimovTrack('scroll', { value: m }); } });
      var f = document.querySelector('.f-form');
      if (f && !pg.formView) { var r = f.getBoundingClientRect(); if (r.top < innerHeight * .8 && r.bottom > innerHeight * .2) { pg.formView = true; window.rimovTrack('form_view', { target: 'contact_form' }); } }
    }, 250);
  }
  addEventListener('scroll', onScroll, { passive: true });

  window.rimovTrackStart = function () {
    if (!allowed()) return; resetPage();
    if (!sessionStorage.getItem('rimov_started')) { sessionStorage.setItem('rimov_started', '1'); window.rimovTrack('visit'); }
    window.rimovTrack('page_view'); onScroll();
  };

  /* סיווג לחיצה: תכונת data-track קודמת; אחרת href/טקסט. טפסים: בלי ערכי שדות */
  var CTA_TEXT = /^(בואו נדבר|בואו נבנה|לדבר|לקבלת הצעה|דברו איתנו|צרו קשר|נדבר|התחילו|בואו נתחיל)/;
  function nm(el) { return (el && (el.getAttribute('aria-label') || el.textContent) || '').replace(/\s+/g, ' ').trim(); }
  document.addEventListener('click', function (ev) {
    if (!allowed()) return;
    var el = ev.target.closest && ev.target.closest('a,button,[data-track],.sa__head,.gf'); if (!el || el.closest('form input, form textarea')) return;
    var dt = el.getAttribute('data-track'), href = el.tagName === 'A' ? (el.getAttribute('href') || '') : '', label = nm(el).slice(0, 90);
    var service = el.closest('.sa__head'), folder = el.closest('.gf');
    var type = 'click', target = dt || href || label;
    if (dt && dt.indexOf('cta:') === 0) type = 'cta';
    else if (dt && dt.indexOf('service:') === 0) type = 'service_view';
    else if (dt && dt.indexOf('project:') === 0) type = 'project_open';
    else if (/^https?:\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com|chat\.whatsapp\.com)/i.test(href) || /^whatsapp:/i.test(href)) { type = 'whatsapp'; target = 'whatsapp'; }
    else if (/^tel:/i.test(href)) { type = 'phone'; target = 'phone'; }
    else if (/^mailto:/i.test(href)) { type = 'email'; target = 'email'; }
    else if (service) { type = 'service_view'; var n = service.querySelector('.sa__name'); target = nm(n) || label; }
    else if (folder && !el.matches('a[href^="http"]')) { type = 'project_open'; var h = folder.querySelector('.gf-text h3,h3'); target = nm(h) || label; }
    else if (/#contact$/.test(href) || CTA_TEXT.test(label)) { type = 'cta'; target = label || 'contact'; }
    window.rimovTrack(type, { target: target });
  }, true);

  /* טופס יצירת הקשר: התחלת מילוי (בלי תוכן) ונטישה משוערת */
  document.addEventListener('focusin', function (ev) {
    if (!allowed() || pg.formStart) return; var t = ev.target;
    if (t && t.closest && t.closest('.f-form') && t.name !== 'website') { pg.formStart = true; window.rimovTrack('form_start', { target: 'contact_form' }); }
  }, true);
  addEventListener('rimov:lead', function () { pg.formDone = true; });
  function leaving() {
    flushEngage();
    if (pg.formStart && !pg.formDone) { pg.formDone = true; window.rimovTrack('form_abandon', { target: 'contact_form' }); }
    flush();
  }

  /* נתוני ייחוס לפנייה: נשלחים עם הטופס; רק עם הסכמה למדידה מצורפים מזהים ומקור הגעה */
  window.rimovAttribution = function () {
    var a = { page: location.pathname, requestId: id() };
    if (!allowed()) return a;
    var i = ids(), o = origin(); a.sid = i.s; a.vid = i.v; a.referrer = o.ref; a.utm_source = o.us; a.utm_medium = o.um; a.utm_campaign = o.uc; return a;
  };

  /* מעבר בין עמודים באפליקציות SPA. רק כשהנתיב השתנה: הנתב קורא ל-replaceState גם בטעינה, וזה ספר כל כניסה פעמיים */
  function moved() { if (location.pathname !== pg.path) window.rimovTrackStart(); }
  ['pushState', 'replaceState'].forEach(function (m) { var o = history[m]; history[m] = function () { var r = o.apply(this, arguments); setTimeout(moved, 0); return r; }; });
  addEventListener('popstate', function () { setTimeout(moved, 0); });
  addEventListener('pagehide', leaving);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') leaving(); });
  if (document.readyState !== 'loading') window.rimovTrackStart(); else document.addEventListener('DOMContentLoaded', window.rimovTrackStart);
  window.addEventListener('rimov:consent', window.rimovTrackStart); // אחרי אישור — נרשמת הכניסה הנוכחית
})();
