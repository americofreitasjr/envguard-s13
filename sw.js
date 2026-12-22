// v8: pedido guardado no Cache Storage (21/12/2026)
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch (_) {}
  e.waitUntil(caches.open('s13').then(c => c.put('pendente', new Response(JSON.stringify(d)))).then(() => self.registration.showNotification('EnvGuard: aprovar pedido?', {
    body: (d.o || 'pedido') + ' · ' + (d.h || '') + ' · ' + (d.k || ''), tag: d.id || 'eg', data: d })));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const p = btoa(unescape(encodeURIComponent(JSON.stringify(e.notification.data || {}))));
  const url = './?p=' + encodeURIComponent(p);
  // Com o app já aberto, o iPhone só traz a janela para a frente: o pedido
  // vai por mensagem para a janela aberta, que recarrega com ele.
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    if (list.length) { list[0].postMessage({ p: url }); return list[0].focus(); }
    return self.clients.openWindow(url);
  }));
});
