// NA_IMI service worker: يشغّل التطبيق بدون نت. ملفات التطبيق بس، وأي طلب لموقع تاني ما بينلمس.
const V = "na-imi-__BUILD__";
const SHELL = ["./", "index.html", "manifest.webmanifest", "data/topics.json", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  // الصفحة والبيانات: من النت أولاً، ومن الكاش إذا ما في نت
  const key = r.mode === "navigate" ? "index.html" : u.pathname.endsWith("/data/topics.json") ? "data/topics.json" : null;
  if (key) {
    e.respondWith(fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(V).then(x => x.put(key, c)); } return res; }).catch(() => caches.match(key)));
    return;
  }
  e.respondWith(caches.match(r).then(hit => hit || fetch(r)));
});
