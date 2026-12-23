self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { title: 'DeyNey Admin', body: event.data.text() };
  }

  const title = payload.title || 'DeyNey Admin Alert';
  const options = {
    body: payload.body || 'New activity in your admin panel.',
    icon: '/images/deyney-icon.png',
    badge: '/images/deyney-icon.png',
    tag: payload.tag || `deyney-${Date.now()}`,
    renotify: true,
    data: { url: payload.url || '/admin/dashboard' },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/admin/dashboard';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) {
            return client.navigate(targetUrl);
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
