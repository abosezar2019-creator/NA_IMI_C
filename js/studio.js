// الاستوديو: فيديو على ذوقك (إنت بتختار كل شي)، أو على ذوق الفريق (اقتراح جاهز من التوجيه)، وأدوات يدوية
import { $, S, L, afterBack, esc, ICON, act, on, emit, acct, videos, prefs, lib, words, LS, sheet, panel, closeTop, copy, share, toast, vib, seg, segVal, MOODS, moodName, TO, toName, themeName, fmtDate } from "./core.js";
import { send, tags, ctas, caption, libItem, hydrate, thumb, badge } from "./ui.js";
import { linesEditor, setLines, TAGS, validTag } from "./page.js";
import { mount, update } from "./stage.js";
import * as gh from "./gh.js";

const usedKeys = () => new Set(videos().flatMap(v => [v.clip_id, (String(v.source || "").match(/(\d+)\/?$/) || [])[1]].filter(Boolean).map(String)));
const itemMedia = it => !it ? null : it.preview ? { kind: /\.mp4$/.test(it.preview) ? "video" : "img", src: it.preview, poster: it.thumb } : it.thumb ? { kind: "img", src: it.thumb } : null;

// embedded: جوّا قسم المونتاج (تبويب «مع الفريق»)، بلا العنوان الكبير
export function render(el, embedded) {
  const d = LS("naimi-draft"), mine = videos().filter(v => v.by === "app").sort((a, b) => b.n - a.n).slice(0, 4);
  el.innerHTML = `${embedded ? `<p class="mute small">${L("هون الفريق بيركّب الفيديو بالجودة الكاملة: إنت بتختار، والفريق بيجيب اللقطة الأصلية وبيرندر وبيراجع.", "Here the team renders at full quality: you choose, the team fetches the original clip, renders and checks it.")}</p>` : `<div class="big-title"><span class="cal">${L("الاستوديو", "Studio")}</span><h1>${L("شو بدك نعمل الليلة؟", "What shall we make tonight?")}</h1></div>`}
  <div class="modes">
    <button type="button" class="mode" data-act="maker"><span class="mi">${ICON("edit")}</span><b>${L("على ذوقي", "My way")}</b><small>${L("إنت بتختار اللقطة والكلام والشكل، والفريق بيركّب.", "You pick the clip, words and look; the team edits it.")}</small></button>
    <button type="button" class="mode" data-act="propose"><span class="mi">${ICON("sparkle")}</span><b>${L("على ذوق الفريق", "Team's pick")}</b><small>${L("اقتراح جاهز من بنك الكلام والمكتبة حسب توجيهك.", "A ready idea from the word bank and library, following your direction.")}</small></button>
  </div>
  ${d ? `<div class="card"><div class="between"><h3>${L("مسودتك", "Your draft")}</h3><small class="mute">${d.at ? esc(fmtDate(d.at)) : ""}</small></div><p class="lyr ar">${(d.lines || []).slice(0, 2).map(esc).join("<br>")}</p><div class="row"><button type="button" class="pri grow" data-act="maker" data-draft="1">${L("كمّل عليها", "Continue")}</button><button type="button" class="ghost danger" data-act="dropDraft">${ICON("trash")}</button></div></div>` : ""}
  <h2>${L("أدوات", "Tools")}</h2>
  <div class="tools">
    ${tool("rate", "up", L("قيّم فيديو", "Rate a video"), L("رأيك بيعلّم الفريق", "Your opinion teaches the team"))}
    ${tool("own", "upload", L("عندي فيديو", "I have a video"), L("اقتراحات كيف نعمله", "Suggestions for it"))}
    ${tool("bank", "bulb", L("بنك الكلام", "Word bank"), L("خواطر جاهزة", "Ready lines"))}
    ${tool("capt", "hash", L("كابشن وهاشتاغات", "Caption & tags"), L("جاهز للنسخ", "Ready to copy"))}
    ${tool("wish", "search", L("اطلب لقطات", "Request clips"), L("الكشّاف بيجيبها", "The scout finds them"))}
    ${tool("ask", "send", L("اطلب من الفريق", "Ask the team"), L("فيديو أو أي شي", "A video or anything"))}
    ${tool("inbox", "inbox", L("طلباتي", "My requests"), L("شو صار فيها", "What happened"))}
    ${tool("library", "library", L("المكتبة", "Library"), L("لقطات مرخّصة", "Licensed clips"))}
  </div>
  ${mine.length ? `<div class="card"><h3>${L("يلي طلبتهم من هون", "What you made here")}</h3>${mine.map(v => `<button type="button" class="pick" data-act="video" data-n="${v.n}">${thumb(v, .45)}<span><span class="lyr" style="font-size:.95rem">${esc(words(v)[0] || "")}</span><br><small class="mute">${L("فيديو", "Video")} ${v.n}</small></span>${badge(v)}</button>`).join("")}</div>` : ""}`;
  hydrate(el);
}
const tool = (a, i, t, s) => `<button type="button" class="tool" data-act="t-${a}">${ICON(i)}<span><b>${t}</b><small>${s}</small></span></button>`;
act("dropDraft", () => { LS("naimi-draft", null); emit("render"); toast(L("انمسحت المسودة", "Draft deleted")); });
act("t-library", () => { location.hash = "#library"; });  // بيفتح «المونتاج ← اللقطات»
act("t-wish", () => emit("wish", {}));

/* ---------- على ذوقي ---------- */
let MK = null;
const defMk = () => { const p = prefs(); return { lines: ["", ""], tag: p.tag || "", to: "للتنين", mood: p.moods?.[0] || "دفا", look: p.look === "bw" ? "bw" : "warm", font: p.font === "amiri" ? "amiri" : "ruqaa", y: 29, tag_y: 75, clip: "", note: "" }; };
export function openMaker(init) {
  MK = { ...defMk(), ...(init || {}) };
  const it = libItem(MK.clip);
  panel(L("فيديو على ذوقي", "A video my way"), `<div class="stagewrap" id="mkStage"></div>
    <div id="mkClip">${clipRow(it, MK.clip)}</div>
    <h3>${L("الكلام", "Words")}</h3>${linesEditor(MK.lines, "mk")}
    <button type="button" data-act="mkBank">${ICON("bulb")} ${L("خد كلام من البنك", "Take words from the bank")}</button>
    <label>${L("الكلمتين تحت", "Words below")}<input id="mkTag" value="${esc(MK.tag)}" maxlength="30" dir="rtl" data-inp="mkUpd"></label>
    <div class="chips">${TAGS.map(t => `<button type="button" class="chip" data-act="tagPick" data-t="${esc(t)}" data-for="mkTag">${esc(t)}</button>`).join("")}</div>
    <h3>${L("لمين", "For")}</h3>${seg("mkTo", MK.to, TO.map(([a, e]) => [a, L(a, e)]))}
    <h3>${L("المزاج", "Mood")} <small class="hint">${L("منه بينختار الصوت المقترح", "Picks the suggested sound")}</small></h3>
    <div class="chips" id="mkMood">${MOODS.map(([a, e]) => `<button type="button" class="chip" data-act="mkMood" data-v="${esc(a)}" aria-pressed="${MK.mood === a}">${L(a, e)}</button>`).join("")}</div>
    <h3>${L("الشكل", "Look")}</h3>${seg("mkLook", MK.look, [["warm", L("ليل دافي", "Warm night")], ["bw", L("أبيض وأسود", "Black & white")]])}
    ${seg("mkFont", MK.font, [["ruqaa", L("رقعة", "Ruqaa")], ["amiri", L("أميري", "Amiri")]])}
    <label>${L("مكان الكلام", "Text position")}<input type="range" id="mkY" min="14" max="55" value="${MK.y}" data-inp="mkUpd"></label>
    <label>${L("مكان الكلمتين تحت", "Position of the words below")}<input type="range" id="mkTy" min="35" max="80" value="${MK.tag_y}" data-inp="mkUpd"></label>
    <label>${L("ملاحظة للفريق (اختياري)", "Note for the team (optional)")}<textarea id="mkNote" maxlength="300" data-inp="mkUpd">${esc(MK.note)}</textarea></label>
    <p class="hint">${L("كلامنا الخاص بس، حب نظيف يناسب من عمر 12. الفريق بيراجع اللقطة والكلام قبل ما يوصلوك.", "Our own words only: clean love, fine for ages 12+. The team checks the clip and words before they reach you.")}</p>`,
    { foot: `<button type="button" data-act="mkSave">${L("احفظ مسودة", "Save draft")}</button><button type="button" class="pri" data-act="mkSend">${ICON("send")} ${L("ابعت للفريق", "Send to the team")}</button>`, onClose: () => { MK = null; } });
  mkPreview(true);
}
const extRow = u => `<button type="button" class="pick" data-act="mkClip"><div class="thumb"><div class="ph lib">${ICON("link")}</div></div><span><b class="small">${L("لقطة من رابط", "Clip from a link")}</b><br><small class="mute ltr" style="word-break:break-all">${esc(u.replace(/^https:\/\/(www\.)?/, "").slice(0, 60))}</small></span><span class="pill">${L("غيّر", "Change")}</span></button>`;
const clipRow = (it, u) => !it && /^https:\/\//.test(u || "") ? extRow(u) : it ? `<button type="button" class="pick" data-act="mkClip"><div class="thumb">${it.thumb ? `<img src="${esc(it.thumb)}" alt="">` : `<div class="ph lib">${ICON(it.kind === "photo" ? "image" : "video")}</div>`}</div><span><b class="small">${esc(themeName(it.theme))} · ${it.kind === "photo" ? L("صورة", "Photo") : L("فيديو", "Video")}</b><br><small class="mute">${esc(it.user || "")} · ${esc(it.provider)}</small></span><span class="pill">${L("غيّر", "Change")}</span></button>`
  : `<button type="button" class="pick" data-act="mkClip"><div class="thumb"><div class="ph lib">${ICON("library")}</div></div><span><b class="small">${L("اختار لقطة من المكتبة", "Pick a clip from the library")}</b><br><small class="mute">${L("أو خلّيها فاضية والفريق بيختار", "Or leave it and the team picks")}</small></span><span class="pill">${ICON("plus")}</span></button>`;
function readMk() {
  if (!MK || !$("mk")) return;
  MK.lines = [...$("mk").querySelectorAll("input")].map(i => i.value);
  MK.tag = $("mkTag").value; MK.y = +$("mkY").value; MK.tag_y = +$("mkTy").value; MK.note = $("mkNote").value;
  const p = $("mkStage").closest(".panel"); MK.to = segVal(p, "mkTo") || MK.to; MK.look = segVal(p, "mkLook") || MK.look; MK.font = segVal(p, "mkFont") || MK.font;
}
function mkPreview(fresh) {
  if (!MK) return; readMk();
  const c = { lines: MK.lines.filter(x => x.trim()).length ? MK.lines : [L("اكتب أول سطر…", "Write the first line…")], tag: MK.tag.trim(), look: MK.look, font: MK.font, y: MK.y, tag_y: MK.tag_y, media: itemMedia(libItem(MK.clip)), handle: acct().handle };
  (fresh ? mount : update)($("mkStage"), c);
}
act("mkUpd", () => mkPreview());
on("lines", id => { if (id === "mk") mkPreview(); });
["mkTo", "mkLook", "mkFont"].forEach(k => on("seg:" + k, () => mkPreview()));
document.addEventListener("input", e => { if (e.target.id === "mkTag") mkPreview(); });
act("mkMood", b => { $("mkMood").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); MK.mood = b.dataset.v; });
act("mkClip", () => { readMk(); emit("pick-clip", { onPick: it => { MK.clip = it.key; $("mkClip").innerHTML = clipRow(it); closeTop(); mkPreview(true); }, theme: libItem(MK.clip)?.theme }); });
act("mkBank", () => {
  readMk();
  bank(idea => {
    closeTop(); MK.lines = [...idea.lyrics]; MK.tag = idea.tag || MK.tag; MK.mood = idea.mood || MK.mood; MK.to = idea.to || MK.to;
    setLines("mk", MK.lines); $("mkTag").value = MK.tag;
    const p = $("mkStage").closest(".panel");
    p.querySelectorAll('[data-k="mkTo"]').forEach(x => x.setAttribute("aria-pressed", x.dataset.v === MK.to));
    $("mkMood").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x.dataset.v === MK.mood));
    mkPreview(); vib(8);
  });
});
act("mkSave", () => { readMk(); LS("naimi-draft", { ...MK, at: Date.now() }); toast(L("انحفظت المسودة على هالجهاز", "Draft saved on this device")); emit("render-bg"); });
act("mkSend", async () => {
  readMk(); const ly = MK.lines.map(x => x.trim()).filter(Boolean), tag = MK.tag.trim();
  if (ly.length < 2 || ly.length > 6) return toast(L("اكتب من 2 لـ 6 سطور", "Write 2 to 6 lines"));
  if (ly.some(l => [...l].length > 40)) return toast(L("كل سطر لحد 40 حرف", "40 characters per line at most"));
  if (!validTag(tag)) return toast(L("الكلمتين تحت: لحد 4 كلمات", "Words below: up to 4 words"));
  if (await sendNew({ ...MK, lines: ly, tag })) { LS("naimi-draft", null); closeTop(); emit("render"); }
});

// فيديو جديد بقائمة الفيديوهات: الفريق (GitHub Actions) بيجيب اللقطة وبيركّبه لحاله
export async function sendNew(m) {
  const a = acct(), it = libItem(m.clip), snd = a.sounds?.[m.mood], th = lib().themes.find(t => t.k === it?.theme), ext = !it && /^https:\/\/(www\.)?(pexels\.com|pixabay\.com)\//.test(m.clip || "") ? m.clip : "";
  const entry = n => {
    const e = { n, line1: m.lines[0], line2: m.lines[1] || "", lyrics: m.lines, ...(m.tag ? { tag: m.tag } : {}), to: m.to, mood: m.mood,
      shot: it ? `${themeName(it.theme)}: ${(it.tags || "").split(",").slice(0, 4).join("،")}` : ext ? L("لقطة من رابط بعتّه", "A clip from a link I sent") : L("لقطة بيختارها الفريق", "A clip the team picks"),
      search: String(m.search || "").trim() || th?.q?.[0] || it?.tags?.split(",")[0]?.trim() || "night lights", look: m.look, ...(m.font === "amiri" ? { font: "amiri" } : {}),
      y: m.y, ...(m.tag ? { tag_y: m.tag_y } : {}), pin: false, music: snd?.song || "", ...(snd ? { sound: snd } : {}), status: "needs-clip", ...(it ? { clip_id: it.key } : ext ? { clip_id: ext } : {}), by: "app", ...(m.note?.trim() ? { note: m.note.trim() } : {}) };
    return e;
  };
  return send({ what: "new-video", msg: `${L("فيديو جديد", "New video")}\n${JSON.stringify(entry("?"), null, 1)}`,
    gh: () => gh.editVideos(a.id, d => { d.videos.push(entry(Math.max(0, ...d.videos.map(v => v.n)) + 1)); }, "App: new video"),
    local: () => { a.videos.push(entry(Math.max(0, ...a.videos.map(v => v.n)) + 1)); } });
}
act("maker", b => openMaker(b.dataset.draft ? LS("naimi-draft") : null));
on("make-with", key => openMaker({ clip: key }));

/* ---------- على ذوق الفريق ---------- */
let PR = null;
function pickIdea(skip) {
  const p = prefs(), a = acct(), used = new Set(videos().map(v => (words(v)[0] || "").trim()));
  const recent = videos().slice(-6).map(v => v.to), her = recent.filter(t => t === "إلها").length, him = recent.filter(t => t === "إله").length;
  const want = p.to_mix === "her" ? "إلها" : p.to_mix === "him" ? "إله" : her > him ? "إله" : him > her ? "إلها" : "";
  const pool = (a.ideas || []).filter(i => !used.has((i.lyrics?.[0] || "").trim()) && i.id !== skip);
  if (!pool.length) return null;
  const sc = i => (p.moods?.includes(i.mood) ? 2 : 0) + (want && i.to === want ? 2 : i.to === "للتنين" ? .8 : 0) + (i.themes || []).reduce((s, t) => s + (p.themes_more?.includes(t) ? 1 : p.themes_less?.includes(t) ? -3 : 0), 0) + Math.random() * 1.6;
  return pool.map(i => [sc(i), i]).sort((x, y) => y[0] - x[0])[0][1];
}
function pickClip(idea, skip) {
  const p = prefs(), used = usedKeys(), items = lib().items || [];
  const ok = items.filter(it => !used.has(it.key) && !used.has(String(it.id)) && it.key !== skip && !p.themes_less?.includes(it.theme));
  const sc = it => ((idea?.themes || []).includes(it.theme) ? 3 : 0) + (p.themes_more?.includes(it.theme) ? 1.2 : 0) + (it.kind === "video" ? .8 : 0) + Math.random() * 1.5;
  return ok.map(it => [sc(it), it]).sort((x, y) => y[0] - x[0])[0]?.[1] || null;
}
function proposal(keepIdea) {
  const p = prefs(), idea = keepIdea || pickIdea(PR?.idea?.id), it = pickClip(idea, PR?.it?.key);
  if (!idea) return null;
  const mix = (v, a, b) => v === "mix" ? (Math.random() < .5 ? a : b) : v === b ? b : a;
  return { idea, it, look: mix(p.look, "warm", "bw"), font: mix(p.font, "ruqaa", "amiri"), tag: idea.tag || p.tag || "", y: 29, tag_y: 75 };
}
function propHTML() {
  const { idea, it } = PR, snd = acct().sounds?.[idea.mood];
  return `<div class="stagewrap" id="prStage"></div>
    <div class="why"><span>${L("المزاج:", "Mood:")} ${esc(moodName(idea.mood))}</span><span>${esc(toName(idea.to))}</span>${it ? `<span>${L("لقطة:", "Clip:")} ${esc(themeName(it.theme))}</span>` : `<span>${L("الفريق بيختار اللقطة", "The team picks the clip")}</span>`}${snd ? `<span>🎵 ${esc(snd.song)}</span>` : ""}</div>
    <p class="lyr ar">${idea.lyrics.map(esc).join("<br>")}</p>
    <p class="hint">${L("اخترناها لأنها", "Picked because it")} ${[prefs().moods?.includes(idea.mood) ? L("من المزاج يلي طلبته", "matches the mood you asked for") : "", it && (idea.themes || []).includes(it.theme) ? L("واللقطة من نفس الجو", "and the clip has the same feel") : "", L("وما استعملناها قبل", "and hasn't been used yet")].filter(Boolean).join(" ")}.</p>
    <div class="row"><button type="button" class="grow" data-act="prIdea">${ICON("shuffle")} ${L("فكرة تانية", "Another idea")}</button><button type="button" class="grow" data-act="prClip">${ICON("refresh")} ${L("لقطة تانية", "Another clip")}</button></div>
    <button type="button" data-act="prEdit">${ICON("edit")} ${L("عدّل عليها على ذوقي", "Tweak it my way")}</button>`;
}
function openPropose() {
  PR = proposal();
  if (!PR) { sheet(`<div class="empty">${ICON("bulb")}<p>${L("خلصت أفكار بنك الكلام. اطلب من الفريق دفعة جديدة.", "The word bank is used up. Ask the team for a new batch.")}</p><button type="button" class="pri" data-act="t-ask">${L("اطلب من الفريق", "Ask the team")}</button></div>`); return; }
  panel(L("على ذوق الفريق", "Team's pick"), `<div id="prBody">${propHTML()}</div>`, { foot: `<button type="button" class="pri" data-act="prGo">${ICON("check")} ${L("تمام، اعملوها", "Great, make it")}</button>`, onClose: () => { PR = null; } });
  prMount();
}
const prMount = () => mount($("prStage"), { lines: PR.idea.lyrics, tag: PR.tag, look: PR.look, font: PR.font, y: PR.y, tag_y: PR.tag_y, media: itemMedia(PR.it), handle: acct().handle });
act("propose", openPropose);
act("prIdea", () => { const n = proposal(); if (!n) return toast(L("ما في أفكار تانية", "No other ideas")); PR = n; $("prBody").innerHTML = propHTML(); prMount(); vib(8); });
act("prClip", () => { const it = pickClip(PR.idea, PR.it?.key); if (!it) return toast(L("ما في لقطات تانية مناسبة", "No other matching clips")); PR.it = it; $("prBody").innerHTML = propHTML(); prMount(); vib(8); });
act("prEdit", () => { const P = PR; closeTop(); openMaker(({ lines: P.idea.lyrics, tag: P.tag, to: P.idea.to, mood: P.idea.mood, look: P.look, font: P.font, clip: P.it?.key || "" })); });
act("prGo", async () => { const P = PR; if (await sendNew({ lines: P.idea.lyrics, tag: P.tag, to: P.idea.to, mood: P.idea.mood, look: P.look, font: P.font, y: P.y, tag_y: P.tag_y, clip: P.it?.key || "" })) { closeTop(); emit("render"); } });

/* ---------- بنك الكلام ---------- */
let bankMood = "", bankTo = "";
export function bank(onUse) {
  const a = acct(), list = () => (a.ideas || []).filter(i => (!bankMood || i.mood === bankMood) && (!bankTo || i.to === bankTo));
  const draw = () => {
    const used = new Set(videos().map(v => (words(v)[0] || "").trim()));
    $("bankList").innerHTML = list().map(i => `<button type="button" class="idea" data-act="bankUse" data-id="${esc(i.id)}"><span class="lyr ar">${i.lyrics.map(esc).join("<br>")}</span><span class="why"><span>${esc(moodName(i.mood))}</span><span>${esc(toName(i.to))}</span>${i.tag ? `<span>♡ ${esc(i.tag)}</span>` : ""}${used.has(i.lyrics[0].trim()) ? `<span>${L("مستعملة", "Used")}</span>` : ""}</span></button>`).join("") || `<p class="mute small">${L("ما في شي بهالفلتر.", "Nothing for this filter.")}</p>`;
  };
  const el = panel(L("بنك الكلام", "Word bank"), `<p class="mute small">${L(`${(a.ideas || []).length} خاطرة كتبها الفريق، كلها كلامنا الخاص.`, `${(a.ideas || []).length} lines written by the team, all our own words.`)}</p>
    <div class="scrollx">${[["", L("الكل", "All")], ...MOODS.map(([x, e]) => [x, L(x, e)])].map(([k, l]) => `<button type="button" class="chip" data-act="bankMood" data-k="${esc(k)}" aria-pressed="${bankMood === k}">${l}</button>`).join("")}</div>
    ${seg("bankTo", bankTo, [["", L("الكل", "All")], ...TO.map(([x, e]) => [x, L(x, e)])])}<div id="bankList" style="display:grid;gap:.5rem"></div>`);
  el._use = onUse; draw(); el._draw = draw;
}
on("seg:bankTo", v => { bankTo = v; topPanel()?._draw?.(); });
const topPanel = () => [...document.querySelectorAll(".panel.on")].pop();
act("bankMood", b => { bankMood = b.dataset.k; b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); topPanel()?._draw?.(); });
act("bankUse", b => {
  const i = acct().ideas.find(x => x.id === b.dataset.id), p = topPanel();
  if (p?._use) return p._use(i);
  sheet(`<p class="lyr ar">${i.lyrics.map(esc).join("<br>")}</p>${i.tag ? `<p class="mute small">♡ ${esc(i.tag)}</p>` : ""}
    <button type="button" class="pri" data-act="bankMake" data-id="${esc(i.id)}">${ICON("edit")} ${L("اعمل فيديو فيها", "Make a video with it")}</button>
    <button type="button" data-act="bankCopy" data-id="${esc(i.id)}">${ICON("copy")} ${L("انسخ", "Copy")}</button>`);
});
act("bankMake", b => { const i = acct().ideas.find(x => x.id === b.dataset.id); closeTop(); closeTop(); openMaker({ lines: i.lyrics, tag: i.tag || prefs().tag, to: i.to, mood: i.mood }); });
act("bankCopy", b => { const i = acct().ideas.find(x => x.id === b.dataset.id); copy(i.lyrics.join("\n")); });
act("t-bank", () => bank());

/* ---------- قيّم فيديو ---------- */
act("t-rate", () => {
  const vs = videos().filter(v => v.status !== "needs-clip").sort((a, b) => (a.fb ? 1 : 0) - (b.fb ? 1 : 0) || (b.review === "pending") - (a.review === "pending") || b.n - a.n);
  sheet(`<h2>${L("قيّم فيديو", "Rate a video")} <small>${L("يلي ما تقيّموا أول", "Unrated first")}</small></h2>${vs.map(v => `<button type="button" class="pick" data-act="video" data-n="${v.n}">${thumb(v, .45)}<span><span class="lyr" style="font-size:.95rem">${esc(words(v)[0] || "")}</span><br><small class="mute">${L("فيديو", "Video")} ${v.n}${v.fb ? " · " + (v.fb.r === "up" ? "👍" : "👎") : ""}</small></span>${badge(v)}</button>`).join("") || `<p class="mute">${L("ما في فيديوهات جاهزة لسا.", "No ready videos yet.")}</p>`}`);
  hydrate($("sheet"));
});

/* ---------- عندي فيديو: اقتراحات من الفيديو نفسه ---------- */
let OWN = null;
act("t-own", () => {
  OWN = null;
  panel(L("عندي فيديو", "I have a video"), `<p class="mute small">${L("اختار فيديو أو صورة من تصويرك. بفحصها هون على الموبايل (ما بتنرفع لأي مكان) وبعطيك اقتراحات كيف نعملها.", "Pick a video or photo you shot. It's checked here on your phone (nothing is uploaded) and you get suggestions.")}</p>
    <label class="pri" style="display:flex;justify-content:center;align-items:center;min-height:3rem;border-radius:.9rem;cursor:pointer">${ICON("upload")} ${L("اختار من الموبايل", "Choose from phone")}<input type="file" id="ownF" accept="video/*,image/*" data-chg="ownPick" hidden></label>
    <div id="ownOut" style="display:grid;gap:.9rem"></div>`, { onClose: () => { if (OWN?.url) URL.revokeObjectURL(OWN.url); OWN = null; } });
});
act("ownPick", async b => {
  const f = b.files?.[0]; if (!f) return;
  if (OWN?.url) URL.revokeObjectURL(OWN.url);
  OWN = { f, url: URL.createObjectURL(f), kind: f.type.startsWith("image") ? "img" : "video" };
  $("ownOut").innerHTML = `<p class="mute small">${L("عم أفحصها…", "Checking…")}</p>`;
  try { Object.assign(OWN, await analyse(OWN)); } catch { OWN.fail = true; }
  ownDraw();
});
// بقرا الأبعاد والمدة، وبقيس الضو بكل تلت من الشاشة واللون، لأعرف وين ينحط الكلام وأي شكل بيناسب
async function analyse(o) {
  const el = o.kind === "img" ? new Image() : document.createElement("video");
  if (o.kind === "video") { el.muted = true; el.playsInline = true; el.preload = "auto"; }
  await new Promise((ok, no) => { el.onerror = no; if (o.kind === "img") el.onload = ok; else el.onloadeddata = ok; el.src = o.url; setTimeout(no, 15000); });
  const w = el.naturalWidth || el.videoWidth, h = el.naturalHeight || el.videoHeight, dur = o.kind === "video" ? el.duration : 0;
  const cv = document.createElement("canvas"); cv.width = 36; cv.height = 64; const cx = cv.getContext("2d", { willReadFrequently: true });
  const stats = { top: 0, mid: 0, low: 0, sat: 0, n: 0 };
  const sample = () => {
    // نقص الصورة لتصير طولية متل الريل
    const r = 9 / 16, sw = Math.min(w, h * r), sh = sw / r, sx = (w - sw) / 2, sy = (h - sh) / 2;
    cx.drawImage(el, sx, sy, sw, sh, 0, 0, 36, 64); const d = cx.getImageData(0, 0, 36, 64).data;
    for (let i = 0; i < d.length; i += 4) {
      const y = Math.floor(i / 4 / 36), lum = .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2], mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
      stats[y < 22 ? "top" : y < 44 ? "mid" : "low"] += lum / (36 * 21.3); stats.sat += mx ? (mx - mn) / mx : 0;
    }
    stats.n++;
  };
  if (o.kind === "img") sample();
  else for (const t of [.15, .5, .85]) { await new Promise(ok => { el.onseeked = ok; el.currentTime = Math.min(dur - .1, dur * t) || 0; setTimeout(ok, 2500); }); sample(); }
  const k = stats.n; return { w, h, dur, top: stats.top / k, mid: stats.mid / k, low: stats.low / k, sat: stats.sat / k / (36 * 64) };
}
function tips(o) {
  const t = [];
  if (o.fail) return [L("ما قدرت افحص هالملف على هالموبايل، بس فيك تبعته للفريق.", "Couldn't check this file on this phone, but you can still send it to the team.")];
  if (o.w > o.h) t.push(L("الفيديو عرضي: رح ينقص من الجناب ليصير طولي 9:16. خلّي الشي المهم بالنص.", "It's landscape: the sides get cropped to 9:16. Keep the main thing in the middle."));
  else t.push(L("طولي متل الريل، ممتاز.", "Vertical like a reel — great."));
  if (Math.min(o.w, o.h) < 720) t.push(L(`الدقة واطية (${o.w}×${o.h}). إذا عندك نسخة أوضح أحسن.`, `Low resolution (${o.w}×${o.h}). A sharper copy is better.`));
  if (o.kind === "video") {
    if (o.dur < 6) t.push(L("قصير: منبطّئه شوي أو منكرّره ليوصل 10 ثواني.", "Short: we slow it down or loop it to reach 10 seconds."));
    else if (o.dur <= 20) t.push(L(`مدته ${Math.round(o.dur)} ثانية: منختار منه 10 لـ 15 ثانية، 3 ثواني لكل سطر.`, `${Math.round(o.dur)} s long: we use 10–15 seconds, about 3 per line.`));
    else t.push(L(`طويل (${Math.round(o.dur)} ثانية): منختار أحلى 12 ثانية منه.`, `Long (${Math.round(o.dur)} s): we pick the best 12 seconds.`));
  } else t.push(L("صورة: منعمل عليها حركة زوم خفيفة لتصير فيديو.", "A photo: we add a slow zoom to make it a video."));
  if (o.top > 150) t.push(L("الضو قوي فوق: منحط الكلام بالنص.", "Bright at the top: we put the words in the middle."));
  else t.push(L("فوق هادي: الكلام بيبيّن منيح بالتلت الفوقاني.", "The top is calm: the words read well in the upper third."));
  if (o.low > 160) t.push(L("تحت مضوي: منطلّع الكلمتين تحت لفوق شوي.", "Bright at the bottom: we lift the words below a bit."));
  if (o.mid < 40 && o.top < 40) t.push(L("الفيديو كتير معتم: منفتّحه شوي ليبيّن.", "Very dark: we brighten it a little."));
  t.push(o.sat < .18 ? L("ألوانه هادية: بيطلع حلو بالأبيض والأسود.", "Muted colors: it looks great in black and white.") : L("فيه ألوان دافية: «ليل دافي» بيليق فيه.", "Warm colors: Warm night suits it."));
  return t;
}
function ownDraw() {
  const o = OWN, y = o.top > 150 ? 44 : 29, ty = o.low > 160 ? 66 : 75, look = o.sat < .18 ? "bw" : "warm", p = prefs();
  const ideas = (acct().ideas || []).filter(i => !p.moods?.length || p.moods.includes(i.mood)).slice(0, 3);
  o.cfg = { lines: ideas[0]?.lyrics || ["", ""], tag: ideas[0]?.tag || p.tag || "", look, font: p.font === "amiri" ? "amiri" : "ruqaa", y, tag_y: ty, media: { kind: o.kind, src: o.url }, handle: acct().handle };
  $("ownOut").innerHTML = `<div class="stagewrap" id="ownStage"></div>
    <div class="card"><h3>${L("اقتراحاتي", "My suggestions")}</h3><ul class="small" style="margin:0;padding-inline-start:1.2rem;display:grid;gap:.3rem">${tips(o).map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
    ${ideas.length ? `<div class="card"><h3>${L("كلام بيليق عليه", "Words that fit")} <small>${L("من بنك الكلام حسب توجيهك", "From the word bank, by your direction")}</small></h3>${ideas.map((i, k) => `<button type="button" class="idea" data-act="ownIdea" data-k="${k}"><span class="lyr ar">${i.lyrics.map(esc).join("<br>")}</span></button>`).join("")}</div>` : ""}
    <label class="row" style="display:flex"><input type="checkbox" id="ownMine"> ${L("هاد تصويري أنا (ولا فيه شي من حسابات تانية أو حفلات)", "I shot this myself (nothing from other accounts or concerts)")}</label>
    <button type="button" class="pri" data-act="ownSend">${ICON("send")} ${L("ابعتها للفريق مع الاقتراحات", "Send it to the team with the suggestions")}</button>
    <p class="hint">${L("بتنفتح قائمة المشاركة: اختار تطبيق Claude وابعتها بالمحادثة. ما بتنرفع على GitHub.", "The share menu opens: pick the Claude app and send it in the chat. It isn't uploaded to GitHub.")}</p>`;
  o._ideas = ideas; mount($("ownStage"), o.cfg);
}
act("ownIdea", b => { const i = OWN._ideas[+b.dataset.k]; OWN.cfg = { ...OWN.cfg, lines: i.lyrics, tag: i.tag || OWN.cfg.tag }; mount($("ownStage"), OWN.cfg); vib(8); });
act("ownSend", async () => {
  if (!$("ownMine").checked) return toast(L("أكّد إنو التصوير إلك أول", "Confirm you shot it first"));
  const c = OWN.cfg, txt = `🎬 ${L("فيديو من تصويري لـ", "My own footage for")} ${acct().handle}\n${L("الكلام:", "Words:")}\n${c.lines.join("\n")}\n${c.tag ? "♡ " + c.tag + "\n" : ""}${L("الشكل:", "Look:")} ${c.look} · y ${c.y} · tag_y ${c.tag_y}\n\n${L("الاقتراحات:", "Suggestions:")}\n- ${tips(OWN).join("\n- ")}`;
  await share(txt, null, [OWN.f]);
});

/* ---------- كابشن وهاشتاغات ---------- */
act("t-capt", () => {
  const vs = [...videos()].sort((a, b) => b.n - a.n), ct = ctas().filter(Boolean), hs = acct().hashtags || [];
  panel(L("كابشن وهاشتاغات", "Caption & hashtags"), `<label>${L("الفيديو", "Video")}<select id="cpV" data-chg="cpUpd">${vs.map(v => `<option value="${v.n}">${v.n}: ${esc(words(v)[0] || "")}</option>`).join("")}</select></label>
    ${ct.length ? `<label>${L("جملة الدعوة", "Call to action")}<select id="cpC" data-chg="cpUpd">${ct.map((c, i) => `<option value="${i}">${esc(c)}</option>`).join("")}</select></label>` : ""}
    <h3>${L("الهاشتاغات", "Hashtags")}</h3><div class="chips" id="cpH">${hs.map(h => `<button type="button" class="chip" data-act="cpTag" aria-pressed="true">${esc(h)}</button>`).join("")}</div>
    <div class="copyrow"><span id="cpOut"></span><button type="button" data-act="cpGo">${L("نسخ", "Copy")}</button></div>
    <p class="hint">${L("نصيحة: 3 لـ 5 هاشتاغات بيكفّوا، وجملة الدعوة بتخلّي الناس تبعت الفيديو لحدا.", "Tip: 3–5 hashtags are enough; the call to action gets people to send it to someone.")}</p>`);
  cpUpd();
});
function cpUpd() {
  const v = videos().find(x => x.n === +$("cpV").value), c = ctas().filter(Boolean)[+($("cpC")?.value || 0)] || "", hs = [...$("cpH").querySelectorAll("[aria-pressed=true]")].map(x => x.textContent);
  $("cpOut").textContent = `${words(v).join(v.lyrics?.length ? "\n" : " ")}\n\n${c}\n\n${hs.join(" ")}`.replace(/\n{3,}/g, "\n\n").trim();
}
act("cpUpd", cpUpd);
act("cpTag", b => { b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true"); cpUpd(); });
act("cpGo", () => copy($("cpOut").textContent, L("نُسخ الكابشن", "Caption copied")));

/* ---------- اطلب من الفريق ---------- */
act("t-ask", () => {
  sheet(`<h2>${L("اطلب من الفريق", "Ask the team")}</h2>
    ${seg("askK", "video", [["video", L("فيديو", "Video")], ["words", L("كلام", "Words")], ["other", L("شي تاني", "Other")]])}
    <label>${L("شو بدك؟", "What do you want?")}<textarea id="askT" maxlength="800" placeholder="${L("مثلاً: بدي فيديو عن الشتي والقهوة، إلها، كلام قصير", "e.g. a rain & coffee video for her, short words")}"></textarea></label>
    <button type="button" class="pri" data-act="askGo">${ICON("send")} ${L("ابعت", "Send")}</button>
    <p class="hint">${gh.connected() ? L("بيوصل كطلب بـ GitHub، وبتشوف الرد بـ «طلباتي».", "It arrives as a GitHub request; see replies in My requests.") : L("بتنبعت رسالة جاهزة للفريق بالمحادثة.", "A ready message goes to the team in the chat.")}</p>`);
});
act("askGo", async () => {
  const k = segVal($("sheet"), "askK"), t = $("askT").value.trim(); if (t.length < 4) return toast(L("اكتب شو بدك", "Write what you want"));
  const K = { video: L("فيديو", "Video"), words: L("كلام", "Words"), other: L("طلب", "Request") }[k];
  const title = `${K}: ${t.slice(0, 60)}`, body = `${t}\n\n— ${L("من تطبيق NA_IMI", "from the NA_IMI app")} (${acct().handle})`;
  if (await send({ what: "ask", msg: `${title}\n${t}`, gh: () => gh.issue(title, body, ["request"]) })) closeTop();
});

/* ---------- طلباتي ---------- */
act("t-inbox", async () => {
  const el = panel(L("طلباتي", "My requests"), `<div id="inb" style="display:grid;gap:.6rem"><p class="mute small">${L("عم يجيب…", "Loading…")}</p></div>`);
  if (!gh.connected()) { $("inb").innerHTML = `<div class="empty">${ICON("github")}<p>${L("لتشوف طلباتك وردود الفريق هون، اربط GitHub من الإعدادات.", "Connect GitHub in Settings to see your requests and the team's replies here.")}</p><button type="button" class="pri" data-act="goGh">${L("اربط GitHub", "Connect GitHub")}</button></div>`; return; }
  try {
    const info = gh.ghInfo(), list = await gh.api(`repos/${gh.repo()}/issues?state=all&per_page=30${info?.login ? "&creator=" + encodeURIComponent(info.login) : ""}`);
    const LB = { request: L("طلب", "Request"), bug: L("مشكلة", "Problem"), idea: L("فكرة", "Idea") };
    $("inb").innerHTML = list.filter(i => !i.pull_request).map(i => `<button type="button" class="idea" data-act="inbOpen" data-n="${i.number}"><span class="between" style="width:100%"><b class="small">${esc(i.title)}</b><span class="badge ${i.state === "open" ? "wait" : "ok"}"><i></i>${i.state === "open" ? L("مفتوح", "Open") : L("خلص", "Done")}</span></span><span class="why">${i.labels.map(l => `<span>${esc(LB[l.name] || l.name)}</span>`).join("")}<span>${esc(fmtDate(i.created_at, { dateStyle: "medium" }))}</span>${i.comments ? `<span>💬 ${i.comments}</span>` : ""}</span></button>`).join("") || `<p class="mute">${L("ما في طلبات لسا.", "No requests yet.")}</p>`;
  } catch (e) { $("inb").innerHTML = `<p class="err">${esc(gh.ghErr(e))}</p>`; }
});
act("inbOpen", async b => {
  const n = +b.dataset.n;
  sheet(`<p class="mute small">${L("عم يجيب…", "Loading…")}</p>`);
  try {
    const [i, cs] = await Promise.all([gh.api(`repos/${gh.repo()}/issues/${n}`), gh.comments(n)]);
    sheet(`<h2>${esc(i.title)}</h2><p class="small" style="white-space:pre-line">${esc(i.body || "")}</p>${cs.map(c => `<div class="card"><small class="mute">${esc(c.user?.login || "")} · ${esc(fmtDate(c.created_at))}</small><p class="small" style="white-space:pre-line">${esc(c.body || "")}</p></div>`).join("") || `<p class="mute small">${L("لسا ما في رد.", "No reply yet.")}</p>`}
      <a class="plain" href="${esc(i.html_url)}" target="_blank" rel="noopener"><button type="button" class="full">${ICON("github")} ${L("افتح بـ GitHub", "Open on GitHub")}</button></a>`);
  } catch (e) { sheet(`<p class="err">${esc(gh.ghErr(e))}</p>`); }
});
act("goGh", () => { closeTop(); afterBack(() => { location.hash = "#settings"; emit("open-gh"); }); });
