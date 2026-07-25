const VERSION = "eeg-erp-v11";
const SHELL = ["/assets/exploit-logo-transparent.png", "/manifest.webmanifest", "/favicon.svg"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== VERSION).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  const url = new URL(request.url);
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(fetch(request).then(response => {
      const publicEquipmentSummary = /^\/api\/public\/equipment\/[^/]+$/.test(url.pathname);
      const publicEquipmentQr = /^\/api\/public\/equipment\/[^/]+\/qr$/.test(url.pathname);
      if (response.ok && (url.pathname === "/api/erp" || url.pathname === "/api/erp/assets" || publicEquipmentSummary || publicEquipmentQr)) caches.open(VERSION).then(cache => cache.put(request, response.clone()));
      return response;
    }).catch(async () => (await caches.match(request)) || new Response(JSON.stringify({ error: "Hors ligne" }), { status: 503, headers: { "Content-Type": "application/json" } })));
    return;
  }
  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response.ok) caches.open(VERSION).then(cache => cache.put(request, response.clone()));
    return response;
  }).catch(() => caches.match("/erp"))));
});
