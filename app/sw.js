// NA_IMI service worker: يشغّل التطبيق بدون نت ويحدّث قائمة الفيديوهات أول ما يرجع النت.
const V = "na-imi-__BUILD__";
const SHELL = ["./", "index.html", "manifest.webmanifest", "data/demo.json",
  "fonts/ArefRuqaa-Bold.ttf", "fonts/Amiri-Bold.ttf",
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/mark-96.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET") return;
  // الفيديوهات (v/) كبيرة وبتنطلب على قطع: من النت مباشرة، بلا كاش التطبيق
  if (/\/v\/[^/]+\.mp4$/.test(u.pathname)) return;
  // البيانات (التجريبية والمقفولة): من النت أولاً حتى تبين تحديثات الوكلاء، ومن الكاش إذا ما في نت
  if (/\/data\/(demo|vault|open)\.json$/.test(u.pathname)) {
    e.respondWith(fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); } return res; }).catch(() => caches.match(r)));
    return;
  }
  // الصفحة نفسها: من النت أولاً
  if (r.mode === "navigate") {
    e.respondWith(fetch(r).then(res => { const c = res.clone(); caches.open(V).then(x => x.put("index.html", c)); return res; }).catch(() => caches.match("index.html")));
    return;
  }
  // الباقي (خطوط، أيقونات، خط Google): من الكاش أولاً
  e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => {
    if (res.ok || res.type === "opaque") { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); }
    return res;
  })));
});
