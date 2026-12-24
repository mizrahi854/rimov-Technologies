// Notifications only: this worker does not cache or intercept anything.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { /* a push without readable text still shows */ }
  e.waitUntil(self.registration.showNotification(d.title || 'RIMOV', {
    body: d.body || '', tag: d.tag || undefined, dir: 'rtl', lang: 'he',
    icon: '/app/icons/icon-192.png', badge: '/app/icons/icon-192.png', data: { url: d.url || '/app/crm/leads' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/app/crm/leads', self.location.origin);
  if (url.origin !== self.location.origin) return;
  e.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of open) {
      if (!new URL(c.url).pathname.startsWith('/app')) continue;
      try { await c.focus(); await c.navigate(url.href); return; } catch { /* fall through to a new window */ }
    }
    await self.clients.openWindow(url.href);
  })());
});
