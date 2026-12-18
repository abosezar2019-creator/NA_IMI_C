// التشغيل: البيانات، التنقّل بين الأقسام، القفل التلقائي، نشاط الفريق، المشاركة للتطبيق، والتحديثات
import { $, S, SET, L, LOC, esc, ICON, act, on, emit, normalize, closeAll, overlayOpen, toast, sheet, closeTop, LS, share, afterBack, acct, videos } from "./core.js";
import { applyTheme, applyFonts } from "./fx.js";
import { lockSheet, lockNow, unlock, refreshReal } from "./lock.js";
import * as home from "./home.js";
import * as page from "./page.js";
import * as studio from "./studio.js";
import "./library.js";
import * as edit from "./edit.js";
import * as trends from "./trends.js";
import * as agent from "./agent.js";
import * as settings from "./settings.js";
import * as gh from "./gh.js";
import { nextVideo } from "./ui.js";
import { agentName } from "./llm.js";

const VIEWS = { home, page, agent, edit, trends, settings };
const NAMES = { home: ["الرئيسية", "Home"], page: ["صفحتي", "My page"], edit: ["المونتاج", "Editor"], trends: ["الترندات", "Trends"], settings: ["الإعدادات", "Settings"] };
const TAB_ICON = { home: "home", page: "page", agent: "bot", edit: "film", trends: "flame", settings: "settings" };
const nm = k => k === "agent" ? agentName() : L(...NAMES[k]);   // الوكيل بالاسم يلي إنت اخترته
let cur = "home", DEMO = null, after = null, lastLoad = 0, pillFn = null;

/* ---------- الواجهة الثابتة ---------- */
function chrome() {
  const en = SET.lang === "en", h = document.documentElement;
  h.lang = SET.lang; h.dir = en ? "ltr" : "rtl";
  $("tabs").innerHTML = Object.keys(VIEWS).map(k => `<a href="#${k}" data-t="${k}" class="${k === cur ? "on" : ""}"${k === cur ? ' aria-current="page"' : ""}>${ICON(TAB_ICON[k])}<span>${esc(nm(k))}</span></a>`).join("");
  $("tabs").setAttribute("aria-label", L("الأقسام", "Sections"));
  $("ttl").textContent = nm(cur);
  $("who").innerHTML = `<b>NA_IMI</b><small>${esc(acct().handle || "@na_imi_1")}</small>`;
  lockUI();
}
function lockUI() {
  const b = $("lockBtn"), open = !S.demo && !S.open;
  b.innerHTML = ICON(S.open ? "fp" : open ? "unlock" : "lock"); b.classList.toggle("open", open);
  b.setAttribute("aria-label", S.open ? L("القفل والبصمة", "Lock & fingerprint") : open ? L("مفتوح، اضغط لتقفل", "Unlocked — tap to lock") : L("مقفول، اضغط لتفتح", "Locked — tap to unlock"));
}
function renderView(k) { try { VIEWS[k].render($(k)); } catch (e) { console.error(e); $(k).innerHTML = `<div class="card"><p class="err">${L("صار خطأ بهالقسم. بلّغ عنه من الإعدادات.", "Something went wrong in this section. Report it in Settings.")}</p></div>`; } $(k).dataset.r = "1"; }
function renderAll() { for (const k in VIEWS) $(k).dataset.r = ""; renderView(cur); }

/* ---------- التنقّل ---------- */
function route() {
  let h = location.hash.slice(1).split("?")[0];
  // روابط قديمة واختصارات: بتفتح القسم والتبويب الصح
  const SUB = { videos: ["page", "videos", "all"], review: ["page", "videos", "review"], week: ["page", "plan"], plan: ["page", "plan"], team: ["page", "team"], stats: ["page", "stats"], analytics: ["page", "stats"], studio: ["edit", "team"], library: ["edit", "clips"], new: ["edit", "make"] }[h];
  if (SUB) { (SUB[0] === "page" ? page : edit).setSub(SUB[1], SUB[2]); $(SUB[0]).dataset.r = ""; history.replaceState(null, "", "#" + SUB[0]); h = SUB[0]; }
  if (["next", "unlock", "propose", "batch"].includes(h)) { after = h; history.replaceState(null, "", "#home"); h = "home"; }
  const v = VIEWS[h] ? h : "home";
  if (v !== cur) { cur = v; scrollTo(0, 0); }
  for (const k in VIEWS) $(k).classList.toggle("on", k === v);
  document.querySelectorAll("#tabs a").forEach(a => { a.classList.toggle("on", a.dataset.t === v); a.toggleAttribute("aria-current", a.dataset.t === v); });
  $("ttl").textContent = nm(v);
  if (!$(v).dataset.r && S.data) renderView(v);
  runAfter();
}
function runAfter() {
  if (!after || !S.data) return; const a = after; after = null;
  if (a === "unlock") unlock();
  else if (a === "propose") document.querySelector('[data-act="propose"]')?.click();
  else if (a === "batch") page.openBatch();
  else if (a === "next") { const v = nextVideo(); v ? page.openVideo(v.n) : toast(L("ما في فيديو جاي", "No next video")); }
}
addEventListener("hashchange", route);
addEventListener("scroll", () => $("hdr").classList.toggle("scrolled", scrollY > 24), { passive: true });
act("goTab", b => { closeAll(); afterBack(() => { location.hash = "#" + b.dataset.t; }); });
$("lockBtn").onclick = () => lockSheet();
$("actPill").onclick = () => pillFn?.();

/* ---------- البيانات ---------- */
function setData(d, demo) { S.data = normalize(d); S.demo = !!demo || !!S.data.demo; lastLoad = Date.now(); chrome(); renderAll(); runAfter(); }
async function load(first) {
  try { const r = await fetch("data/open.json", { cache: "no-cache" }); if (r.ok) { S.open = true; setData(await r.json(), false); return; } } catch {}
  try { const r = await fetch("data/demo.json", { cache: "no-cache" }); DEMO = await r.json(); if (S.demo || !S.data) setData(structuredClone(DEMO), true); }
  catch { if (first) { toast(L("ما قدرت حمّل المعلومات. تأكد من النت.", "Couldn't load the data. Check your connection.")); if (!S.data) setData({ demo: true }, true); } }
}
async function refresh(quiet) {
  if (!S.demo && !S.open) {
    try { const d = await refreshReal(); if (d) { setData(d, false); if (!quiet) toast(L("تحدّثت ✅", "Updated ✅")); return; } } catch {}
    if (!quiet) toast(L("اقفل وافتح من جديد لتجيب آخر نسخة", "Lock and unlock again to get the latest"));
    return;
  }
  await load(); if (!quiet) toast(L("تحدّثت ✅", "Updated ✅"));
}
on("data", d => setData(d, false));
on("lock-now", () => { closeAll(); setData(structuredClone(DEMO || { demo: true }), true); });
on("render", renderAll); on("render-bg", renderAll);
on("relang", () => { chrome(); renderAll(); });
on("refresh", () => refresh(false));
on("lock", () => { lockUI(); if (cur === "settings" || cur === "home") renderView(cur); });
on("gh", () => { renderAll(); poll(true); });
on("ai", chrome);   // اسم الوكيل تغيّر: بيتغيّر بالشريط تحت

/* ---------- القفل التلقائي والرجوع للتطبيق ---------- */
let hiddenAt = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (hiddenAt && !S.open && !S.demo && Date.now() - hiddenAt > SET.autolock * 1000) { lockNow(L("انقفلت لحالها", "Locked automatically")); return; }
  if (Date.now() - lastLoad > 90e3) refresh(true);
  poll();
});

/* ---------- شو عم يشتغل الفريق (إذا GitHub مربوط) ---------- */
let pollT = 0, hot = 0, wasLive = false;
on("gh-write", () => { hot = Date.now(); poll(true); });
async function poll(now) {
  clearTimeout(pollT);
  if (!gh.connected() || (S.demo && !S.open) || document.hidden) { $("actPill").hidden = true; return; }
  try {
    const a = await gh.activity(), live = a.live.length > 0;
    $("actPill").hidden = !live; if (live) $("actPill").innerHTML = `<span class="spin"></span>${esc(a.live[0].label)}`;
    pillFn = () => sheet(`<h2>${L("الفريق عم يشتغل", "The team is working")}</h2>${a.live.map(r => `<div class="copyrow"><span>${esc(r.label)}<br><small class="mute">${esc(new Date(r.at).toLocaleTimeString(LOC(), { timeStyle: "short" }))}</small></span><span class="spin"></span></div>`).join("") || `<p class="mute">${L("ما في شي شغّال هلّق.", "Nothing running now.")}</p>`}<p class="hint">${L("لما يخلص، المعلومات هون بتتحدّث لحالها.", "When it finishes, the data here updates by itself.")}</p>`);
    if (wasLive && !live) setTimeout(() => refresh(true).then(() => toast(L("✅ وصل التحديث من الفريق", "✅ The team's update is in"))), 20e3);
    wasLive = live;
  } catch { $("actPill").hidden = true; }
  const busy = wasLive || Date.now() - hot < 15 * 60e3;
  pollT = setTimeout(poll, busy ? 20e3 : 5 * 60e3);
}

/* ---------- لقطة وصلت بالمشاركة (من Pixabay أو Pexels أو أي تطبيق) ---------- */
const OK_SRC = /^https:\/\/(www\.)?(pexels\.com|pixabay\.com|mixkit\.co)\//i;
function handleShare() {
  const q = new URLSearchParams(location.search); if (!q.has("url") && !q.has("text") && !q.has("title")) return;
  const raw = [q.get("url"), q.get("text"), q.get("title")].filter(Boolean).join(" "), link = (raw.match(/https?:\/\/\S+/) || [""])[0];
  history.replaceState(null, "", location.pathname + location.hash);
  const ok = OK_SRC.test(link), usable = /^https:\/\/(www\.)?(pexels\.com|pixabay\.com)\//i.test(link);
  sheet(`<h2>${L("وصلت لقطة 🎬", "A clip arrived 🎬")}</h2>${link ? `<p class="ltr small" style="word-break:break-all">${esc(link)}</p>` : `<p class="mute small">${esc(raw)}</p>`}
    <p class="small ${ok ? "okline" : "err"}">${ok ? L("✅ المصدر مسموح، وبينسجّل رابطها مع الفيديو.", "✅ Allowed source; the link is logged with the video.") : L("⚠️ مسموح بس Pexels وPixabay وMixkit أو تصويرك. لا تستعمل لقطات من حسابات تانية.", "⚠️ Only Pexels, Pixabay, Mixkit or your own footage. Don't use clips from other accounts.")}</p>
    ${usable && !S.demo ? `<button type="button" class="pri" data-act="shMake" data-u="${esc(link)}">${ICON("wand")} ${L("اعمل فيديو فيها", "Make a video with it")}</button>` : ""}
    ${ok ? `<button type="button" data-act="shSend" data-u="${esc(link || raw)}">${ICON("send")} ${L("ابعتها للفريق", "Send it to the team")}</button>` : ""}`);
}
act("shMake", b => { const u = b.dataset.u; closeTop(); studio.openMaker({ clip: u }); });
act("shSend", b => share(`🎬 ${L("لقطة جديدة", "A new clip")}\n${b.dataset.u}`));

/* ---------- التثبيت والتحديثات ---------- */
addEventListener("beforeinstallprompt", e => { e.preventDefault(); home.setInstall(e); if (cur === "home" && S.data) renderView("home"); });
addEventListener("appinstalled", () => { home.setInstall(null); toast(L("انضاف NA_IMI لتطبيقاتك", "NA_IMI added to your apps")); if (cur === "home") renderView("home"); });
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  // نسخة جديدة من التطبيق: منفحص كل ما ينفتح، ومنحدّث أول ما يطلع منه صاحب الحساب (حتى ما نقاطع شي عم يعمله)
  const had = !!navigator.serviceWorker.controller; let stale = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (had) stale = true; });
  addEventListener("visibilitychange", () => { if (stale && document.visibilityState === "hidden" && !overlayOpen()) location.reload(); });
  addEventListener("load", () => navigator.serviceWorker.register("sw.js").then(r => addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") r.update().catch(() => {}); })).catch(() => {}));
}

/* ---------- البداية ---------- */
applyFonts(); applyTheme(); chrome(); route();
setInterval(() => { if (cur === "home") home.tick(); }, 1000);
load(true).then(() => { handleShare(); poll(); });
