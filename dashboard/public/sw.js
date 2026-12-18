self.addEventListener('fetch', (event) => {
  if (!event.request.mode || event.request.mode !== 'navigate') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || /^\/api(?:\/|$)/.test(url.pathname)) return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    'OpenWA is offline. Reconnect to use the dashboard.',
    { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  )));
});
