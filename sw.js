// v4: troca a inscrição antiga (21/12/2026)
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch (_) {}
  e.waitUntil(self.registration.showNotification('EnvGuard: aprovar pedido?', {
    body: (d.o || 'pedido') + ' · ' + (d.h || '') + ' · ' + (d.k || ''), tag: d.id || 'eg', data: d }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const p = btoa(unescape(encodeURIComponent(JSON.stringify(e.notification.data || {}))));
  e.waitUntil(self.clients.openWindow('./?p=' + encodeURIComponent(p)));
});
