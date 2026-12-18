// NA_IMI service worker: يشغّل التطبيق بدون نت ويحدّث قائمة الفيديوهات أول ما يرجع النت.
const V = "na-imi-__BUILD__";
const SHELL = ["./", "index.html", "manifest.webmanifest", "data/demo.json", "css/app.css",
  "js/main.js", "js/core.js", "js/lock.js", "js/gh.js", "js/fx.js", "js/ui.js", "js/stage.js",
  "js/home.js", "js/page.js", "js/studio.js", "js/library.js", "js/settings.js",
  "js/edit.js", "js/editor.js", "js/engine.js", "js/templates.js", "js/export.js", "js/projects.js", "js/trends.js", "js/stats.js", "js/llm.js", "js/agent.js", "js/vendor/mp4-muxer.js",
  "fonts/ArefRuqaa-Bold.ttf", "fonts/Amiri-Bold.ttf",
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/mark-96.png", "icons/monochrome-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET") return;
  // طلبات فيها مفتاح (الوكيل ومزوّدين الذكاء الاصطناعي): دايماً من النت، وما بتنحفظ أبداً
  if (r.headers.has("authorization") || r.headers.has("x-goog-api-key") || r.headers.has("x-api-key")) return;
  // الفيديوهات (v/) ومعاينات المكتبة (lib/*.mp4) كبيرة: من النت مباشرة، بلا كاش التطبيق
  if (/\/v\/[^/]+\.(mp4|bin)$/.test(u.pathname) || /\/lib\/[^/]+\.mp4$/.test(u.pathname)) return;
  // طلبات GitHub (الربط من التطبيق): دايماً من النت
  if (u.hostname === "api.github.com") return;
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
  // ملفات التطبيق (css/js): من النت أولاً لحتى التحديث يوصل، ومن الكاش إذا ما في نت
  if (u.origin === location.origin && /\/(css|js)\/([^/]+|vendor\/[^/]+)$/.test(u.pathname)) {
    e.respondWith(fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); } return res; }).catch(() => caches.match(r)));
    return;
  }
  // الباقي (خطوط، أيقونات، صور المكتبة، خط Google): من الكاش أولاً
  e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => {
    if (res.ok || res.type === "opaque") { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); }
    return res;
  })));
});
