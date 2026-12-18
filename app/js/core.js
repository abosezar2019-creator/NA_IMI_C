// النواة: الحالة، الإعدادات، اللغة، الأيقونات، الأوراق والصفحات الطايرة (مع زر الرجوع بالموبايل)، والأزرار.
export const $ = id => document.getElementById(id);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const LS = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || "null"); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { return null; } };
export const vib = p => navigator.vibrate?.(p);
export const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- الإعدادات ---------- */
export const DEFAULTS = { lang: "ar", theme: "auto", ui: "plex", cal: "ruqaa", size: 1, motion: true, autolock: 120, acct: 0 };
export const SET = { ...DEFAULTS, ...(LS("naimi-settings") || {}) };
export function setSetting(k, v) { SET[k] = v; LS("naimi-settings", SET); emit("settings", k); }
export const L = (ar, en) => SET.lang === "en" ? en : ar;   // كل نص بالتطبيق: عربي، إنكليزي

/* ---------- الحالة ---------- */
export const S = { data: null, demo: true, open: false, build: "" };
export function acct() { const a = S.data?.accounts || []; return a[Math.min(SET.acct || 0, a.length - 1)] || { videos: [], ideas: [], hashtags: [], profile: {}, prefs: {} }; }
export const videos = () => acct().videos || [];
export const prefs = () => ({ to_mix: "balanced", moods: [], themes_more: [], themes_less: [], format: "lyrics", look: "warm", font: "ruqaa", tag: "إلك وبس", per_week: 5, post_days: [0, 2, 4, 5, 6], post_hour: 22, avoid: "", notes: "", ...(acct().prefs || {}) });
export const lib = () => S.data?.library || { items: [], themes: [], wishes: [], pending: 0 };
export const words = v => v.lyrics?.length ? v.lyrics : [v.line1, v.line2].filter(Boolean);
export const posted = new Set(LS("posted") || []);
export const stOf = v => (!S.demo && posted.has(v.n)) || v.status === "posted" ? "posted" : v.status;
export function themeName(k) { const t = lib().themes.find(x => x.k === k); return t ? L(t.ar, t.en) : k === "wish" ? L("طلبك", "Your request") : k || ""; }

/* تحويل البيانات القديمة (نسخة 1) للشكل الجديد */
export function normalize(d) {
  if (!d) return d;
  if (!d.accounts) d = { v: 1, demo: d.demo, build: "", accounts: [{ id: "na_imi_1", handle: d.account || "@na_imi_1", name: "NA_IMI", platform: "instagram", url: "https://www.instagram.com/na_imi_1/", ...d, ideas: [], prefs: {} }], library: { items: [], themes: [], wishes: [], pending: 0 } };
  d.library = { items: [], themes: [], wishes: [], pending: 0, ...(d.library || {}) };
  return d;
}

/* ---------- أحداث بسيطة ---------- */
const BUS = {};
export const on = (e, f) => (BUS[e] ||= []).push(f);
export const emit = (e, x) => (BUS[e] || []).forEach(f => { try { f(x); } catch (err) { console.error(err); } });

/* ---------- أيقونات ---------- */
const P = {
  home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  page: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8"/>',
  studio: '<path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8l1.4 1.4M17.8 6.2l1.4-1.4M12.2 6.2L10.8 4.8M3 21l9-9"/><path d="M12.2 11.8l1.4 1.4"/>',
  library: '<rect x="2" y="5" width="15" height="14" rx="2"/><path d="M17 10l5-3v10l-5-3"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
  unlock: '<rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 7.6-1.7"/>',
  fp: '<path d="M6.5 6.8A7.5 7.5 0 0 1 19.5 12v1"/><path d="M4.5 10a7.6 7.6 0 0 0-.3 2v1.5"/><path d="M8.5 20a14 14 0 0 0 1-5.5V12a2.5 2.5 0 0 1 5 0v1.5"/><path d="M12 12v2.5A15 15 0 0 1 10.8 21"/><path d="M15.5 17.5a19 19 0 0 1-.8 3.2"/><path d="M7 16.5c.2-1 .3-2 .3-3V12a4.7 4.7 0 0 1 9.4 0v2"/><path d="M19.4 16.5c.1-.6.1-1.2.1-1.8"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', back: '<path d="M15 18l-6-6 6-6"/>', chev: '<path d="M9 18l6-6-6-6"/>',
  check: '<path d="M20 6L9 17l-5-5"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
  play: '<path d="M6 4l14 8-14 8z"/>', image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
  video: '<rect x="2" y="5" width="15" height="14" rx="2"/><path d="M17 10l5-3v10l-5-3"/>',
  send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/>',
  up: '<path d="M7 10v11M15 5.9L14 10h5.8a2 2 0 0 1 2 2.3l-1.4 7a2 2 0 0 1-2 1.7H7V10l4-8a2.4 2.4 0 0 1 2 2.6z"/><path d="M3 10h4v11H3z"/>',
  down: '<path d="M17 14V3M9 18.1L10 14H4.2a2 2 0 0 1-2-2.3l1.4-7A2 2 0 0 1 5.6 3H17v11l-4 8a2.4 2.4 0 0 1-2-2.6z"/><path d="M21 14h-4V3h4z"/>',
  wand: '<path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8l1.4 1.4M17.8 6.2l1.4-1.4M12.2 6.2L10.8 4.8M3 21l9-9"/>',
  sparkle: '<path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3L8 21M16 3l-2 18"/>', copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>', upload: '<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
  type: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>', palette: '<circle cx="13.5" cy="6.5" r="1.5"/><circle cx="17.5" cy="10.5" r="1.5"/><circle cx="8.5" cy="7.5" r="1.5"/><circle cx="6.5" cy="12.5" r="1.5"/><path d="M12 2a10 10 0 0 0 0 20c1 0 1.7-.8 1.7-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.4-.7-.4-1.1 0-.9.8-1.7 1.7-1.7H16a6 6 0 0 0 6-6C22 6 17.5 2 12 2z"/>',
  cloud: '<path d="M18 10h-1.3A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/>', sync: '<path d="M21 2v6h-6M3 22v-6h6"/><path d="M3.5 9a9 9 0 0 1 15-3.4L21 8M3 16l2.5 2.4A9 9 0 0 0 20.5 15"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>', bug: '<rect x="8" y="6" width="8" height="14" rx="4"/><path d="M19 7l-3 2M5 7l3 2M19 19l-3-2M5 19l3-2M20 13h-4M4 13h4M10 4l1 2M14 4l-1 2"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>', shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>', refresh: '<path d="M23 4v6h-6"/><path d="M20.5 15a9 9 0 1 1-2.1-9.4L23 10"/>',
  star: '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>', music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>',
  github: '<path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.9a3.4 3.4 0 0 0-.9-2.6c3.1-.4 6.4-1.5 6.4-7A5.4 5.4 0 0 0 20 4.8 5 5 0 0 0 19.9 1S18.7.6 16 2.5a13.4 13.4 0 0 0-7 0C6.3.6 5.1 1 5.1 1A5 5 0 0 0 5 4.8a5.4 5.4 0 0 0-1.5 3.7c0 5.4 3.3 6.6 6.4 7A3.4 3.4 0 0 0 9 18.1V22"/>',
  pin: '<path d="M12 17v5M5 17h14l-2-4V5H7v8z"/>', eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  shuffle: '<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>', mood: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
  phone: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>', bulb: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
  bot: '<rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><path d="M12 7v4M8 16h.01M16 16h.01"/>',
  ig: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8"/>',
  film: '<rect x="2" y="3" width="20" height="18" rx="2.5"/><path d="M7 3v18M17 3v18M2 8h5M2 16h5M17 8h5M17 16h5M7 12h10"/>',
  flame: '<path d="M12 22c4.4 0 7-2.9 7-6.9 0-3.2-2-5.6-3.6-7.4-.5 1.9-1.5 3-2.6 3.6.3-3.6-1.3-6.6-4.3-8.3.3 3.2-1.4 5.2-3 7.1C4.4 11.4 5 13.5 5 15.1 5 19.1 7.6 22 12 22z"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/>',
  gauge: '<path d="M12 14l4-4"/><path d="M3.3 19a10 10 0 1 1 17.4 0"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>', redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
  split: '<path d="M12 2v20M6 7l-4 5 4 5M18 7l4 5-4 5"/>', move: '<path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/>',
  pause: '<path d="M7 4h3v16H7zM14 4h3v16h-3z"/>', drop: '<path d="M12 2.7l5.7 5.7a8 8 0 1 1-11.4 0z"/>',
  trans: '<rect x="2" y="6" width="8" height="12" rx="1.5"/><rect x="14" y="6" width="8" height="12" rx="1.5"/><path d="M10 12h4"/>', font: '<path d="M4 20l6.5-16h3L20 20M7.2 13.5h9.6"/>',
  hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 10.5V4a1.5 1.5 0 0 1 3 0v6.5M14 10.5V5.5a1.5 1.5 0 0 1 3 0V12M17 10a1.5 1.5 0 0 1 3 0v4a8 8 0 0 1-8 8h-1a7 7 0 0 1-5.3-2.4l-2.9-3.4a1.6 1.6 0 0 1 2.4-2.1L8 18"/>',
};
export const ICON = (n, cls = "i") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ""}</svg>`;

/* ---------- رسائل صغيرة ونسخ ---------- */
export function toast(m, ms = 2000) { const t = $("toast"); t.textContent = m; t.classList.add("on"); clearTimeout(t._); t._ = setTimeout(() => t.classList.remove("on"), ms); }
export async function copy(txt, msg) {
  try { await navigator.clipboard.writeText(txt); } catch { const a = document.createElement("textarea"); a.value = txt; document.body.appendChild(a); a.select(); document.execCommand("copy"); a.remove(); }
  toast(msg || L("تم النسخ", "Copied")); vib(12);
}
// مشاركة (قائمة المشاركة بالموبايل)، وإذا ما في: نسخ
export async function share(text, msg, files) {
  if (navigator.share) { try { await navigator.share(files?.length && navigator.canShare?.({ files }) ? { text, files } : { text }); return true; } catch (e) { if (e.name === "AbortError") return false; } }
  await copy(text, msg || L("نُسخت، الصقها للفريق بالمحادثة", "Copied — paste it to the team in the chat")); return true;
}
export function download(name, text, type = "application/json") {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
// التواريخ بأسماء الشهور الشامية (كانون الأول…) وبأرقام متل باقي التطبيق
export const LOC = () => SET.lang === "en" ? "en-GB" : "ar-SY-u-nu-latn";
export const fmtDate = (d, opt) => new Date(d).toLocaleString(LOC(), opt || { dateStyle: "medium", timeStyle: "short" });

/* ---------- الأوراق (من تحت) والصفحات (كاملة) مع زر الرجوع ---------- */
const OV = [];   // {el, kind, onClose}
// كل طاير بيزيد خطوة بالتاريخ، فزر الرجوع بالموبايل بيسكّره. لما منسكّر من الكود منرجع خطوة، ومنستنى الرجوع يخلص قبل ما نزيد خطوة جديدة.
let backs = 0, queued = 0; const waiters = [];
// بيشغّل شي بعد ما يخلص الرجوع (متل تغيير القسم)، لحتى ما يتلخبط التاريخ
export function afterBack(fn) { if (backs) waiters.push(fn); else fn(); }
function pushOv(o) { OV.push(o); if (backs) queued++; else history.pushState({ ov: 1 }, ""); }
function finish(o) {
  o.el.classList.remove("on");
  if (o.kind === "sheet") $("scrim").classList.toggle("on", OV.some(x => x.kind === "sheet"));
  o.el.querySelectorAll("video").forEach(v => { try { v.pause(); } catch {} });
  emit("ovclose", o);
  const f = o.onClose; o.onClose = null; f?.();
  if (o.kind === "panel") setTimeout(() => { if (!o.el.classList.contains("on")) o.el.innerHTML = ""; }, 400);
}
addEventListener("popstate", () => {
  if (backs) { if (--backs === 0) { for (; queued; queued--) history.pushState({ ov: 1 }, ""); waiters.splice(0).forEach(f => f()); } return; }
  const o = OV.pop(); if (o) finish(o);
});
export function closeTop() { const o = OV.pop(); if (!o) return; finish(o); backs++; history.back(); }
export function closeAll() { while (OV.length) closeTop(); }
export const overlayOpen = () => OV.length > 0;

// ورقة من تحت. إذا في وحدة مفتوحة، المحتوى بيتبدّل بدون ما ينزاد رجوع.
export function sheet(html, opt = {}) {
  const el = $("sheet"), cur = OV.find(o => o.el === el);
  el.innerHTML = `<div class="grab"></div><button type="button" class="x" data-close="1" aria-label="${L("سكّر", "Close")}">${ICON("x")}</button>${html}`;
  el.scrollTop = 0;
  if (cur) { const f = cur.onClose; cur.onClose = opt.onClose || null; if (f && f !== opt.onClose && !opt.keepClose) f(); }
  else { el.classList.add("on"); $("scrim").classList.add("on"); pushOv({ el, kind: "sheet", onClose: opt.onClose }); }
  return el;
}
// صفحة كاملة (أدوات الاستوديو والإعدادات)
export function panel(title, html, opt = {}) {
  const el = document.createElement("div");
  el.className = "panel"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
  el.innerHTML = `<div class="bar"><button type="button" class="back" data-close="1" aria-label="${L("رجوع", "Back")}">${ICON("back")}</button><b>${esc(title)}</b></div><div class="in">${html}</div>${opt.foot ? `<div class="foot">${opt.foot}</div>` : ""}`;
  document.body.appendChild(el);
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("on")));
  pushOv({ el, kind: "panel", onClose: () => { opt.onClose?.(); setTimeout(() => el.remove(), 400); } });
  return el;
}
// بيرجّع العنصر الطاير يلي فوق كلشي (لنعرف وين نرسم من جديد)
export const topOverlay = () => OV[OV.length - 1]?.el || null;

/* ---------- الأزرار: data-act="اسم" ---------- */
const ACTS = {};
export const act = (name, fn) => { ACTS[name] = fn; };
document.addEventListener("click", e => {
  const c = e.target.closest("[data-close]");
  if (c) { e.preventDefault(); closeTop(); return; }
  const b = e.target.closest("[data-act]");
  if (!b || b.disabled) return;
  const f = ACTS[b.dataset.act];
  if (f) { e.preventDefault(); f(b, e); }
});
document.addEventListener("change", e => { const b = e.target.closest("[data-chg]"); if (b && ACTS[b.dataset.chg]) ACTS[b.dataset.chg](b, e); });
document.addEventListener("input", e => { const b = e.target.closest("[data-inp]"); if (b && ACTS[b.dataset.inp]) ACTS[b.dataset.inp](b, e); });
$("scrim")?.addEventListener("click", closeTop);

/* ---------- أدوات صغيرة للقوالب ---------- */
export const seg = (name, val, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button type="button" data-act="seg" data-k="${name}" data-v="${esc(v)}" aria-pressed="${String(v) === String(val)}">${l}</button>`).join("")}</div>`;
act("seg", b => { b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); emit("seg:" + b.dataset.k, b.dataset.v); });
export const segVal = (root, name) => root.querySelector(`[data-k="${name}"][aria-pressed=true]`)?.dataset.v;
export const swt = (id, on, attrs = "") => `<span class="sw"><input type="checkbox" id="${id}" ${on ? "checked" : ""} ${attrs}><i></i></span>`;
export const ring = (val, max, l) => { const C = 2 * Math.PI * 28, o = C * (1 - (max ? Math.min(1, val / max) : 0)); return `<div class="ring"><svg viewBox="0 0 68 68"><circle class="bgc" cx="34" cy="34" r="28"/><circle class="fgc" cx="34" cy="34" r="28" stroke-dasharray="${C}" stroke-dashoffset="${o}"/></svg><b>${val}</b><span>${l}</span></div>`; };
export const MOODS = [["دفا", "Warmth"], ["شوق", "Longing"], ["وعد", "Promise"], ["اعتراف", "Confession"], ["ضحكة", "Joy"], ["ليل", "Night"], ["تفاصيل", "Details"], ["مطر", "Rain"]];
export const moodName = m => { const x = MOODS.find(([a]) => a === m); return x ? L(x[0], x[1]) : m; };
export const TO = [["إلها", "To her"], ["إله", "To him"], ["للتنين", "For both"]];
export const toName = t => { const x = TO.find(([a]) => a === t); return x ? L(x[0], x[1]) : (t || ""); };
export const DAYS = () => SET.lang === "en" ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] : ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
