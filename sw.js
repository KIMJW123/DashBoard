/* 푸시 알림을 받아서 보여주는 서비스 워커 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {};
  try { const j = e.data && e.data.json(); d = (j && (j.data || j.notification)) || j || {}; } catch (_) {}
  e.waitUntil(self.registration.showNotification(d.title || '까깨꾸의 대시보드', {
    body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: d.tag || 'daily', data: { url: d.url || './' },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.startsWith(self.registration.scope) && 'focus' in c)
      return c.navigate ? c.navigate(url).then(x => (x || c).focus()) : c.focus();
    return self.clients.openWindow(url);
  }));
});
