// Notifications d'Aura. Aucun fichier du site n'est gardé ici : ce programme ne fait qu'annoncer qu'il y a du nouveau, sans aucun contenu personnel.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => e.waitUntil(self.registration.showNotification('Aura', { body: 'Aura a du nouveau pour vous.', icon: '/assets/aura/aura-sphere.webp', tag: 'aura', renotify: true, lang: 'fr' })));
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => { const c = l.find((x) => new URL(x.url).pathname === '/'); return c ? c.focus() : self.clients.openWindow('/?nouveau=1'); }));
});
