// صفحتي: كل شي مخصّص لحساب إنستغرام (الفيديوهات، الجدول، الهوية، والتوجيه يلي الفريق بيمشي عليه)
import { $, S, SET, L, esc, ICON, act, on, emit, acct, videos, prefs, words, stOf, posted, LS, sheet, closeTop, copy, toast, vib, seg, segVal, MOODS, moodName, TO, toName, DAYS, fmtDate, lib, download } from "./core.js";
import { badge, thumb, hydrate, caption, ctas, tags, nextSlot, hourName, send, sendVideo, stKey } from "./ui.js";
import { auth, videoURL, posterURL, unlock } from "./lock.js";
import * as gh from "./gh.js";
import { mount, update } from "./stage.js";

let sub = "videos", filt = "all";
export const setSub = s => { sub = s; };

export function render(el) {
  const a = acct(), vs = videos(), all = vs.length, rd = vs.filter(v => stOf(v) === "ready").length, ps = vs.filter(v => stOf(v) === "posted").length;
  el.innerHTML = `<div class="big-title"><span class="cal">${L("صفحتي", "My page")}</span><h1>${esc(a.handle)}</h1></div>
  <div class="card acct"><span class="av"><img src="icons/icon-192.png" alt=""></span><div><b>${esc(a.name || "")}</b><p class="mute small ltr">${esc(a.handle)} · Instagram</p>
    <p class="tiny mute">${L(`${all} فيديو · ${rd} جاهز · ${ps} انتشر`, `${all} videos · ${rd} ready · ${ps} posted`)}</p></div>
    <a class="plain" href="${esc(a.url)}" target="_blank" rel="noopener"><button type="button" class="rb" aria-label="${L("افتح الحساب", "Open account")}">${ICON("ig")}</button></a></div>
  <p class="mute small">${L("الفريق بيشتغل على هالصفحة لحاله: بيكتب، بيجيب اللقطات، وبيركّب. إنت بتوجّهه من «التوجيه» وبتقيّم كل فيديو، وما بينتشر شي إلا بموافقتك.", "The team works on this page by itself: writing, finding clips and editing. You steer it in Direction, rate each video, and nothing is posted without your approval.")}</p>
  <div class="tabs2">${seg("psub", sub, [["videos", L("الفيديوهات", "Videos")], ["plan", L("الجدول", "Schedule")], ["id", L("الهوية", "Identity")], ["dir", L("التوجيه", "Direction")]])}</div>
  <div id="psub"></div>`;
  renderSub();
}
on("seg:psub", v => { sub = v; renderSub(); });
function renderSub() {
  const host = $("psub"); if (!host) return;
  host.innerHTML = sub === "plan" ? planHTML() : sub === "id" ? idHTML() : sub === "dir" ? dirHTML() : videosHTML();
  host.style.display = "grid"; host.style.gap = ".9rem";
  if (sub === "videos") hydrate(host);
}

/* ---------- الفيديوهات ---------- */
function videosHTML() {
  const vs = [...videos()].sort((a, b) => a.n - b.n), F = [["all", L("الكل", "All")], ["review", L("قيّمها", "Rate")], ["ready", L("جاهزة", "Ready")], ["needs-clip", L("عم تنجهّز", "In progress")], ["posted", L("انتشرت", "Posted")]];
  const cnt = k => k === "all" ? vs.length : vs.filter(v => stKey(v) === k).length;
  return `<div class="scrollx">${F.map(([k, l]) => `<button type="button" class="chip" data-act="pfilt" data-k="${k}" aria-pressed="${filt === k}">${l} <small class="mute">${cnt(k)}</small></button>`).join("")}</div>
  ${vs.length ? `<div class="vgrid">${vs.map(v => { const hide = filt !== "all" && stKey(v) !== filt; return `<button type="button" data-act="video" data-n="${v.n}" class="${hide ? "dim" : ""}" aria-label="${L("فيديو", "Video")} ${v.n}"><span class="n">${v.n}</span>${v.pin ? `<span class="pin">${ICON("pin")}</span>` : ""}${thumb(v, .62)}<span class="st">${badge(v)}</span>${v.fb?.r ? `<span class="fb">${v.fb.r === "up" ? "👍" : "👎"}</span>` : ""}</button>`; }).join("")}</div>`
    : `<div class="card empty">${ICON("video")}<p>${L("ما في فيديوهات لسا.", "No videos yet.")}</p></div>`}
  <p class="mute small">${L("الشبكة بالترتيب يلي رح تبيّن فيه بالحساب. اضغط أي فيديو لتشوفه، تقيّمه، تعدّل كلامه أو توافق على نشره.", "The grid in the order it will show on the account. Tap a video to watch, rate, edit or approve it.")}</p>`;
}
act("pfilt", b => { filt = b.dataset.k; renderSub(); });
act("video", b => openVideo(+b.dataset.n));

export async function openVideo(n) {
  const v = videos().find(x => x.n === n); if (!v) return;
  const s = stOf(v), hasOut = /^(https:\/\/|v\/)/.test(v.output || ""), fbv = v.fb?.r;
  sheet(`<div class="sv">${thumb(v, .8)}<div class="kv"><div class="row">${badge(v)}${v.pin ? `<span class="badge done">${ICON("pin", "i")} ${L("يتثبّت", "Pin")}</span>` : ""}</div>
      <div><small>${L("فيديو", "Video")} ${v.n}${v.to ? " · " + esc(toName(v.to)) : ""}${v.mood ? " · " + esc(moodName(v.mood)) : ""}</small><b class="lyr ar">${words(v).map(esc).join("<br>")}</b>${v.tag ? `<span class="mute small">${L("وتحت:", "Below:")} ${esc(v.tag)} ♡</span>` : ""}</div>
      <div><small>${L("اللقطة", "Clip")}</small><span class="small">${esc(v.shot || "")}</span></div>
      ${v.credit ? `<div><small>${L("اللقطة من", "Clip by")}</small><span class="small">${esc(v.credit)} · ${esc(v.provider || "")}</span></div>` : ""}</div></div>
    ${hasOut ? `<video class="player" id="vplay" controls playsinline preload="metadata"></video><a class="plain" id="vdl" download="na_imi-${v.n}.mp4"><button type="button" class="full">${ICON("download")} ${L("نزّل الفيديو", "Download video")}</button></a>` : ""}
    ${s === "needs-clip" ? `<div class="lic">${ICON("bot")}<span>${v.clip_id ? L("اخترت اللقطة من المكتبة. الفريق عم يركّب الفيديو، وبيبيّن هون لما يخلص.", "You picked the clip from the library. The team is putting the video together; it shows here when done.") : L(`الفريق عم يدوّر على لقطة («${esc(v.search || "")}») ويركّبها لحاله.`, `The team is looking for a clip ("${esc(v.search || "")}") and will edit it by itself.`)}</span></div>` : ""}
    ${s !== "needs-clip" && !S.demo ? `<div class="card"><h3>${L("شو رأيك؟", "What do you think?")} <small>${L("الفريق بيتعلّم من تقييمك", "The team learns from your rating")}</small></h3>
      <div class="fbbar"><button type="button" data-act="fb" data-n="${v.n}" data-r="up" aria-pressed="${fbv === "up"}" aria-label="${L("عجبني", "I like it")}">👍</button><button type="button" data-act="fb" data-n="${v.n}" data-r="down" aria-pressed="${fbv === "down"}" aria-label="${L("ما عجبني", "I don't like it")}">👎</button></div>
      <div id="fbwhy" hidden></div>${v.fb?.note ? `<p class="small mute">${L("ملاحظتك:", "Your note:")} ${esc(v.fb.note)}</p>` : ""}</div>` : ""}
    ${!S.demo ? `<div class="list">
      <button type="button" data-act="editWords" data-n="${v.n}"><span class="li">${ICON("edit")}</span><span><b>${L("عدّل الكلام", "Edit the words")}</b><small>${L("بيتركّب من جديد على نفس اللقطة", "Re-rendered on the same clip")}</small></span><span class="val">${ICON("chev", "i chev")}</span></button>
      <button type="button" data-act="editLook" data-n="${v.n}"><span class="li">${ICON("sliders")}</span><span><b>${L("عدّل الشكل", "Edit the look")}</b><small>${L("اللون، الخط، ومكان الكلام", "Color, font and text position")}</small></span><span class="val">${ICON("chev", "i chev")}</span></button>
      ${s !== "needs-clip" ? `<button type="button" data-act="redo" data-n="${v.n}"><span class="li">${ICON("refresh")}</span><span><b>${L("بدّل اللقطة", "Change the clip")}</b><small>${L("الفريق بيجيب غيرها، أو اختار وحدة من المكتبة", "The team finds another, or pick one from the library")}</small></span><span class="val">${ICON("chev", "i chev")}</span></button>` : ""}
    </div>` : ""}
    ${v.sound ? `<div class="copyrow"><span>🎵 ${esc(v.sound.song)}<br><small class="mute">${L("بمكتبة إنستغرام وقت النشر. إذا مش موجودة:", "From the Instagram library when posting. If missing:")} ${esc(v.sound.alt)}</small></span><button type="button" data-act="cpSong" data-n="${v.n}">${L("نسخ", "Copy")}</button></div>` : ""}
    <div class="copyrow"><span>${esc(caption(v))}</span><button type="button" data-act="cpCap" data-n="${v.n}">${L("نسخ", "Copy")}</button></div>
    ${v.source ? `<p class="small mute">${L("مصدر اللقطة:", "Clip source:")} <a href="${esc(/^https:\/\//.test(v.source) ? v.source : "#")}" target="_blank" rel="noopener">${esc(v.provider || "Pixabay")}</a> · ${L("مرخّصة ومسجّلة", "licensed and logged")}</p>` : ""}
    ${S.demo ? `<p class="mute small">${L("هاد مثال من النسخة التجريبية.", "This is a demo example.")}</p><button type="button" class="pri" data-act="unlock">${L("افتح النسخة الحقيقية", "Open the real copy")}</button>` : approveBlock(v, s)}
    ${!S.demo && s !== "needs-clip" ? `<button type="button" data-act="posted" data-n="${v.n}">${s === "posted" ? L("رجّعها لغير منشورة", "Mark as not posted") : L("علّمها إنها انتشرت", "Mark as posted")}</button>` : ""}`);
  if (hasOut) {
    try {
      const [u, p] = await Promise.all([videoURL(v), posterURL(v).catch(() => "")]);
      const vid = $("vplay"); if (!vid) return; if (p) vid.poster = p; vid.src = u; $("vdl").href = u;
    } catch { toast(L("ما قدرت افتح الفيديو", "Couldn't open the video")); }
  }
}
function approveBlock(v, s) {
  if (s !== "ready") return "";
  const a = (LS("naimi-approved") || {})[v.n];
  return a ? `<p class="okline small">✅ ${L("وافقت على نشره", "You approved it")} ${esc(fmtDate(a))}</p><button type="button" data-act="shareAppr" data-n="${v.n}">${L("ابعت الموافقة مرة تانية", "Send the approval again")}</button>`
    : `<button type="button" class="pri" data-act="approve" data-n="${v.n}">${ICON("fp")} ${L("موافقة على النشر", "Approve for posting")}</button><p class="mute small">${L("بتتأكّد ببصمتك أو بكلمة السر، وبعدها بتبعت الموافقة للفريق بالمحادثة. ما بينتشر شي إلا بموافقتك.", "Confirm with your fingerprint or password, then send the approval to the team in the chat. Nothing is posted without it.")}</p>`;
}
act("unlock", () => unlock());
act("cpSong", b => { const v = videos().find(x => x.n === +b.dataset.n); copy(v.sound.song, L("نُسخ اسم الصوت، دوّر عليه بإنستغرام", "Sound name copied, search it on Instagram")); });
act("cpCap", b => { const v = videos().find(x => x.n === +b.dataset.n); copy(caption(v), L("نُسخ الكابشن", "Caption copied")); });

// الموافقة: تحقق ببصمة أو كلمة سر، بعدين رسالة موافقة بتنبعت للفريق. (الرسالة بالعربي دايماً لأنو الفريق بيستناها هيك)
const approvalText = n => {
  const v = videos().find(x => x.n === n), a = (LS("naimi-approved") || {})[n];
  return `✅ موافقة على النشر\nفيديو ${n}: «${words(v).slice(0, 2).join(" ")}»\nالحساب: ${acct().handle}\n${new Date(a || Date.now()).toLocaleString("ar")}\n(تأكّدت من تطبيق NA_IMI)`;
};
async function shareApproval(n) {
  const t = approvalText(n);
  if (navigator.share) { try { await navigator.share({ text: t }); return; } catch (e) { if (e.name === "AbortError") return; } }
  copy(t, L("نُسخت الموافقة، الصقها للفريق", "Approval copied — paste it to the team"));
}
act("shareAppr", b => shareApproval(+b.dataset.n));
act("approve", async b => {
  const n = +b.dataset.n, v = videos().find(x => x.n === n); if (!v) return;
  const d = await auth(L("موافقة على النشر", "Approve for posting"), `${L("فيديو", "Video")} ${n}: ${words(v).slice(0, 2).join(" ")}`); if (!d) return;
  if (d !== S.data) emit("data", d);
  const a = LS("naimi-approved") || {}; a[n] = Date.now(); LS("naimi-approved", a); vib([15, 60, 15]);
  openVideo(n); shareApproval(n);
});
act("posted", b => {
  const n = +b.dataset.n, v = videos().find(x => x.n === n), was = stOf(v) === "posted";
  was ? posted.delete(n) : posted.add(n); LS("posted", [...posted]); emit("render"); openVideo(n);
  if (gh.connected()) sendVideo(n, { status: was ? "ready" : "posted" }, was ? "Unmark posted" : "Mark posted", "");
  else toast(was ? L("رجعت لغير منشورة", "Marked as not posted") : L("تعلّمت إنها انتشرت 🎉", "Marked as posted 🎉"));
});

/* ---------- التقييم ---------- */
const WHY = [["clip", "اللقطة", "The clip"], ["words", "الكلام", "The words"], ["look", "الشكل والخط", "Look and font"], ["sound", "الصوت المقترح", "Suggested sound"], ["timing", "الطول والتوقيت", "Length and timing"]];
act("fb", b => {
  const n = +b.dataset.n, r = b.dataset.r;
  b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
  const box = $("fbwhy"); box.hidden = false;
  box.innerHTML = `<p class="small">${r === "up" ? L("حلو! شو أكتر شي عجبك؟ (اختياري)", "Nice! What did you like most? (optional)") : L("شو يلي ما زبط؟", "What didn't work?")}</p>
    <div class="chips">${WHY.map(([k, a, e]) => `<button type="button" class="chip" data-act="fbWhy" data-k="${k}" aria-pressed="false">${L(a, e)}</button>`).join("")}</div>
    <label>${L("ملاحظة للفريق", "Note for the team")}<textarea id="fbNote" maxlength="300" placeholder="${r === "up" ? L("مثلاً: بدي متل هيك أكتر", "e.g. more like this") : L("مثلاً: اللقطة فيها ضو قوي، والكلام طويل", "e.g. the light is too bright, the words are long")}"></textarea></label>
    ${r === "down" ? `<label class="row" style="display:flex"><input type="checkbox" id="fbRedo" checked> ${L("خلّي الفريق يبدّل اللقطة لحاله", "Let the team change the clip")}</label>` : ""}
    <button type="button" class="pri" data-act="fbSend" data-n="${n}" data-r="${r}">${ICON("send")} ${L("ابعت التقييم", "Send rating")}</button>`;
  box.querySelector("[data-k=clip]") && r === "down" && box.querySelector("[data-k=clip]").setAttribute("aria-pressed", "true");
  vib(8);
});
act("fbWhy", b => b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true"));
act("fbSend", async b => {
  const n = +b.dataset.n, r = b.dataset.r, box = $("fbwhy");
  const why = [...box.querySelectorAll("[data-act=fbWhy][aria-pressed=true]")].map(x => x.dataset.k), note = $("fbNote").value.trim();
  const change = { fb: { r, why, ...(note ? { note } : {}), at: new Date().toISOString().slice(0, 10) } };
  if (r === "up") change.review = "ok";
  if (r === "down" && $("fbRedo")?.checked && why.includes("clip")) change.redo = true;
  const ok = await sendVideo(n, change, r === "up" ? "Rate up" : "Rate down", L("تقييم", "Rating"));
  if (ok) { closeTop(); if (r === "down" && why.includes("words")) setTimeout(() => editWords(n), 350); else if (r === "down" && why.includes("look")) setTimeout(() => editLook(n), 350); }
});

/* ---------- تعديل الكلام والشكل ---------- */
export function linesEditor(lines, id = "ed") {
  const ls = lines.length ? [...lines] : ["", ""];
  return `<div class="lines" id="${id}">${ls.map((l, i) => lineRow(l, i)).join("")}</div>
    <div class="row"><button type="button" data-act="lnAdd" data-id="${id}">${ICON("plus")} ${L("سطر", "Line")}</button><span class="hint grow">${L("من 2 لـ 6 سطور، كل سطر لحد 40 حرف. كل سطر بيطلع لحاله متل كلمات الغنية.", "2 to 6 lines, up to 40 characters each. Each line shows on its own, like song lyrics.")}</span></div>`;
}
const lineRow = (l, i) => `<div class="ln"><input value="${esc(l)}" maxlength="40" data-inp="lnIn" aria-label="${L("سطر", "Line")} ${i + 1}" dir="rtl"><span class="cnt">${[...l].length}/40</span><button type="button" data-act="lnDel" aria-label="${L("احذف السطر", "Delete line")}">${ICON("minus")}</button></div>`;
act("lnAdd", b => { const box = $(b.dataset.id); if (box.children.length >= 6) return toast(L("6 سطور بالكتير", "6 lines at most")); box.insertAdjacentHTML("beforeend", lineRow("", box.children.length)); box.lastElementChild.querySelector("input").focus(); emit("lines", box.id); });
act("lnDel", b => { const box = b.closest(".lines"); if (box.children.length <= 2) return toast(L("سطرين عالأقل", "At least two lines")); b.closest(".ln").remove(); emit("lines", box.id); });
act("lnIn", b => { const c = b.nextElementSibling, n = [...b.value].length; c.textContent = `${n}/40`; c.classList.toggle("over", n > 40); emit("lines", b.closest(".lines").id); });
export const setLines = (id, lines) => { $(id).innerHTML = lines.map(lineRow).join(""); };
export const readLines = id => [...$(id).querySelectorAll("input")].map(i => i.value.trim()).filter(Boolean);
export const TAGS = ["إلك وبس", "على البال", "ابعتها إلها", "ابعتها إله", "كمّلها بالتعليقات"];
export const validTag = t => !t || (t.split(/\s+/).filter(Boolean).length <= 4);

export function editWords(n) {
  const v = videos().find(x => x.n === n); if (!v) return;
  sheet(`<h2>${L("عدّل الكلام", "Edit the words")} <small>${L("فيديو", "Video")} ${n}</small></h2>${linesEditor(words(v))}
    <label>${L("الكلمتين تحت", "Words below")}<input id="edTag" value="${esc(v.tag || "")}" maxlength="30" dir="rtl"></label>
    <div class="chips">${TAGS.map(t => `<button type="button" class="chip" data-act="tagPick" data-t="${esc(t)}" data-for="edTag">${esc(t)}</button>`).join("")}</div>
    <p class="hint">${L("كلامنا الخاص بس. كلمات الغنيات المشهورة ما بتنكتب جوّا الفيديو.", "Our own words only. Famous song lyrics are never written inside the video.")}</p>
    <button type="button" class="pri" data-act="wordsSend" data-n="${n}">${ICON("send")} ${L("ابعت للتركيب", "Send to re-render")}</button>`);
}
act("editWords", b => editWords(+b.dataset.n));
act("tagPick", b => { const i = $(b.dataset.for); i.value = b.dataset.t; i.dispatchEvent(new Event("input", { bubbles: true })); });
act("wordsSend", async b => {
  const n = +b.dataset.n, ly = readLines("ed"), tag = $("edTag").value.trim();
  if (ly.length < 2 || ly.length > 6 || ly.some(l => [...l].length > 40)) return toast(L("لازم من 2 لـ 6 سطور، وكل سطر لحد 40 حرف", "2 to 6 lines, 40 characters each"));
  if (!validTag(tag)) return toast(L("الكلمتين تحت: لحد 4 كلمات", "Words below: up to 4 words"));
  const ok = await sendVideo(n, { lyrics: ly, line1: ly[0], line2: ly[1], tag: tag || null, rerender: true }, "New words", L("كلام جديد", "New words"));
  if (ok) closeTop();
});

export function editLook(n) {
  const v = videos().find(x => x.n === n); if (!v) return;
  const c = { lines: words(v), tag: v.tag, look: v.look || "warm", font: v.font || (/--font amiri/.test(v.render || "") ? "amiri" : "ruqaa"), y: v.y ?? (+((v.render || "").match(/--y (\d+)/) || [])[1] || 29), tag_y: v.tag_y ?? 75, media: null, all: false };
  sheet(`<h2>${L("عدّل الشكل", "Edit the look")} <small>${L("فيديو", "Video")} ${n}</small></h2><div class="stagewrap" id="lkStage"></div>
    ${seg("lkLook", c.look, [["warm", L("ليل دافي", "Warm night")], ["bw", L("أبيض وأسود", "Black & white")]])}
    ${seg("lkFont", c.font, [["ruqaa", L("رقعة", "Ruqaa")], ["amiri", L("أميري", "Amiri")]])}
    <label>${L("مكان الكلام", "Text position")} <input type="range" id="lkY" min="14" max="55" value="${c.y}" data-inp="lkSlide"></label>
    ${v.tag ? `<label>${L("مكان الكلمتين تحت", "Position of the words below")} <input type="range" id="lkTy" min="35" max="80" value="${c.tag_y}" data-inp="lkSlide"></label>` : ""}
    <button type="button" class="pri" data-act="lookSend" data-n="${n}">${ICON("send")} ${L("ابعت للتركيب", "Send to re-render")}</button>`);
  const host = $("lkStage"); host._c = c; mount(host, c);
  posterURL(v).then(u => { if (u && host.isConnected) { c.media = { kind: "img", src: u }; mount(host, c); } }).catch(() => {});
}
act("editLook", b => editLook(+b.dataset.n));
const lkUpd = () => { const h = $("lkStage"); if (!h) return; const c = h._c; c.look = segVal(document, "lkLook"); c.font = segVal(document, "lkFont"); c.y = +$("lkY").value; if ($("lkTy")) c.tag_y = +$("lkTy").value; update(h, c); };
on("seg:lkLook", lkUpd); on("seg:lkFont", lkUpd); act("lkSlide", lkUpd);
act("lookSend", async b => {
  const n = +b.dataset.n, c = $("lkStage")._c;
  const ch = { look: c.look, font: c.font === "amiri" ? "amiri" : null, y: c.y, rerender: true }; if ($("lkTy")) ch.tag_y = c.tag_y;
  if (await sendVideo(n, ch, "New look", L("شكل جديد", "New look"))) closeTop();
});
act("redo", b => {
  const n = +b.dataset.n;
  sheet(`<h2>${L("بدّل اللقطة", "Change the clip")} <small>${L("فيديو", "Video")} ${n}</small></h2>
    <button type="button" class="pri" data-act="redoAuto" data-n="${n}">${ICON("bot")} ${L("خلّي الفريق يجيب غيرها", "Let the team find another")}</button>
    <button type="button" data-act="redoPick" data-n="${n}">${ICON("library")} ${L("اختار من المكتبة", "Pick from the library")}</button>
    <p class="hint">${L("اللقطة القديمة ما بترجع لهالفيديو.", "The old clip won't come back for this video.")}</p>`);
});
act("redoAuto", async b => { if (await sendVideo(+b.dataset.n, { redo: true }, "Change clip", L("بدّل اللقطة", "Change the clip"))) closeTop(); });
act("redoPick", b => { const n = +b.dataset.n; emit("pick-clip", { onPick: async it => { if (await sendVideo(n, { redo: true, clip_id: it.key }, "Change clip", L("بدّل اللقطة بلقطة من المكتبة", "Change to a library clip") + " " + it.key)) closeTop(); } }); });

/* ---------- الجدول ---------- */
const CHAL = [["انشر الفيديوهات بمواعيدها بالليل", "Post on schedule at night"], ["الخاطرة بتبين من أول ثانية", "The words show from the first second"], ["شارك كل ريل بالستوري مع سؤال أو تصويت", "Share every reel to your story with a question or poll"], ["ردّ على كل تعليق بأول ساعة", "Reply to every comment in the first hour"], ["جرّب Trial Reels لريلين", "Try Trial Reels for two reels"], ["استعمل صوت رائج ↗ لفيديو واحد", "Use a trending sound ↗ on one video"], ["ثبّت أفضل 3 فيديوهات بالشبكة", "Pin your best 3 videos on the grid"]];
const weekKey = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 1) % 7)); return "naimi-ch-" + d.toISOString().slice(0, 10); };
function planHTML() {
  const p = prefs(), days = p.post_days || [], today = new Date().getDay(), order = [6, 0, 1, 2, 3, 4, 5], D = DAYS();
  const q = [...videos()].sort((a, b) => b.n - a.n).filter(v => stOf(v) !== "posted"); let d = new Date(); const rows = [];
  for (const v of q) { const s = nextSlot(p, d); if (!s) break; rows.push([s, v]); d = new Date(s.getTime() + 3 * 3600e3); }
  const done = new Set(LS(weekKey()) || []);
  return `<div class="card"><h2>${L("الأسبوع", "The week")} <small>${L(`${days.length} أيام · الساعة ${hourName(p.post_hour ?? 22)}`, `${days.length} days · at ${hourName(p.post_hour ?? 22)}`)}</small></h2>
    <div class="week">${order.map(x => `<div class="${days.includes(x) ? "on" : ""} ${x === today ? "today" : ""}"><i></i>${D[x].replace("ال", "")}</div>`).join("")}</div>
    <p class="mute small">${L("الأيام والساعة بتتغيّر من «التوجيه». شارك كل فيديو بالستوري بعد ما ينشر.", "Days and time change in Direction. Share each video to your story after posting.")}</p>
    <button type="button" data-act="ics">${ICON("cal")} ${L("حطّ المواعيد بتقويم الموبايل", "Add the times to your phone calendar")}</button></div>
  <div class="card plan"><h2>${L("الخطة الجاية", "Coming up")} <small>${q.length ? L(`${q.length} باقي`, `${q.length} left`) : ""}</small></h2>
    <ol>${rows.map(([s, v]) => `<li><span class="d">${D[s.getDay()].replace("ال", "")}<b>${s.getDate()}</b></span><span><span class="lyr" style="font-size:1rem">${esc(words(v)[0] || "")}</span><br><span class="mute tiny">${L("فيديو", "Video")} ${v.n}</span></span>${badge(v)}</li>`).join("") || `<li><span></span><span class="mute">${L("ما في شي بالخطة.", "Nothing planned.")}</span><span></span></li>`}</ol></div>
  <div class="card"><h2>${L("تحديات الأسبوع", "This week's challenges")} <small>${done.size}/${CHAL.length}</small></h2><p class="mute small">${L("هيك منكبّر الوصول بحساب جديد. بتتصفّر كل سبت.", "How a new account grows its reach. Resets every Saturday.")}</p>
    <div class="chal">${CHAL.map((c, i) => `<label><input type="checkbox" data-chg="chal" data-i="${i}" ${done.has(i) ? "checked" : ""}>${esc(L(...c))}</label>`).join("")}</div></div>`;
}
act("chal", b => { const i = +b.dataset.i, d = new Set(LS(weekKey()) || []); b.checked ? d.add(i) : d.delete(i); LS(weekKey(), [...d]); vib(10); if (d.size === CHAL.length) toast(L("خلّصت تحديات الأسبوع 🔥", "All challenges done 🔥")); renderSub(); });
// ملف تقويم بمواعيد النشر كل أسبوع (بيفتح بتقويم الموبايل مع تذكير قبل ربع ساعة)
act("ics", () => {
  const p = prefs(), BY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"], h = String(p.post_hour ?? 22).padStart(2, "0"), d = new Date(), st = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//NA_IMI//app//AR", "BEGIN:VEVENT", `UID:naimi-post-${Date.now()}@na-imi`, `DTSTAMP:${st}T000000Z`, `DTSTART:${st}T${h}0000`, `DURATION:PT30M`,
    `RRULE:FREQ=WEEKLY;BYDAY=${(p.post_days || []).map(x => BY[x]).join(",")}`, `SUMMARY:${L("نشر فيديو NA_IMI", "Post an NA_IMI video")}`, `DESCRIPTION:${L("افتح التطبيق، وافق، انسخ الكابشن، وشارك بالستوري.", "Open the app, approve, copy the caption and share to your story.")}`,
    "BEGIN:VALARM", "TRIGGER:-PT15M", "ACTION:DISPLAY", `DESCRIPTION:${L("بعد ربع ساعة وقت النشر", "Posting in 15 minutes")}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  download("na_imi-schedule.ics", ics, "text/calendar");
});

/* ---------- الهوية ---------- */
function idHTML() {
  const a = acct(), bios = a.profile?.bios || [], snd = a.sounds || {};
  return `<div class="card"><h2>${L("البايو", "Bio")} <small>${L("اضغط لتنسخ", "Tap to copy")}</small></h2>${bios.map((b, i) => `<div class="copyrow"><span>${esc(b)}</span><button type="button" data-act="cpBio" data-i="${i}">${L("نسخ", "Copy")}</button></div>`).join("") || `<p class="mute small">—</p>`}</div>
  <div class="card"><h2>${L("الهاشتاغات", "Hashtags")}</h2><div class="chips">${(a.hashtags || []).map(t => `<span class="pill">${esc(t)}</span>`).join("")}</div><button type="button" data-act="cpTags">${ICON("hash")} ${L("نسخ الكل", "Copy all")}</button></div>
  <div class="card"><h2>${L("جمل الدعوة", "Calls to action")} <small>${L("آخر الكابشن", "End of caption")}</small></h2>${ctas().filter(Boolean).map((c, i) => `<div class="copyrow"><span>${esc(c)}</span><button type="button" data-act="cpCta" data-i="${i}">${L("نسخ", "Copy")}</button></div>`).join("") || `<p class="mute small">—</p>`}</div>
  ${Object.keys(snd).length ? `<div class="card"><h2>${L("الأصوات حسب المزاج", "Sounds by mood")} <small>${L("موسيقى بلا كلام", "Instrumental")}</small></h2>${Object.entries(snd).map(([m, s]) => `<div class="copyrow"><span><b>${esc(moodName(m))}</b> · ${esc(s.song)}<br><small class="mute">${esc(s.alt || "")}</small></span><button type="button" data-act="cpTxt" data-t="${esc(s.song)}">${L("نسخ", "Copy")}</button></div>`).join("")}<p class="hint">${L("الصوت بينضاف من مكتبة إنستغرام وقت النشر بس.", "Sounds are added from the Instagram library when posting only.")}</p></div>` : ""}`;
}
act("cpBio", b => copy(acct().profile.bios[+b.dataset.i], L("نُسخ البايو", "Bio copied")));
act("cpTags", () => copy(tags(), L("نُسخت الهاشتاغات", "Hashtags copied")));
act("cpCta", b => copy(ctas().filter(Boolean)[+b.dataset.i]));
act("cpTxt", b => copy(b.dataset.t));

/* ---------- التوجيه ---------- */
function taste() {
  const vs = videos().filter(v => v.fb?.r), up = vs.filter(v => v.fb.r === "up"), dn = vs.filter(v => v.fb.r === "down");
  if (!vs.length) return `<p class="mute small">${L("لما تقيّم الفيديوهات بـ 👍 و👎، بيبيّن هون شو بيعجبك، والفريق بيمشي عليه.", "Once you rate videos with 👍 and 👎, your taste shows here and the team follows it.")}</p>`;
  const cnt = (arr, f) => arr.reduce((m, v) => { const k = f(v); if (k) m[k] = (m[k] || 0) + 1; return m; }, {});
  const top = (m) => Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => k);
  const whyDn = cnt(dn.flatMap(v => v.fb.why || []).map(x => ({ x })), o => o.x), W = Object.fromEntries(WHY.map(([k, a, e]) => [k, L(a, e)]));
  const looks = top(cnt(up, v => v.look)), moods = top(cnt(up, v => v.mood)), tos = top(cnt(up, v => v.to));
  return `<div class="taste"><div><span>👍 ${up.length}</span><span>👎 ${dn.length}</span></div>
    ${looks.length ? `<div><span class="mute">${L("الشكل يلي بيعجبك", "Look you like")}</span><span>${looks.map(k => k === "bw" ? L("أبيض وأسود", "B&W") : L("ليل دافي", "Warm")).join("، ")}</span></div>` : ""}
    ${moods.length ? `<div><span class="mute">${L("المزاج", "Mood")}</span><span>${moods.map(moodName).join("، ")}</span></div>` : ""}
    ${tos.length ? `<div><span class="mute">${L("لمين", "For")}</span><span>${tos.map(toName).join("، ")}</span></div>` : ""}
    ${Object.keys(whyDn).length ? `<div><span class="mute">${L("أكتر شي ما بيزبط", "What misses most")}</span><span>${top(whyDn).map(k => W[k] || k).join("، ")}</span></div>` : ""}</div>`;
}
function dirHTML() {
  const p = prefs(), th = lib().themes || [], D = DAYS();
  const tstate = k => p.themes_more?.includes(k) ? "more" : p.themes_less?.includes(k) ? "less" : "";
  return `<div class="card"><h2>${L("ذوقك", "Your taste")} <small>${L("من تقييماتك", "from your ratings")}</small></h2>${taste()}</div>
  <div class="card" id="dirForm"><h2>${L("وجّه الفريق", "Steer the team")}</h2><p class="mute small">${L("الفريق بيقرا هالتوجيه قبل أي فيديو جديد للصفحة.", "The team reads this before any new video for the page.")}</p>
    <h3>${L("لمين الفيديوهات", "Who the videos are for")}</h3>${seg("dTo", p.to_mix, [["her", L("إلها أكتر", "More to her")], ["balanced", L("متوازن", "Balanced")], ["him", L("إله أكتر", "More to him")]])}
    <h3>${L("المزاج", "Mood")} <small class="hint">${L("اختار يلي بدك ياه أكتر", "Pick what you want more of")}</small></h3>
    <div class="chips">${MOODS.map(([a, e]) => `<button type="button" class="chip" data-act="tgl" data-g="mood" data-v="${esc(a)}" aria-pressed="${!!p.moods?.includes(a)}">${L(a, e)}</button>`).join("")}</div>
    ${th.length ? `<h3>${L("المحاور (اللقطات)", "Themes (clips)")} <small class="hint">${L("اضغط مرة: أكتر، مرتين: أقل", "Tap once: more, twice: less")}</small></h3>
    <div class="chips">${th.map(t => { const s = tstate(t.k); return `<button type="button" class="chip ${s}" data-act="tri" data-v="${t.k}" data-s="${s}" aria-pressed="${!!s}">${s === "more" ? "＋ " : s === "less" ? "－ " : ""}${esc(L(t.ar, t.en))}</button>`; }).join("")}</div>` : ""}
    <h3>${L("الشكل", "Look")}</h3>${seg("dLook", p.look, [["warm", L("ليل دافي", "Warm night")], ["bw", L("أبيض وأسود", "Black & white")], ["mix", L("نوّع", "Mix")]])}
    <h3>${L("خط الخواطر", "Lyrics font")}</h3>${seg("dFont", p.font, [["ruqaa", L("رقعة", "Ruqaa")], ["amiri", L("أميري", "Amiri")], ["mix", L("نوّع", "Mix")]])}
    <label>${L("الكلمتين تحت (الافتراضي)", "Default words below")}<input id="dTag" value="${esc(p.tag || "")}" maxlength="30" dir="rtl"></label>
    <div class="chips">${TAGS.map(t => `<button type="button" class="chip" data-act="tagPick" data-t="${esc(t)}" data-for="dTag">${esc(t)}</button>`).join("")}</div>
    <label>${L("كم فيديو بالأسبوع", "Videos per week")}: <b id="dPwV">${p.per_week}</b><input type="range" id="dPw" min="2" max="7" value="${p.per_week}" data-inp="pwOut"></label>
    <h3>${L("أيام النشر", "Posting days")}</h3><div class="chips">${[6, 0, 1, 2, 3, 4, 5].map(x => `<button type="button" class="chip" data-act="tgl" data-g="day" data-v="${x}" aria-pressed="${!!p.post_days?.includes(x)}">${D[x]}</button>`).join("")}</div>
    <label>${L("ساعة النشر", "Posting hour")}<select id="dHour">${[19, 20, 21, 22, 23].map(h => `<option value="${h}" ${h === (p.post_hour ?? 22) ? "selected" : ""}>${hourName(h)} (${h}:00)</option>`).join("")}</select></label>
    <label>${L("شي بدك الفريق يعرفه", "Anything the team should know")}<textarea id="dNotes" maxlength="600" placeholder="${L("مثلاً: بدي لقطات فيها شتي أكتر، وكلام أقصر", "e.g. more rain clips, shorter words")}">${esc(p.notes || "")}</textarea></label>
    <p class="hint">${esc(p.avoid || "")}</p>
    <button type="button" class="pri" data-act="dirSave">${ICON("send")} ${L("احفظ التوجيه", "Save direction")}</button></div>`;
}
act("tgl", b => b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true"));
act("tri", b => {
  const nx = { "": "more", more: "less", less: "" }[b.dataset.s || ""], t = lib().themes.find(x => x.k === b.dataset.v);
  b.dataset.s = nx; b.className = "chip " + nx; b.setAttribute("aria-pressed", !!nx); b.textContent = (nx === "more" ? "＋ " : nx === "less" ? "－ " : "") + L(t.ar, t.en);
});
act("pwOut", b => { $("dPwV").textContent = b.value; });
act("dirSave", async () => {
  const f = $("dirForm"), pick = g => [...f.querySelectorAll(`[data-act=tgl][data-g=${g}][aria-pressed=true]`)].map(x => x.dataset.v);
  const tri = s => [...f.querySelectorAll(`[data-act=tri][data-s=${s}]`)].map(x => x.dataset.v);
  const tag = $("dTag").value.trim(); if (!validTag(tag)) return toast(L("الكلمتين تحت: لحد 4 كلمات", "Words below: up to 4 words"));
  const days = pick("day").map(Number).sort();
  if (!days.length) return toast(L("اختار يوم نشر واحد عالأقل", "Pick at least one posting day"));
  const np = { to_mix: segVal(f, "dTo"), moods: pick("mood"), themes_more: tri("more"), themes_less: tri("less"), look: segVal(f, "dLook"), font: segVal(f, "dFont"), tag, per_week: +$("dPw").value, post_days: days, post_hour: +$("dHour").value, notes: $("dNotes").value.trim() };
  const a = acct();
  await send({ what: "prefs", msg: `${L("توجيه جديد للصفحة", "New direction for the page")}\n${JSON.stringify(np, null, 1)}`,
    gh: () => gh.editPrefs(a.id, d => Object.assign(d, np), "App: update direction"),
    local: () => { a.prefs = { ...a.prefs, ...np }; emit("render"); } });
});
