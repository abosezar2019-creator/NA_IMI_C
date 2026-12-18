// المكتبة: لقطات وصور مرخّصة جابها كشّاف اللقطات، وكل وحدة انشافت بالعين قبل ما توصل لهون
import { $, S, L, esc, ICON, act, on, emit, lib, LS, sheet, closeTop, toast, vib, seg, segVal, themeName, fmtDate, acct } from "./core.js";
import { favs, send, libItem } from "./ui.js";
import * as gh from "./gh.js";

let kind = "video", theme = "";
const licLine = it => it.provider === "Pexels" ? L("رخصة Pexels: مجانية للاستعمال والتعديل، وما بدها ذكر المصدر.", "Pexels License: free to use and edit, no attribution needed.") : L("رخصة Pixabay: مجانية للاستعمال والتعديل بالمنشورات، وما بدها ذكر المصدر.", "Pixabay Content License: free to use and edit in posts, no attribution needed.");
const card = (it, fav, attr = `data-act="libItem"`) => `<button type="button" ${attr} data-k="${esc(it.key)}" aria-label="${esc(themeName(it.theme))}"><div class="thumb">${it.thumb ? `<img src="${esc(it.thumb)}" alt="" loading="lazy" decoding="async">` : `<div class="ph lib">${ICON(it.kind === "photo" ? "image" : "video")}</div>`}</div>
  <span class="kind">${it.kind === "photo" ? L("صورة", "Photo") : it.dur ? it.dur + "s" : L("فيديو", "Video")}</span>${fav ? `<span class="fav">${ICON("heart")}</span>` : ""}<span class="meta"><span>${esc(themeName(it.theme))}</span><span>${esc(it.provider)}</span></span></button>`;
function filtered(k = kind, t = theme) {
  const f = favs(), hid = new Set(LS("naimi-hide") || []);
  return (lib().items || []).filter(it => !hid.has(it.key) && (k === "fav" ? f.has(it.key) : it.kind === k) && (!t || it.theme === t)).sort((a, b) => (b.no || 0) - (a.no || 0));
}
const themeChips = (cur, a = "libTheme") => { const th = (lib().themes || []).filter(t => (lib().items || []).some(it => it.theme === t.k)); return `<div class="scrollx">${[["", L("كل المحاور", "All themes")], ...th.map(t => [t.k, L(t.ar, t.en)])].map(([k, l]) => `<button type="button" class="chip" data-act="${a}" data-k="${k}" aria-pressed="${cur === k}">${esc(l)}</button>`).join("")}</div>`; };

// embedded: جوّا قسم المونتاج (تبويب «اللقطات»)، بلا العنوان الكبير
export function render(el, embedded) {
  const L0 = lib(), items = L0.items || [], open = (L0.wishes || []).filter(w => w.status === "open"), f = favs();
  el.innerHTML = `${embedded ? "" : `<div class="big-title"><span class="cal">${L("المكتبة", "Library")}</span><h1>${L("لقطات مرخّصة", "Licensed clips")}</h1></div>`}
  <div class="card scout"><span class="bot">${ICON("bot")}</span><div><b>${L("كشّاف اللقطات", "Clip scout")}</b><p class="mute small">${L(`${items.length} لقطة جاهزة${L0.pending ? ` · ${L0.pending} عم تنراجع` : ""}${L0.updated ? ` · آخر تحديث ${esc(fmtDate(L0.updated, { dateStyle: "medium" }))}` : ""}`, `${items.length} ready${L0.pending ? ` · ${L0.pending} in review` : ""}${L0.updated ? ` · updated ${esc(fmtDate(L0.updated, { dateStyle: "medium" }))}` : ""}`)}</p></div>
    <p class="small mute" style="grid-column:1/-1">${L("بيجيب من Pixabay وPexels بس، وكل لقطة بتنشاف بالعين: لا قُبَل ولا لبس كاشف ولا ماركات ولا وجوه واضحة. المصدر والرخصة مسجّلين مع كل وحدة.", "Only from Pixabay and Pexels, and every clip is checked by eye: no kisses, revealing clothes, brands or clear faces. Source and license are logged for each.")}</p>
    <button type="button" class="pri" style="grid-column:1/-1" data-act="wishOpen">${ICON("search")} ${L("اطلب لقطات معيّنة", "Request specific clips")}</button>
    ${open.length ? `<p class="small" style="grid-column:1/-1">${ICON("refresh", "i")} ${L("عم يدوّر على:", "Looking for:")} ${open.map(w => esc(w.label || w.q)).join("، ")}</p>` : ""}</div>
  ${seg("libKind", kind, [["video", L("فيديو", "Videos")], ["photo", L("صور", "Photos")], ["fav", L(`المفضّلة ${f.size || ""}`, `Favorites ${f.size || ""}`)]])}
  ${themeChips(theme)}
  <div id="lgrid"></div>`;
  drawGrid();
}
function drawGrid() {
  const host = $("lgrid"); if (!host) return;
  const list = filtered(), f = favs();
  host.innerHTML = list.length ? `<div class="lgrid">${list.map(it => card(it, f.has(it.key))).join("")}</div>`
    : `<div class="card empty">${ICON(kind === "fav" ? "heart" : "library")}<p>${kind === "fav" ? L("اضغط ♡ على أي لقطة لتحفظها هون.", "Tap ♡ on any clip to keep it here.") : S.demo ? L("بالنسخة الحقيقية بتلاقي هون كل اللقطات.", "The real copy has all the clips here.") : L("ما في لقطات بهالمحور لسا. اطلبها من الكشّاف.", "No clips for this theme yet. Ask the scout.")}</p></div>`;
}
on("seg:libKind", v => { kind = v; drawGrid(); });
act("libTheme", b => { theme = b.dataset.k; b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); drawGrid(); });

function openItem(key) {
  const it = libItem(key); if (!it) return; const f = favs().has(key), vid = it.preview && /\.mp4$/.test(it.preview);
  sheet(`${it.preview ? (vid ? `<div class="tease" data-act="libFull"><video class="player" src="${esc(it.preview)}" poster="${esc(it.thumb || "")}" muted autoplay playsinline preload="auto" data-teaser="1"></video><span class="tlabel">${ICON("play")} ${L("اكبس لتشوفها كاملة", "Tap to watch it all")}</span></div>` : `<img class="player" src="${esc(it.preview)}" alt="" style="object-fit:contain">`) : `<div class="stagewrap"><div class="thumb" style="border-radius:1rem"><div class="ph lib">${ICON("image")}</div></div></div>`}
    <div class="between"><div><b>${esc(themeName(it.theme))}</b> · <span class="mute small">${it.kind === "photo" ? L("صورة", "Photo") : L(`فيديو ${it.dur || ""} ثانية`, `${it.dur || ""}s video`)} · ${it.w}×${it.h}</span></div><button type="button" class="rb" data-act="libFav" data-k="${esc(key)}" aria-pressed="${f}" aria-label="${L("المفضّلة", "Favorite")}" style="${f ? "color:#ff5c7a" : ""}">${ICON("heart")}</button></div>
    <div class="lic">${ICON("shield")}<span>${esc(licLine(it))}<br><span class="mute">${L("من", "By")} <a href="${esc(it.user_url || it.page)}" target="_blank" rel="noopener">${esc(it.user || "")}</a> ${L("على", "on")} <a href="${esc(it.page)}" target="_blank" rel="noopener">${esc(it.provider)}</a> · ${L("رقم", "No.")} ${it.no}</span></span></div>
    ${it.tags ? `<p class="tiny mute ltr">${esc(it.tags.split(",").slice(0, 10).join(", "))}</p>` : ""}
    <button type="button" class="pri" data-act="libMake" data-k="${esc(key)}">${ICON("wand")} ${L("اعمل فيديو فيها", "Make a video with it")}</button>
    <div class="row"><a class="plain grow" href="${esc(it.page)}" target="_blank" rel="noopener"><button type="button" class="full">${ICON("link")} ${L("صفحة المصدر", "Source page")}</button></a><button type="button" class="grow" data-act="libHide" data-k="${esc(key)}">${ICON("eye")} ${L("ما بدي ياها", "Not for me")}</button></div>`);
  teaser(document.querySelector("#sheet video[data-teaser]"));
}
act("libItem", b => openItem(b.dataset.k));
// اللقطة بالمكتبة: 3 ثواني مميّزة من نصّها بتلف لحالها، وبالكبس بتشتغل كاملة
function teaser(vd) {
  if (!vd) return; let st = 0;
  const seek = () => { const d = vd.duration; if (!isFinite(d) || d <= 0) return; st = d > 4.5 ? Math.max(0, d / 2 - 1.5) : 0; try { vd.currentTime = st; } catch {} };
  vd.readyState >= 1 ? seek() : vd.addEventListener("loadedmetadata", seek, { once: true });
  vd.addEventListener("timeupdate", () => { if (vd.dataset.teaser && vd.currentTime >= st + 3) vd.currentTime = st; });
  vd.addEventListener("ended", () => { if (vd.dataset.teaser) { vd.currentTime = st; vd.play().catch(() => {}); } });
}
act("libFull", b => {
  const vd = b.querySelector("video"); if (!vd?.dataset.teaser) return;
  delete vd.dataset.teaser; b.removeAttribute("data-act"); b.querySelector(".tlabel")?.remove();
  vd.loop = true; vd.controls = true; vd.currentTime = 0; vd.play().catch(() => {});
});
act("libFav", b => { const f = favs(), k = b.dataset.k; f.has(k) ? f.delete(k) : f.add(k); LS("naimi-favs", [...f]); vib(8); b.setAttribute("aria-pressed", f.has(k)); b.style.color = f.has(k) ? "#ff5c7a" : ""; drawGrid(); toast(f.has(k) ? L("انحفظت بالمفضّلة", "Saved to favorites") : L("انشالت من المفضّلة", "Removed from favorites")); });
act("libHide", b => { const h = new Set(LS("naimi-hide") || []); h.add(b.dataset.k); LS("naimi-hide", [...h]); closeTop(); drawGrid(); toast(L("خبّيتها. الفريق ما رح يقترحها عليك من هون.", "Hidden. It won't be suggested to you here.")); });
act("libMake", b => { const k = b.dataset.k; closeTop(); emit("make-with", k); });

/* اختيار لقطة لفيديو (من الاستوديو أو من تبديل اللقطة) */
let PICK = null, pkKind = "video", pkTheme = "";
on("pick-clip", o => {
  PICK = o; pkTheme = o.theme || "";
  if (!(lib().items || []).length) { toast(L("المكتبة فاضية بالنسخة التجريبية", "The library is empty in the demo")); return; }
  sheet(`<h2>${L("اختار لقطة", "Pick a clip")} <small>${L("كلها مرخّصة ومراجَعة", "All licensed and checked")}</small></h2>
    ${seg("pkKind", pkKind, [["video", L("فيديو", "Videos")], ["photo", L("صور", "Photos")], ["fav", L("المفضّلة", "Favorites")]])}${themeChips(pkTheme, "pkTheme")}<div id="pkGrid"></div>`, { onClose: () => { PICK = null; } });
  pkDraw();
});
function pkDraw() { const h = $("pkGrid"); if (!h) return; const list = filtered(pkKind, pkTheme), f = favs(); h.innerHTML = list.length ? `<div class="lgrid">${list.map(it => card(it, f.has(it.key), `data-act="pkUse"`)).join("")}</div>` : `<p class="mute small">${L("ما في شي هون.", "Nothing here.")}</p>`; }
on("seg:pkKind", v => { pkKind = v; pkDraw(); });
act("pkTheme", b => { pkTheme = b.dataset.k; b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); pkDraw(); });
act("pkUse", b => { const it = libItem(b.dataset.k), p = PICK; if (it && p) { vib(8); p.onPick(it); } });

/* طلب لقطات: بيروح لـ wishes.json، والكشّاف بيشتغل عليه لحاله */
const WISH_EX = [["night rain window", "شتي عالشباك بالليل", "rain on a window at night"], ["coffee cup steam", "فنجان قهوة وبخار", "steaming coffee cup"], ["city lights bokeh", "أضواء مدينة", "city lights bokeh"], ["sea waves night", "موج بالليل", "night waves"], ["candle flame dark", "شمعة بالعتمة", "candle in the dark"]];
function wishSheet(pre = {}) {
  sheet(`<h2>${L("اطلب لقطات", "Request clips")}</h2><p class="mute small">${L("اكتب شو بدك بالإنكليزي إذا فيك (البحث بـ Pixabay وPexels أدق هيك)، أو اختار مثال.", "Describe it (English searches work best on Pixabay and Pexels), or pick an example.")}</p>
    <label>${L("شو بدك يجيب؟", "What should it find?")}<input id="wq" maxlength="60" dir="ltr" value="${esc(pre.q || "")}" placeholder="night rain window"></label>
    <div class="chips">${WISH_EX.map(([q, a, e]) => `<button type="button" class="chip" data-act="wEx" data-q="${q}">${esc(L(a, e))}</button>`).join("")}</div>
    <label>${L("اسمها بالتطبيق (اختياري)", "Label in the app (optional)")}<input id="wl" maxlength="40" value="${esc(pre.label || "")}"></label>
    ${seg("wKind", pre.kind || "video", [["video", L("فيديو", "Videos")], ["photo", L("صور", "Photos")]])}
    <label>${L("كم وحدة", "How many")}: <b id="wnV">4</b><input type="range" id="wn" min="2" max="8" value="4" data-inp="wnOut"></label>
    <button type="button" class="pri" data-act="wishGo">${ICON("send")} ${L("ابعت للكشّاف", "Send to the scout")}</button>
    <p class="hint">${L("الكشّاف بيجيبها، والفريق بيشوفها بالعين قبل ما تبيّن بالمكتبة.", "The scout fetches them, and the team checks them by eye before they show in the library.")}</p>`);
}
on("wish", o => wishSheet(o)); act("wishOpen", () => wishSheet());
act("wEx", b => { $("wq").value = b.dataset.q; $("wl").value = b.textContent; });
act("wnOut", b => { $("wnV").textContent = b.value; });
act("wishGo", async () => {
  const q = $("wq").value.trim(), label = $("wl").value.trim() || q, k = segVal($("sheet"), "wKind"), n = +$("wn").value;
  if (!/^[\p{L}\p{N} ,'-]{3,60}$/u.test(q)) return toast(L("اكتب كلمتين عالأقل", "Write at least two words"));
  const w = { id: "w" + Date.now().toString(36), q, label, kind: k, n, at: new Date().toISOString().slice(0, 10), status: "open" };
  const ok = await send({ what: "wish", msg: `${L("طلب لقطات للمكتبة", "Clip request for the library")}\n${JSON.stringify(w)}`,
    gh: () => gh.editWishes(d => { d.wishes.push(w); }, "App: clip request"),
    local: () => { const L0 = lib(); (L0.wishes ||= []).push(w); emit("render"); } });
  if (ok) closeTop();
});
