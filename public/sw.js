// Service worker do Servos: só mostra as notificações (lembretes dos irmãos). Não guarda nada em cache.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data?.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Servos', {
    body: d.body || '', icon: '/icone-192.png', tag: d.tag, data: { url: '/' },
  }));
});

// tocar na notificação: volta para o jogo (ou abre)
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(janelas => {
    const j = janelas.find(c => new URL(c.url).origin === self.location.origin);
    return j ? j.focus() : self.clients.openWindow('/');
  }));
});
