// المحرّر: معاينة حيّة، خط زمني، و15 أداة (قوالب، مقاطع، كلام، الكلمتين، خط، حركة، فلتر، تعديل، تأثيرات، انتقال، سرعة، قص، مكان، صوت، مساعد)
import { $, S, L, esc, ICON, act, on, emit, acct, lib, sheet, panel, closeTop, toast, vib, copy, seg, MOODS, TO } from "./core.js";
import { Engine, total, timing, at, FILTERS, BGS, fontsReady, render, sampleLuma } from "./engine.js";
import { TPL, tplOf, applyTpl, colorClip, clipFromLib, uid, trendsFor } from "./templates.js";
import { putP, putM } from "./projects.js";
import { linesEditor, readLines, TAGS, validTag } from "./page.js";
import { bank, sendNew } from "./studio.js";
import { tags as hashtags, ctas, libItem } from "./ui.js";
import * as X from "./export.js";

let E = null;
const PX = 34;   // بكسل لكل ثانية بالخط الزمني
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const N = x => Math.round(x * 10) / 10;

/* ---------- الفتح والسكير ---------- */
export async function open(P) {
  if (E) return;
  E = { P, sel: 0, tool: "", undo: [], redo: [], urls: [], snapAt: 0, saveT: 0 };
  const { getM } = await import("./projects.js");
  for (const c of P.clips) if (c.media && !c.src) { const b = await getM(c.media).catch(() => null); if (b) { c.src = URL.createObjectURL(b); E.urls.push(c.src); } else { Object.assign(c, { kind: "color", bg: P.bg || "warm", missing: true }); } }
  const el = panel(P.name || L("مشروع", "Project"), `<div class="edv"><canvas id="edCv" width="540" height="${P.ratio === "4:5" ? 675 : 960}"></canvas><button type="button" class="edplay" id="edPlay" data-act="e-play" aria-label="${L("شغّل", "Play")}">${ICON("play")}</button></div>
    <div class="edtime"><span id="edT">0:00</span><input type="range" id="edSeek" min="0" max="100" value="0" step="1" data-inp="e-seek" aria-label="${L("الوقت", "Time")}"><span id="edTot">0:00</span></div>
    <div class="edtl" id="edTl"></div>
    <div class="edtool" id="edTool" hidden></div>
    <div class="edbar" id="edBar" role="toolbar">${Object.entries(TOOLS).map(([k, x]) => `<button type="button" data-act="e-tool" data-t="${k}" aria-pressed="false">${ICON(x.i)}<span>${L(...x.t)}</span></button>`).join("")}</div>`, { onClose: shut });
  el.classList.add("ed"); E.el = el;
  el.querySelector(".bar b").outerHTML = `<button type="button" class="nm" data-act="e-name">${esc(P.name || L("مشروع", "Project"))}</button>`;
  el.querySelector(".bar").insertAdjacentHTML("beforeend", `<span class="sp"></span><button type="button" data-act="e-undo" id="edUndo" aria-label="${L("تراجع", "Undo")}" disabled>${ICON("undo")}</button><button type="button" data-act="e-redo" id="edRedo" aria-label="${L("إعادة", "Redo")}" disabled>${ICON("redo")}</button><button type="button" class="pri exp" data-act="e-export">${ICON("download")} ${L("تصدير", "Export")}</button>`);
  E.eng = new Engine($("edCv"), { rtl: document.dir === "rtl" });
  E.eng.onTime = timeUI; E.eng.setProject(P);
  await fontsReady(); drawTL(); await E.eng.seek(0);
  if (P.clips.every(c => c.kind === "color") && !P.blankOk) tool("clips");
}
function shut() {
  if (!E) return; const e = E; E = null;
  clearTimeout(e.saveT); e.eng.pause(); saveNow(e).finally(() => { e.eng.destroy(); e.urls.forEach(u => URL.revokeObjectURL(u)); emit("edit-saved"); });
}
function thumbOf(cv) { try { const c = document.createElement("canvas"); c.width = 180; c.height = Math.round(180 * cv.height / cv.width); c.getContext("2d").drawImage(cv, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", .7); } catch { return ""; } }
async function saveNow(e = E) { if (!e) return; e.P.at = Date.now(); const th = thumbOf(e.eng.cv); if (th) e.P.thumb = th; try { await putP(e.P); } catch { toast(L("ما قدرت احفظ المشروع على هالجهاز", "Couldn't save the project on this device")); } }
const queueSave = () => { clearTimeout(E.saveT); E.saveT = setTimeout(() => saveNow(), 900); };

/* ---------- التعديل، التراجع والإعادة ---------- */
function snap(force) { const now = Date.now(); if (!force && now - E.snapAt < 700) return; E.snapAt = now; E.undo.push(JSON.stringify(E.P)); if (E.undo.length > 40) E.undo.shift(); E.redo = []; undoUI(); }
const undoUI = () => { $("edUndo").disabled = !E.undo.length; $("edRedo").disabled = !E.redo.length; };
function ch(fn, o = {}) {
  if (!E) return; if (o.snap !== false) snap(o.force);
  fn(E.P);
  E.sel = clamp(E.sel, 0, E.P.clips.length - 1);
  E.eng.setProject(E.P);
  if (!E.eng.playing) E.eng.seek(Math.min(E.eng.t, total(E.P) - .01));
  if (o.tl !== false) drawTL(); else timeUI(E.eng.t);
  if (o.ui) tool(E.tool, true);
  queueSave();
}
function restore(json) { const keep = new Map(E.P.clips.map(c => [c.id, c.src])); E.P = JSON.parse(json); for (const c of E.P.clips) if (c.media && keep.has(c.id)) c.src = keep.get(c.id) || c.src; E.eng.setProject(E.P); drawTL(); E.eng.seek(Math.min(E.eng.t, total(E.P) - .01)); tool(E.tool, true); undoUI(); queueSave(); }
act("e-undo", () => { if (!E?.undo.length) return; E.redo.push(JSON.stringify(E.P)); restore(E.undo.pop()); });
act("e-redo", () => { if (!E?.redo.length) return; E.undo.push(JSON.stringify(E.P)); restore(E.redo.pop()); });
act("e-name", () => sheet(`<h2>${L("اسم المشروع", "Project name")}</h2><label><input id="edNm" maxlength="40" value="${esc(E.P.name || "")}"></label><button type="button" class="pri" data-act="e-nameOk">${L("احفظ", "Save")}</button>`));
act("e-nameOk", () => { const v = $("edNm").value.trim(); if (!v) return; ch(P => { P.name = v; }, { tl: false }); E.el.querySelector(".bar .nm").textContent = v; closeTop(); });

/* ---------- التشغيل والخط الزمني ---------- */
function timeUI(t) {
  if (!E) return; const T = total(E.P), s = $("edSeek");
  s.max = Math.round(T * 10); if (document.activeElement !== s) s.value = Math.round(t * 10);
  $("edT").textContent = fmt(t); $("edTot").textContent = fmt(T);
  const ph = $("edPh"); if (ph) { ph.style.transform = `translateX(${t * PX}px)`; if (E.eng.playing) { const tl = $("edTl"), x = t * PX; if (x < tl.scrollLeft + 20 || x > tl.scrollLeft + tl.clientWidth - 40) tl.scrollLeft = x - tl.clientWidth / 3; } }
}
function drawTL() {
  const P = E.P, T = total(P), tm = timing(P);
  $("edTl").innerHTML = `<div class="tlin" data-act="e-tlseek" style="width:${T * PX + 56}px">
    <div class="trk cl">${P.clips.map((c, i) => `<button type="button" class="tc${i === E.sel ? " on" : ""}${c.kind === "color" ? " col" : ""}" data-act="e-sel" data-i="${i}" style="width:${c.len * PX}px;${c.thumb ? `background-image:url('${esc(c.thumb)}')` : c.kind === "color" ? `background:linear-gradient(160deg,${BGS[c.bg]?.[0] || "#2a1a0b"},${BGS[c.bg]?.[1] || "#000"})` : ""}" aria-label="${L("مقطع", "Clip")} ${i + 1}"><span>${N(c.len)}s${c.speed && c.speed !== 1 ? ` · ${c.speed}×` : ""}</span></button>`).join("")}<button type="button" class="tadd" data-act="e-open" data-t="clips" aria-label="${L("زيد مقطع", "Add a clip")}">${ICON("plus")}</button></div>
    <div class="trk tx">${(P.lines || []).map((l, i) => { const a = tm[i]?.a || 0, b = P.mode === "all" ? Math.min(T, a + Math.max(.8, tm[i]?.d || 1)) : tm[i]?.b || T; return `<button type="button" class="tt" data-act="e-open" data-t="text" style="left:${a * PX}px;width:${Math.max(16, (b - a) * PX - 2)}px"><span>${esc(l)}</span></button>`; }).join("")}</div>
    ${P.tag ? `<div class="trk tg"><button type="button" class="tt tgb" data-act="e-open" data-t="tag" style="left:0;width:${T * PX - 2}px"><span>♡ ${esc(P.tag)}</span></button></div>` : ""}
    <i class="ph" id="edPh"></i></div>`;
  timeUI(E.eng.t);
}
const tlX = (e, el) => { const r = (el.closest(".tlin") || el).getBoundingClientRect(); return clamp((e.clientX - r.left) / PX, 0, total(E.P) - .01); };
act("e-tlseek", (b, e) => { E.eng.pause(); playUI(); E.eng.seek(tlX(e, b)); });
act("e-sel", (b, e) => { E.sel = +b.dataset.i; E.eng.pause(); playUI(); E.eng.seek(tlX(e, b)); $$tc(); if (["clips", "speed", "trim"].includes(E.tool)) tool(E.tool, true); else if (!E.tool) tool("clips"); });
const $$tc = () => E.el.querySelectorAll(".tc").forEach((x, i) => x.classList.toggle("on", i === E.sel));
act("e-seek", b => { E.eng.pause(); playUI(); E.eng.seek(+b.value / 10); });
const playUI = () => { const b = $("edPlay"); if (b) { b.innerHTML = ICON(E.eng.playing ? "pause" : "play"); b.classList.toggle("on", E.eng.playing); } };
act("e-play", () => { if (E.eng.playing) E.eng.pause(); else { if (E.eng.t >= total(E.P) - .05) E.eng.t = 0; E.eng.play(); } playUI(); });
on("ovclose", o => { if (E && o.el === E.el) E.eng.pause(); });

/* ---------- الأدوات ---------- */
const chip = (a, v, cur, label, extra = "") => `<button type="button" class="chip" data-act="${a}" data-v="${esc(v)}" aria-pressed="${String(v) === String(cur)}" ${extra}>${label}</button>`;
const range = (id, a, min, max, step, val, label, out = "") => `<label class="rng">${label}<span class="rv" id="${id}V">${out}</span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}" data-inp="${a}"></label>`;
const tick = (a, on, label) => `<label class="tk"><input type="checkbox" data-chg="${a}" ${on ? "checked" : ""}> ${label}</label>`;
const cur = () => E.P.clips[E.sel];
const SWATCH = ["#ffffff", "#fff4d6", "#ffd9a0", "#ff9fd0", "#bfe3ff", "#c9b8ff", "#1b1424"];
const BOXC = [["", L("غامق", "Dark")], ["rgba(255,255,255,.93)", L("أبيض", "White")], ["rgba(255,214,228,.94)", L("وردي", "Pink")], ["rgba(244,236,223,.95)", L("ورق", "Paper")]];
const ANIMS = [["none", L("بلا", "None")], ["rise", L("طلوع", "Rise")], ["fade", L("ظهور", "Fade")], ["blur", L("من الضباب", "Unblur")], ["pop", L("نطّة", "Pop")], ["word", L("كلمة كلمة", "Word by word")], ["type", L("آلة كاتبة", "Typewriter")]];
const FNAMES = { none: L("بلا", "None"), warm: L("ليل دافي", "Warm night"), bw: L("أبيض وأسود", "B&W"), night: L("ليل", "Night"), cold: L("بارد", "Cold"), gold: L("دهبي", "Gold"), pink: L("وردي", "Pink"), fade: L("باهت", "Faded"), film: L("فيلم", "Film") };
const FX = [["vignette", L("تعتيم الأطراف", "Vignette")], ["grain", L("حبيبات فيلم", "Film grain")], ["bokeh", L("أضواء ضبابية", "Bokeh")], ["leak", L("ضو دافي", "Light leak")], ["rain", L("شتي", "Rain")], ["snow", L("تلج", "Snow")], ["sparkle", L("نجوم", "Sparkles")], ["bars", L("أشرطة سينما", "Cinema bars")]];
const TRANS = [["cut", L("قطع", "Cut")], ["fade", L("تلاشي", "Fade")], ["flash", L("فلاش", "Flash")], ["zoom", L("زوم", "Zoom")], ["slide", L("سحب", "Slide")], ["blur", L("ضباب", "Blur")]];
const BGN = { warm: L("دافي", "Warm"), night: L("ليل", "Night"), rose: L("وردي", "Rose"), ink: L("أسود", "Ink"), sea: L("بحر", "Sea"), paper: L("ورق", "Paper") };

const TOOLS = {
  tpl: { i: "grid", t: ["قوالب", "Templates"], ui: () => `<div class="tplrow">${TPL.map(T => `<button type="button" class="tplb" data-act="e-tpl" data-k="${T.k}" aria-pressed="${E.P.tpl === T.k}"><canvas width="72" height="128" data-tpl="${T.k}"></canvas><span>${esc(L(...T.t))}${trendsFor(T.k).length ? " 🔥" : ""}</span></button>`).join("")}</div><p class="hint">${L("القالب بيغيّر الشكل والحركة بس، وكلامك ولقطاتك بيضلّوا.", "A template changes the look and motion only; your words and clips stay.")}</p>` },
  clips: { i: "video", t: ["مقاطع", "Clips"], ui: () => { const c = cur(), d = E.eng.get(c)?.dur; return `<div class="row">
      <button type="button" data-act="e-addlib">${ICON("library")} ${L("من المكتبة", "From library")}</button>
      <label class="btnl">${ICON("upload")} ${L("من تصويري", "My footage")}<input type="file" accept="video/*,image/*" multiple data-chg="e-addfile" hidden></label>
      <button type="button" data-act="e-addcolor">${ICON("palette")} ${L("خلفية", "Background")}</button></div>
    ${c ? `<div class="card flatc"><div class="between"><b class="small">${L("المقطع", "Clip")} ${E.sel + 1} ${L("من", "of")} ${E.P.clips.length}</b><span class="mute tiny">${c.kind === "color" ? L("خلفية لون", "Color background") : c.kind === "img" ? L("صورة", "Photo") : L("فيديو", "Video")}${c.key ? " · " + L("المكتبة", "Library") : c.media ? " · " + L("تصويرك", "Your footage") : ""}${d ? ` · ${N(d)}s` : ""}</span></div>
      ${range("edLen", "e-len", 1, 30, .5, c.len, L("المدة", "Length"), N(c.len) + "s")}
      ${c.kind === "color" ? `<div class="chips">${Object.keys(BGS).map(k => chip("e-bg", k, c.bg, BGN[k])).join("")}</div>` : `${tick("e-zoom", c.zoom, L("زوم بطيء", "Slow zoom"))}${tick("e-flip", c.flip, L("اقلبها (مراية)", "Mirror"))}${range("edPx", "e-px", -1, 1, .05, c.px || 0, L("مكان اللقطة (يمين وشمال)", "Clip position (sideways)"))}`}
      <div class="row"><button type="button" data-act="e-mv" data-d="-1" ${E.sel ? "" : "disabled"}>${L("قدّمه", "Earlier")}</button><button type="button" data-act="e-mv" data-d="1" ${E.sel < E.P.clips.length - 1 ? "" : "disabled"}>${L("أخّره", "Later")}</button><button type="button" data-act="e-dup">${ICON("copy")}</button><button type="button" data-act="e-rep">${ICON("refresh")} ${L("بدّل", "Replace")}</button><button type="button" class="danger" data-act="e-del" aria-label="${L("احذف", "Delete")}">${ICON("trash")}</button></div></div>` : ""}
    <p class="hint">${L("تصويرك بيضل على هالجهاز وما بينرفع. لقطات المكتبة مرخّصة ومراجَعة.", "Your footage stays on this device and is never uploaded. Library clips are licensed and checked.")}</p>`; } },
  text: { i: "type", t: ["الكلام", "Words"], ui: () => `${linesEditor(E.P.lines, "edL")}
    <div class="row"><button type="button" data-act="e-bank">${ICON("bulb")} ${L("من بنك الكلام", "From the word bank")}</button></div>
    ${seg("eMode", E.P.mode, [["lyrics", L("سطر ورا سطر", "Line by line")], ["all", L("كلهم سوا", "All together")]])}
    <p class="hint">${L("كلامنا الخاص بس، حب نظيف بيناسب من عمر 12. كلمات الغنيات المشهورة ما بتنكتب جوّا الفيديو.", "Our own words only: clean love for ages 12+. Famous song lyrics are never written inside the video.")}</p>` },
  tag: { i: "heart", t: ["الكلمتين", "Tag"], ui: () => `<label>${L("الكلمتين تحت", "Words below")}<input id="edTag" value="${esc(E.P.tag || "")}" maxlength="30" dir="rtl" data-inp="e-tag"></label>
    <div class="chips">${TAGS.map(t => `<button type="button" class="chip" data-act="tagPick" data-t="${esc(t)}" data-for="edTag">${esc(t)}</button>`).join("")}</div>
    ${tick("e-heart", E.P.heart !== false, L("قلب فوقهم", "Heart above"))}${range("edTs", "e-tsize", .6, 1.5, .05, E.P.tsize || 1, L("الحجم", "Size"))}` },
  font: { i: "font", t: ["الخط", "Font"], ui: () => `<div class="fonts">${[["ruqaa", L("رقعة", "Ruqaa"), "Ruqaa"], ["amiri", L("أميري", "Amiri"), "Amiri"], ["ui", L("خط التطبيق", "App font"), "var(--ui)"]].map(([k, n, f]) => `<button type="button" class="chip fnt" data-act="e-font" data-v="${k}" aria-pressed="${E.P.font === k}" style="font-family:${f}">${n} · حب</button>`).join("")}</div>
    ${range("edSz", "e-size", .6, 1.5, .05, E.P.size || 1, L("الحجم", "Size"))}
    <h4>${L("اللون", "Color")}</h4><div class="chips">${SWATCH.map(c => `<button type="button" class="sw8" data-act="e-color" data-v="${c}" aria-pressed="${(E.P.color || "#ffffff") === c}" style="background:${c}" aria-label="${c}"></button>`).join("")}</div>
    ${range("edGl", "e-glow", 0, 1, .05, E.P.glow || 0, L("لمعة", "Glow"))}
    ${tick("e-box", E.P.box, L("كرت ورا الكلام", "Card behind the words"))}${E.P.box ? `<div class="chips">${BOXC.map(([v, n]) => chip("e-boxc", v, E.P.boxColor || "", n)).join("")}</div>` : ""}` },
  anim: { i: "play", t: ["الحركة", "Motion"], ui: () => `<div class="chips">${ANIMS.map(([k, n]) => chip("e-anim", k, E.P.anim, n)).join("")}</div>
    ${seg("eMode2", E.P.mode, [["lyrics", L("سطر ورا سطر", "Line by line")], ["all", L("كلهم سوا", "All together")]])}
    ${tick("e-hook", E.P.hook !== false, L("أول سطر من أول لحظة (الخطّاف والغلاف)", "First line from the first frame (hook & cover)"))}` },
  filter: { i: "palette", t: ["الفلتر", "Filter"], ui: () => `<div class="chips">${Object.keys(FILTERS).map(k => chip("e-filter", k, E.P.filter, FNAMES[k] || k)).join("")}</div><p class="hint">${L("هوية الحساب: «ليل دافي» أو «أبيض وأسود».", "The account's look: Warm night or Black & white.")}</p>` },
  adj: { i: "drop", t: ["تعديل", "Adjust"], ui: () => { const a = E.P.adj || {}; return `${range("edB", "e-adj", -40, 40, 1, a.b || 0, L("الضو", "Brightness"))}${range("edC", "e-adj", -40, 40, 1, a.c || 0, L("التباين", "Contrast"))}${range("edS", "e-adj", -60, 60, 1, a.s || 0, L("الألوان", "Saturation"))}<button type="button" data-act="e-adjreset">${ICON("refresh")} ${L("رجّعهم", "Reset")}</button>`; } },
  fx: { i: "sparkle", t: ["تأثيرات", "Effects"], ui: () => FX.map(([k, n]) => range("edFx-" + k, "e-fx", 0, 1, .05, k === "vignette" ? E.P.fx?.vignette ?? .6 : E.P.fx?.[k] || 0, n)).join("") + `<p class="hint">${L("صفر يعني مطفي.", "Zero means off.")}</p>` },
  trans: { i: "trans", t: ["انتقال", "Transition"], ui: () => `<div class="chips">${TRANS.map(([k, n]) => chip("e-trans", k, E.P.trans || "fade", n)).join("")}</div><p class="hint">${E.P.clips.length > 1 ? L("بين كل مقطع والتاني.", "Between each clip and the next.") : L("بيبيّن لما يكون في أكتر من مقطع.", "Shows when there's more than one clip.")}</p>` },
  speed: { i: "gauge", t: ["السرعة", "Speed"], ui: () => { const c = cur(); return c?.kind === "video" ? `<div class="chips">${[.25, .5, .75, 1, 1.25, 1.5, 2].map(v => chip("e-speed", v, c.speed || 1, v + "×")).join("")}</div><p class="hint">${L("أبطأ = أهدى وأحلى للخواطر. المقطع المختار بس.", "Slower feels calmer, nice for words. Selected clip only.")}</p>` : `<p class="mute small">${L("اختار مقطع فيديو من الخط الزمني.", "Select a video clip in the timeline.")}</p>`; } },
  trim: { i: "scissors", t: ["قص", "Trim"], ui: () => { const c = cur(), d = E.eng.get(c)?.dur || 0; return c ? `${c.kind === "video" && d > 1 ? range("edIn", "e-in", 0, Math.max(0, N(d - .5)), .1, c.in || 0, L("من وين يبلّش", "Start from"), N(c.in || 0) + "s") : ""}${range("edLen2", "e-len", 1, 30, .5, c.len, L("المدة", "Length"), N(c.len) + "s")}<button type="button" data-act="e-split">${ICON("split")} ${L("قصّ عند المؤشّر", "Split at the playhead")}</button>` : ""; } },
  pos: { i: "move", t: ["المكان", "Position"], ui: () => `${range("edY", "e-y", 10, 70, 1, E.P.y ?? 29, L("مكان الكلام", "Words position"))}${range("edTy", "e-ty", 30, 88, 1, E.P.tag_y ?? 75, L("مكان الكلمتين تحت", "Tag position"))}${tick("e-guides", E.eng.guides, L("ورجيني حدود أزرار إنستغرام", "Show Instagram's button zones"))}${tick("e-handle", E.P.handle !== false, L("اسم الحساب فوق", "Account name on top"))}` },
  sound: { i: "music", t: ["الصوت", "Sound"], ui: () => { const s = acct().sounds?.[E.P.mood]; return `<h4>${L("المزاج", "Mood")}</h4><div class="chips">${MOODS.map(([a, e]) => chip("e-mood", a, E.P.mood, L(a, e))).join("")}</div>
    <h4>${L("لمين", "For")}</h4>${seg("eTo", E.P.to, TO.map(([a, e]) => [a, L(a, e)]))}
    ${s ? `<div class="copyrow"><span>🎵 ${esc(s.song)}<br><small class="mute">${L("أو:", "Or:")} ${esc(s.alt || "")}</small></span><button type="button" data-act="e-cpsong">${L("نسخ", "Copy")}</button></div>` : ""}
    <p class="hint">${L("الصوت بينضاف من مكتبة إنستغرام وقت النشر (موسيقى بلا كلام)، والفيديو بيطلع بلا صوت. هيك ما في مشاكل حقوق.", "The sound is added from Instagram's library when posting (instrumental); the video exports silent. No rights issues that way.")}</p>`; } },
  ai: { i: "bot", t: ["المساعد", "Assistant"], ui: () => adviceHTML() },
};
function tool(k, keep) {
  if (!E) return; const box = $("edTool");
  if (!keep && E.tool === k) k = "";
  E.tool = k; box.hidden = !k;
  E.el.querySelectorAll("#edBar button").forEach(b => b.setAttribute("aria-pressed", b.dataset.t === k));
  if (!k) { box.innerHTML = ""; return; }
  box.innerHTML = `<div class="edth"><b>${L(...TOOLS[k].t)}</b><button type="button" class="ghost" data-act="e-tool" data-t="${k}" aria-label="${L("سكّر", "Close")}">${ICON("x")}</button></div>${TOOLS[k].ui()}`;
  if (k === "tpl") drawTplThumbs(box);
  E.el.querySelector(`#edBar [data-t="${k}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
}
act("e-tool", b => tool(b.dataset.t));
act("e-open", b => tool(b.dataset.t, true));
// صور القوالب الصغيرة
export function drawTplThumbs(root) {
  const go = () => root.querySelectorAll("canvas[data-tpl]").forEach(cv => {
    const T = tplOf(cv.dataset.tpl), P = applyTpl({ clips: [colorClip(T.bg, 10)], lines: T.demo[0], tag: T.demo[1] }, T.k);
    if (T.k === "slides") P.ratio = "9:16";
    render(cv.getContext("2d"), P, .2, cv.width, cv.height, () => null, {});
  });
  fontsReady().then(go);
}

/* القوالب */
act("e-tpl", b => { const k = b.dataset.k; ch(P => applyTpl(P, k), { force: true, ui: true }); fitCanvas(); vib(8); toast(L(`قالب «${L(...tplOf(k).t)}»`, `“${L(...tplOf(k).t)}” template`)); });
function fitCanvas() { const cv = $("edCv"), h = E.P.ratio === "4:5" ? 675 : 960; if (cv.height !== h) { cv.height = h; E.eng.draw(); } }

/* المقاطع */
async function probe(url, kind) {
  const el = kind === "video" ? document.createElement("video") : new Image();
  if (kind === "video") { el.muted = true; el.playsInline = true; el.preload = "auto"; }
  await new Promise((ok, no) => { el.onerror = no; if (kind === "video") el.onloadeddata = ok; else el.onload = ok; el.src = url; setTimeout(no, 20000); });
  if (kind === "video") await new Promise(ok => { el.onseeked = ok; el.currentTime = Math.min(.5, (el.duration || 1) / 3); setTimeout(ok, 2500); });
  const w = el.videoWidth || el.naturalWidth, h = el.videoHeight || el.naturalHeight, c = document.createElement("canvas"); c.width = 90; c.height = 160;
  const r = 9 / 16, sw = Math.min(w, h * r), sh = sw / r; c.getContext("2d").drawImage(el, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, 90, 160);
  const out = { w, h, dur: kind === "video" ? el.duration || 0 : 0, thumb: c.toDataURL("image/jpeg", .6) };
  if (kind === "video") { el.removeAttribute("src"); el.load(); }
  return out;
}
function place(clips, replace) {
  ch(P => {
    if (replace) { const old = P.clips[E.sel]; clips[0].len = old.len; P.clips.splice(E.sel, 1, ...clips); }
    else { const onlyBg = P.clips.length === 1 && P.clips[0].kind === "color"; if (onlyBg) { clips.forEach(c => { c.len = c.len || P.clips[0].len; }); if (clips.length === 1) clips[0].len = P.clips[0].len; P.clips = clips; E.sel = 0; } else { P.clips.splice(E.sel + 1, 0, ...clips); E.sel = E.sel + 1; } }
  }, { force: true, ui: true });
}
let REPL = false;
act("e-addlib", () => { REPL = false; pickLib(); });
act("e-rep", () => { sheet(`<h2>${L("بدّل المقطع", "Replace the clip")}</h2><button type="button" class="pri" data-act="e-replib">${ICON("library")} ${L("من المكتبة", "From the library")}</button><label class="btnl full">${ICON("upload")} ${L("من تصويري", "From my footage")}<input type="file" accept="video/*,image/*" data-chg="e-repfile" hidden></label>`); });
act("e-replib", () => { REPL = true; pickLib(); });
function pickLib() {
  if (!(lib().items || []).some(it => it.preview)) { toast(L("لقطات المكتبة بتبيّن هون بالنسخة الحقيقية", "Library clips show here in the real copy"), 2600); return; }
  emit("pick-clip", { theme: cur()?.theme || tplOf(E.P.tpl).th[0], onPick: it => { const c = clipFromLib(it, cur()?.len || 4); if (!c) return toast(L("هالقطة ما إلها معاينة هون", "This clip has no preview here")); closeTop(); place([c], REPL); } });
}
async function fromFiles(files, replace) {
  const list = [...files].slice(0, 8); if (!list.length) return;
  toast(L("عم يجهّز…", "Preparing…"), 6000);
  const clips = [];
  for (const f of list) {
    const kind = f.type.startsWith("image") ? "img" : f.type.startsWith("video") ? "video" : ""; if (!kind) continue;
    const id = uid(), url = URL.createObjectURL(f); E.urls.push(url);
    let info = {}; try { info = await probe(url, kind); } catch { toast(L("ما قدرت افتح هالملف على هالموبايل", "Couldn't open this file on this phone"), 3000); continue; }
    try { await putM(id, f); } catch { toast(L("ما في مساحة كفاية لحفظ الملف", "Not enough space to keep the file"), 3000); }
    clips.push({ id: uid(), kind, src: url, media: id, thumb: info.thumb, w: info.w, h: info.h, len: kind === "video" ? clamp(N(info.dur || 4), 1, 12) : 4, in: 0, speed: 1, zoom: kind === "img" ? 1 : 0 });
  }
  if (!clips.length) return;
  place(clips, replace); toast(L("انضاف ✅", "Added ✅")); await saveNow();
}
export const addFiles = files => fromFiles(files, false);
act("e-addfile", b => { fromFiles(b.files, false); b.value = ""; });
act("e-repfile", b => { const f = b.files; closeTop(); fromFiles(f, true); });
act("e-addcolor", () => { REPL = false; place([colorClip(E.P.bg || "warm", 4)], false); });
act("e-bg", b => ch(P => { P.clips[E.sel].bg = b.dataset.v; }, { ui: true }));
act("e-len", b => { const v = +b.value; ch(P => { P.clips[E.sel].len = v; }); const o = $(b.id + "V"); if (o) o.textContent = N(v) + "s"; });
act("e-zoom", b => ch(P => { P.clips[E.sel].zoom = b.checked ? 1 : 0; }, { tl: false }));
act("e-flip", b => ch(P => { P.clips[E.sel].flip = b.checked; }, { tl: false }));
act("e-px", b => ch(P => { P.clips[E.sel].px = +b.value; }, { tl: false }));
act("e-mv", b => { const d = +b.dataset.d, i = E.sel, j = i + d; ch(P => { const c = P.clips.splice(i, 1)[0]; P.clips.splice(j, 0, c); }, { force: true }); E.sel = j; drawTL(); tool("clips", true); });
act("e-dup", () => ch(P => { const c = { ...P.clips[E.sel], id: uid() }; P.clips.splice(E.sel + 1, 0, c); E.sel++; }, { force: true, ui: true }));
act("e-del", () => ch(P => { P.clips.splice(E.sel, 1); if (!P.clips.length) P.clips.push(colorClip(P.bg || "warm", 12)); E.sel = Math.max(0, E.sel - 1); }, { force: true, ui: true }));
act("e-split", () => {
  const a = at(E.P, E.eng.t); if (!a || a.local < .5 || a.c.len - a.local < .5) return toast(L("حطّ المؤشّر بنص المقطع", "Put the playhead inside a clip"));
  ch(P => { const c = P.clips[a.i], b2 = { ...c, id: uid(), len: N(c.len - a.local), in: N((+c.in || 0) + a.local * (+c.speed || 1)) }; c.len = N(a.local); P.clips.splice(a.i + 1, 0, b2); E.sel = a.i + 1; }, { force: true, ui: true });
  vib(10);
});
act("e-speed", b => ch(P => { P.clips[E.sel].speed = +b.dataset.v; }, { ui: true }));
act("e-in", b => { ch(P => { P.clips[E.sel].in = +b.value; }, { tl: false }); const o = $("edInV"); if (o) o.textContent = N(+b.value) + "s"; });

/* الكلام والكلمتين */
on("lines", id => { if (id === "edL" && E) ch(P => { P.lines = readLines("edL"); }); });
act("e-bank", () => bank(idea => { closeTop(); ch(P => { P.lines = [...idea.lyrics]; if (idea.tag) P.tag = idea.tag; if (idea.mood) P.mood = idea.mood; if (idea.to) P.to = idea.to; }, { force: true, ui: true }); vib(8); }));
on("seg:eMode", v => ch(P => { P.mode = v; }));
on("seg:eMode2", v => ch(P => { P.mode = v; }));
act("e-tag", b => { const v = b.value.trim(); if (!validTag(v)) return; ch(P => { P.tag = v; }); });
act("e-heart", b => ch(P => { P.heart = b.checked; }, { tl: false }));
act("e-tsize", b => ch(P => { P.tsize = +b.value; }, { tl: false }));
/* الخط والحركة */
act("e-font", b => { ch(P => { P.font = b.dataset.v; }, { tl: false }); markChip(b); });
act("e-size", b => ch(P => { P.size = +b.value; }, { tl: false }));
act("e-color", b => { ch(P => { P.color = b.dataset.v; }, { tl: false }); markChip(b); });
act("e-glow", b => ch(P => { P.glow = +b.value; }, { tl: false }));
act("e-box", b => ch(P => { P.box = b.checked; if (P.box && !P.boxColor && P.color === "#1b1424") P.boxColor = "rgba(255,255,255,.93)"; }, { tl: false, ui: true }));
act("e-boxc", b => { ch(P => { P.boxColor = b.dataset.v; const light = /255,255,255|255,214|244,236/.test(b.dataset.v); if (light && (P.color || "#fff") === "#ffffff") P.color = "#1b1424"; if (!light && P.color === "#1b1424") P.color = "#ffffff"; }, { tl: false, ui: true }); });
act("e-anim", b => { ch(P => { P.anim = b.dataset.v; }); markChip(b); });
act("e-hook", b => ch(P => { P.hook = b.checked; }));
const markChip = b => b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
/* الفلتر والتعديل والتأثيرات والانتقال */
act("e-filter", b => { ch(P => { P.filter = b.dataset.v; }, { tl: false }); markChip(b); });
act("e-adj", b => { const k = { edB: "b", edC: "c", edS: "s" }[b.id]; ch(P => { P.adj = { ...(P.adj || {}), [k]: +b.value }; }, { tl: false }); });
act("e-adjreset", () => ch(P => { P.adj = { b: 0, c: 0, s: 0 }; }, { tl: false, ui: true }));
act("e-fx", b => { const k = b.id.slice(5); ch(P => { P.fx = { ...(P.fx || {}), [k]: +b.value }; }, { tl: false }); });
act("e-trans", b => { ch(P => { P.trans = b.dataset.v; }, { tl: false }); markChip(b); });
/* المكان والصوت */
act("e-y", b => ch(P => { P.y = +b.value; }, { tl: false }));
act("e-ty", b => ch(P => { P.tag_y = +b.value; }, { tl: false }));
act("e-guides", b => { E.eng.guides = b.checked; E.eng.draw(); });
act("e-handle", b => ch(P => { P.handle = b.checked; }, { tl: false }));
act("e-mood", b => { ch(P => { P.mood = b.dataset.v; }, { tl: false, ui: true }); });
on("seg:eTo", v => ch(P => { P.to = v; }, { tl: false }));
act("e-cpsong", () => { const s = acct().sounds?.[E.P.mood]; if (s) copy(s.song, L("نُسخ اسم الصوت، دوّر عليه بإنستغرام", "Sound name copied; search it on Instagram")); });

/* ---------- المساعد: اقتراحات من المشروع نفسه، وكل وحدة إلها «طبّق» ---------- */
function bgLuma() {
  try {
    const P = E.P, cv = document.createElement("canvas"); cv.width = 108; cv.height = Math.round(108 * E.eng.cv.height / E.eng.cv.width);
    render(cv.getContext("2d"), { ...P, lines: [], tag: "", handle: false, fx: { ...(P.fx || {}), grain: 0 } }, E.eng.t, cv.width, cv.height, c => E.eng.get(c), {});
    const y = (P.y ?? 29) / 100; return sampleLuma(cv, y, Math.min(1, y + .14));
  } catch { return -1; }
}
function advice() {
  const P = E.P, T = total(P), n = (P.lines || []).length, out = [], first = P.lines?.[0] || "", len = [...first].length;
  const setT = s => p => { const k = s / total(p); p.clips.forEach(c => { c.len = clamp(N(c.len * k), 1, 30); }); };
  if (!n) out.push({ k: "bad", t: L("ما في كلام. اكتب سطرين عالأقل.", "No words yet. Write at least two lines."), go: "text" });
  else if (len > 30) out.push({ k: "tip", t: L(`أول سطر طويل (${len} حرف). الخطّاف القصير بينقرا بلحظة: جرّب أقل من 30.`, `The first line is long (${len} chars). A short hook reads instantly: try under 30.`), go: "text" });
  else out.push({ k: "ok", t: L("أول سطر قصير وبيبيّن من أول إطار: هو الخطّاف والغلاف.", "The first line is short and shows from the first frame: it's the hook and the cover.") });
  if (P.hook === false) out.push({ k: "tip", t: L("أول سطر مش ظاهر من أول لحظة. الناس بتقرّر بأول ثانية.", "The first line isn't there from the first moment. People decide in the first second."), fix: p => { p.hook = true; } });
  if (/اكتب أول سطر/.test(first)) out.push({ k: "bad", t: L("لسا الكلام التجريبي. اكتب كلامك أو خد من البنك.", "Still the placeholder words. Write yours or take some from the bank."), go: "text" });
  if (n && P.mode !== "all" && T / n < 2.4) out.push({ k: "tip", t: L(`كل سطر عم يبيّن ${(T / n).toFixed(1)} ثانية بس، صعب ينقرا.`, `Each line shows for only ${(T / n).toFixed(1)} s; hard to read.`), fixL: L(`طوّل لـ ${Math.ceil(n * 3)} ثانية`, `Make it ${Math.ceil(n * 3)} s`), fix: setT(Math.min(30, Math.ceil(n * 3))) });
  if (T > 22 && P.mode !== "all") out.push({ k: "tip", t: L(`الفيديو ${Math.round(T)} ثانية. للخواطر، 10 لـ 15 بتخلّي الناس تكمّل لآخره وترجع تشوفه.`, `${Math.round(T)} s long. For lines, 10–15 s keeps people watching to the end and replaying.`), fixL: L("خلّيه 15", "Make it 15"), fix: setT(15) });
  else if (T < 6) out.push({ k: "tip", t: L("قصير كتير.", "Very short."), fixL: L("خلّيه 10", "Make it 10"), fix: setT(10) });
  else if (n) out.push({ k: "ok", t: L(`الطول ${Math.round(T)} ثانية، مناسب.`, `${Math.round(T)} s, a good length.`) });
  if (!P.tag) out.push({ k: "tip", t: L("ما في كلمتين تحت. «ابعتها إلها» بتشجّع الناس يبعتوه، والإرسال أقوى إشارة عند إنستغرام هلّق.", "No tag. “Send it to her” nudges people to send it, and sends are Instagram's strongest signal now."), fixL: L("حطّ «ابعتها»", "Add “send it”"), fix: p => { p.tag = p.to === "إله" ? "ابعتها إله" : "ابعتها إلها"; } });
  if ((P.tag_y ?? 75) > 79) out.push({ k: "tip", t: L("الكلمتين تحت قراب من الكابشن وأزرار إنستغرام.", "The tag sits close to Instagram's caption and buttons."), fixL: L("طلّعهم شوي", "Lift it a bit"), fix: p => { p.tag_y = 74; } });
  const lum = bgLuma();
  if (lum > 165) out.push({ k: "tip", t: L("الخلفية مضوية مكان الكلام، ممكن ما ينقرا منيح.", "The background is bright where the words are; they may be hard to read."), fixL: L("عتّم شوي", "Darken a little"), fix: p => { p.adj = { ...(p.adj || {}), b: Math.min(p.adj?.b || 0, -14) }; p.fx = { ...(p.fx || {}), vignette: Math.max(p.fx?.vignette ?? .6, .9) }; } });
  else if (lum >= 0 && n) out.push({ k: "ok", t: L("الكلام واضح على الخلفية.", "The words stand out from the background.") });
  if (P.clips.some(c => c.lowres)) out.push({ k: "tip", t: L("لقطات المكتبة هون معاينة صغيرة. للجودة الكاملة ابعت التصميم للفريق، بيركّبه من اللقطة الأصلية.", "Library clips here are small previews. For full quality, send the design to the team; it renders from the original clip."), act: "e-team", actL: L("ابعت للفريق", "Send to the team") });
  if (P.clips.some(c => c.media && c.w && Math.min(c.w, c.h) < 720)) out.push({ k: "tip", t: L("تصويرك دقته واطية. إذا عندك نسخة أوضح أحسن.", "Your footage is low resolution. A sharper copy would be better.") });
  if (!["warm", "bw"].includes(P.filter)) out.push({ k: "info", t: L("الفلتر غير هوية الحساب (ليل دافي أو أبيض وأسود). حلو للتنويع، بس خلّي أغلب الفيديوهات بنفس الشكل.", "This filter is outside the account look (Warm night or B&W). Fine for variety; keep most videos consistent.") });
  const tr = trendsFor(P.tpl);
  if (tr.length) out.push({ k: "ok", t: L(`ماشي مع ترند: «${tr[0].t[0]}».`, `Rides a trend: “${tr[0].t[1]}”.`) });
  else { const hot = (S.data?.trends?.items || []).filter(t => t.template && t.template !== P.tpl && (!t.until || t.until >= new Date().toISOString().slice(0, 10))).sort((a, b) => b.heat - a.heat)[0]; if (hot) out.push({ k: "info", t: L(`ترند شغّال هلّق: «${hot.t[0]}». جرّب قالبه.`, `Trending now: “${hot.t[1]}”. Try its template.`), fixL: L("جرّب القالب", "Try the template"), fix: p => applyTpl(p, hot.template) }); }
  out.push({ k: "info", t: L("تأكّد إنو اللقطة نظيفة وبتناسب من عمر 12 (لا قُبَل ولا لبس كاشف).", "Make sure the clip is clean and fine for ages 12+ (no kisses, nothing revealing).") });
  return out;
}
function caption() { const P = E.P; return `${(P.lines || []).join("\n")}\n\n${ctas()[0] || ""}\n\n${hashtags()}`.replace(/\n{3,}/g, "\n\n").trim(); }
function adviceHTML() {
  E.adv = advice(); const I = { ok: "✅", tip: "💡", bad: "⚠️", info: "ℹ️" };
  return `<div class="adv">${E.adv.map((a, i) => `<div class="advi ${a.k}"><span>${I[a.k]}</span><p class="small">${esc(a.t)}</p>${a.fix ? `<button type="button" data-act="e-fix" data-i="${i}">${esc(a.fixL || L("طبّق", "Apply"))}</button>` : a.go ? `<button type="button" data-act="e-open" data-t="${a.go}">${L("افتح", "Open")}</button>` : a.act ? `<button type="button" data-act="${a.act}">${esc(a.actL)}</button>` : ""}</div>`).join("")}</div>
    <h4>${L("الكابشن المقترح", "Suggested caption")}</h4><div class="copyrow"><span>${esc(caption())}</span><button type="button" data-act="e-cpcap">${L("نسخ", "Copy")}</button></div>`;
}
act("e-fix", b => { const a = E.adv?.[+b.dataset.i]; if (!a?.fix) return; ch(P => a.fix(P), { force: true }); tool("ai", true); vib(8); toast(L("انطبّق ✅", "Applied ✅")); });
act("e-cpcap", () => copy(caption(), L("نُسخ الكابشن", "Caption copied")));

/* ---------- التصدير ---------- */
const teamOk = () => E.P.clips.every(c => !c.media) && E.P.clips.filter(c => c.key).length <= 1;
act("e-export", () => {
  E.eng.pause(); playUI(); saveNow();
  const enc = X.canEncode() || X.canRecord(), slides = E.P.tpl === "slides" || E.P.ratio === "4:5";
  sheet(`<h2>${L("تصدير", "Export")} <small>${fmt(total(E.P))} · ${E.P.ratio === "4:5" ? "4:5" : "9:16"}</small></h2>
    ${enc ? `<button type="button" class="pri" data-act="e-mp4" data-h="1920">${ICON("video")} ${L("فيديو للريل (1080×1920)", "Reel video (1080×1920)")}</button><button type="button" data-act="e-mp4" data-h="1280">${ICON("video")} ${L("أسرع وأخف (720×1280)", "Faster, lighter (720×1280)")}</button>` : `<p class="err small">${L("هالمتصفح ما بيقدر يطلّع فيديو. جرّب Chrome على أندرويد.", "This browser can't make videos. Try Chrome on Android.")}</p>`}
    <button type="button" data-act="e-png">${ICON("image")} ${L("صورة الغلاف", "Cover image")}</button>
    <button type="button" data-act="e-slides">${ICON("grid")} ${L("صور للكاروسيل (كل سطر شريحة)", "Carousel images (one line per slide)")}${slides ? " ✨" : ""}</button>
    ${teamOk() ? `<button type="button" data-act="e-team">${ICON("send")} ${L("ابعت التصميم للفريق (جودة كاملة)", "Send the design to the team (full quality)")}</button>` : ""}
    <p class="hint">${L("الفيديو بيطلع بلا صوت: الصوت بينضاف من مكتبة إنستغرام وقت النشر. كل شي بيتعمل هون على الموبايل وما بينرفع لأي مكان.", "The video exports silent: the sound is added from Instagram's library when posting. Everything happens here on the phone; nothing is uploaded.")}</p>
    ${E.P.clips.some(c => c.lowres) ? `<p class="hint">${L("فيه لقطات من المكتبة: هون بتطلع بجودة المعاينة. «ابعت للفريق» بيطلّعها بالجودة الكاملة.", "It has library clips: here they come out at preview quality. “Send to the team” renders them at full quality.")}</p>` : ""}`);
});
let JOB = null;
function progressSheet(title) {
  sheet(`<h2>${title}</h2><div class="prog"><i id="xpBar"></i></div><p class="mute small" id="xpTxt">${L("عم يجهّز…", "Preparing…")}</p><button type="button" data-act="e-cancel">${L("وقّف", "Stop")}</button><p class="hint">${L("خلّي الشاشة مفتوحة لحتى يخلص.", "Keep the screen on until it finishes.")}</p>`, { onClose: () => JOB?.abort() });
}
const prog = (p, txt) => { const b = $("xpBar"), t = $("xpTxt"); if (b) b.style.width = Math.round(p * 100) + "%"; if (t) t.textContent = txt || `${Math.round(p * 100)}%`; };
act("e-cancel", () => { JOB?.abort(); closeTop(); });
function fileName(ext, i) { const d = new Date(), s = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`; return `na_imi-${s}${i != null ? "-" + (i + 1) : ""}.${ext}`; }
function doneSheet(files, kind) {
  const urls = files.map(f => URL.createObjectURL(f)); E.urls.push(...urls);
  sheet(`<h2>${L("جاهز ✅", "Ready ✅")}</h2>
    ${kind === "video" ? `<video class="player" src="${urls[0]}" controls playsinline loop autoplay muted></video>` : `<div class="shots">${urls.map(u => `<img src="${u}" alt="">`).join("")}</div>`}
    <button type="button" class="pri" data-act="e-share">${ICON("share")} ${L("شارك (لإنستغرام أو احفظه)", "Share (to Instagram or save)")}</button>
    <div class="row">${files.map((f, i) => `<a class="plain grow" href="${urls[i]}" download="${esc(f.name)}"><button type="button" class="full">${ICON("download")} ${files.length > 1 ? i + 1 : L("نزّل", "Download")}</button></a>`).join("")}</div>
    <div class="copyrow"><span>${esc(caption())}</span><button type="button" data-act="e-cpcap">${L("نسخ الكابشن", "Copy caption")}</button></div>
    <p class="hint">${L("بإنستغرام: اختار صوت من المكتبة (موسيقى بلا كلام)، الصق الكابشن، وبعد النشر شاركه بالستوري.", "On Instagram: pick a library sound (instrumental), paste the caption, then share it to your story.")}</p>`);
  E.files = files;
}
act("e-share", async () => {
  const fs = E.files || []; if (!fs.length) return;
  if (navigator.canShare?.({ files: fs })) { try { await navigator.share({ files: fs }); } catch {} }
  else toast(L("هالجهاز ما بيشارك ملفات. استعمل «نزّل».", "This device can't share files. Use Download."), 3000);
});
act("e-mp4", async b => {
  const h = +b.dataset.h; JOB = new AbortController(); const sig = JOB.signal;
  progressSheet(L("عم يطلّع الفيديو", "Making the video"));
  const t0 = performance.now();
  try {
    const r = await X.toMP4(E.P, { h, signal: sig, onProgress: p => { const el = (performance.now() - t0) / 1000, left = p > .04 ? el / p - el : 0; prog(p, left ? L(`${Math.round(p * 100)}% · باقي حوالي ${Math.ceil(left)} ثانية`, `${Math.round(p * 100)}% · about ${Math.ceil(left)} s left`) : ""); } });
    JOB = null; vib([15, 60, 15]);
    doneSheet([new File([r.blob], fileName(r.ext), { type: r.blob.type })], "video");
    if (r.ext !== "mp4") toast(L("طلع WebM لأنو الجهاز ما بيطلّع MP4. إنستغرام ممكن ما ياخده.", "It came out as WebM because this device can't make MP4. Instagram may not accept it."), 4200);
  } catch (e) {
    JOB = null; if (e?.name === "AbortError") return toast(L("وقف التصدير", "Export stopped"));
    console.error(e); sheet(`<h2>${L("ما زبط", "It didn't work")}</h2><p class="small">${L("ما قدرت طلّع الفيديو على هالجهاز. جرّب «أسرع وأخف»، أو ابعت التصميم للفريق.", "Couldn't make the video on this device. Try the lighter option, or send the design to the team.")}</p><p class="tiny mute ltr">${esc(String(e?.message || e).slice(0, 160))}</p>`);
  }
});
act("e-png", async () => { progressSheet(L("عم يطلّع الغلاف", "Making the cover")); try { const b = await X.toPNG(E.P, 0); doneSheet([new File([b], fileName("png"), { type: "image/png" })], "img"); } catch (e) { console.error(e); toast(L("ما زبط", "It didn't work")); closeTop(); } });
act("e-slides", async () => {
  if ((E.P.lines || []).length < 2) return toast(L("بدك سطرين عالأقل", "You need at least two lines"));
  progressSheet(L("عم يطلّع الشرائح", "Making the slides"));
  try { const bs = await X.toSlides(E.P); doneSheet(bs.map((b, i) => new File([b], fileName("png", i), { type: "image/png" })), "img"); } catch (e) { console.error(e); toast(L("ما زبط", "It didn't work")); closeTop(); }
});
act("e-team", async () => {
  const P = E.P, c = P.clips.find(x => x.key), it = c ? libItem(c.key) : null;
  if (!teamOk()) return toast(L("فيه تصويرك: صدّر الفيديو وابعته بالمحادثة", "It has your footage: export it and send it in the chat"), 3200);
  if (!(P.lines || []).length) return toast(L("اكتب الكلام أول", "Write the words first"));
  const ly = P.lines.slice(0, 6).map(l => [...l].slice(0, 40).join(""));
  const ok = await sendNew({ lines: ly, tag: validTag(P.tag) ? P.tag : "", to: P.to, mood: P.mood, look: P.filter === "bw" ? "bw" : "warm", font: P.font === "amiri" ? "amiri" : "ruqaa", y: Math.round(P.y ?? 29), tag_y: Math.round(P.tag_y ?? 75), clip: it?.key || "",
    note: `${L("من المونتاج", "From the editor")}: ${L("قالب", "template")} «${L(...tplOf(P.tpl).t)}» · ${L("حركة", "motion")} ${P.anim} · ${L("فلتر", "filter")} ${P.filter}${Object.entries(P.fx || {}).filter(([, v]) => v > 0).map(([k, v]) => ` · ${k} ${v}`).join("")}` });
  if (ok) { closeTop(); toast(L("✅ وصل للفريق، بيركّبه بالجودة الكاملة", "✅ Sent; the team renders it at full quality"), 3200); }
});
