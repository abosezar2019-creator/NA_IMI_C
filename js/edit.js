// قسم المونتاج: مونتاج على الموبايل (قوالب جاهزة، مشاريعي، أدوات سريعة)، ومع الفريق (الاستوديو)، واللقطات (المكتبة)
import { $, S, L, esc, ICON, act, on, emit, seg, lib, toast, fmtDate, sheet, closeTop, vib } from "./core.js";
import * as studio from "./studio.js";
import * as library from "./library.js";
import { TPL, tplOf, newProject, trendsFor, clipFromLib, colorClip } from "./templates.js";
import { listP, getP, delP } from "./projects.js";
import { open as openEditor, drawTplThumbs, addFiles } from "./editor.js";

let sub = "make", PJ = null;
export const setSub = s => { sub = s; };
export function render(el) {
  el.innerHTML = `<div class="big-title"><span class="cal">${L("المونتاج", "Editor")}</span><h1>${L("اعمل فيديو بإيدك", "Make it yourself")}</h1></div>
  <div class="tabs2">${seg("esub", sub, [["make", L("مونتاج", "Edit")], ["team", L("مع الفريق", "With the team")], ["clips", L("اللقطات", "Clips")]])}</div>
  <div id="esub" class="vstack"></div>`;
  renderSub();
}
on("seg:esub", v => { sub = v; renderSub(); });
function renderSub() {
  const h = $("esub"); if (!h) return;
  if (sub === "team") return studio.render(h, true);
  if (sub === "clips") return library.render(h, true);
  h.innerHTML = makeHTML(); drawTplThumbs(h); projects();
}
function makeHTML() {
  const hot = new Set((S.data?.trends?.items || []).filter(t => t.template && !["warm", "blank"].includes(t.template)).map(t => t.template));
  return `<div class="newp">
      <label class="np pri">${ICON("upload")}<b>${L("من تصويري", "My footage")}</b><small>${L("فيديو أو صور من الموبايل", "Video or photos from the phone")}</small><input type="file" accept="video/*,image/*" multiple data-chg="pjFiles" hidden></label>
      <button type="button" class="np" data-act="pjLib">${ICON("library")}<b>${L("من المكتبة", "From the library")}</b><small>${L("لقطة مرخّصة", "A licensed clip")}</small></button>
      <button type="button" class="np" data-act="pjNew" data-k="type">${ICON("type")}<b>${L("كلام بس", "Words only")}</b><small>${L("على خلفية لون", "On a color background")}</small></button>
    </div>
  <div class="between"><h2>${L("قوالب جاهزة", "Ready templates")}</h2><small class="mute">${TPL.length}</small></div>
  <div class="tplgrid">${TPL.map(T => `<button type="button" data-act="pjNew" data-k="${T.k}"><canvas width="135" height="240" data-tpl="${T.k}"></canvas><b>${esc(L(...T.t))}${hot.has(T.k) && trendsFor(T.k).length ? ` <span class="hot">🔥</span>` : ""}</b><small>${esc(L(...T.d))}</small></button>`).join("")}</div>
  <div class="between"><h2>${L("مشاريعي", "My projects")}</h2><small class="mute" id="pjN"></small></div>
  <div id="pjList" class="pjlist"><p class="mute small">${L("عم يجيب…", "Loading…")}</p></div>
  <div class="card"><h3>${ICON("shield")} ${L("كيف بيشتغل", "How it works")}</h3><ul class="small mute" style="margin:0;padding-inline-start:1.2rem;display:grid;gap:.3rem">
    <li>${L("المونتاج كلّه هون على جهازك، وتصويرك ما بينرفع لأي مكان.", "All editing happens on your device; your footage is never uploaded.")}</li>
    <li>${L("بتصدّر MP4 للريل، صورة غلاف، أو شرائح كاروسيل، وبتشاركهم لإنستغرام مباشرة.", "Export an MP4 reel, a cover image or carousel slides, and share them straight to Instagram.")}</li>
    <li>${L("مع لقطات المكتبة: «ابعت للفريق» بيركّبها بالجودة الكاملة من اللقطة الأصلية.", "With library clips, “Send to the team” renders them at full quality from the original.")}</li>
    <li>${L("الصوت من مكتبة إنستغرام وقت النشر، والقسم «الصوت» بيقترحلك وحدة.", "Sound comes from Instagram's library when posting; the Sound tool suggests one.")}</li></ul></div>`;
}
async function projects() {
  const list = await listP(), host = $("pjList"); if (!host) return;
  $("pjN").textContent = list.length || "";
  host.innerHTML = list.length ? list.map(p => `<div class="pj"><button type="button" class="pjo" data-act="pjOpen" data-id="${esc(p.id)}">${p.thumb ? `<img src="${esc(p.thumb)}" alt="">` : `<span class="ph lib">${ICON("film")}</span>`}<span><b>${esc(p.name || L("مشروع", "Project"))}</b><small class="mute">${esc(L(...tplOf(p.tpl).t))} · ${esc(fmtDate(p.at, { dateStyle: "medium", timeStyle: "short" }))}</small><small class="lyr ar">${esc((p.lines || [])[0] || "")}</small></span></button><button type="button" class="ghost" data-act="pjMore" data-id="${esc(p.id)}" aria-label="${L("خيارات", "Options")}">${ICON("sliders")}</button></div>`).join("")
    : `<div class="card empty">${ICON("film")}<p>${L("لسا ما في مشاريع. اختار قالب أو ابلّش من تصويرك.", "No projects yet. Pick a template or start from your footage.")}</p></div>`;
}
on("edit-saved", () => { if ($("pjList")) projects(); });

async function go(P) { vib(8); await openEditor(P); }
act("pjNew", b => go(newProject(b.dataset.k)));
act("pjOpen", async b => { const P = await getP(b.dataset.id); if (P) go(P); else toast(L("ما لقيت المشروع", "Project not found")); });
act("pjMore", async b => {
  PJ = await getP(b.dataset.id); if (!PJ) return;
  sheet(`<h2>${esc(PJ.name || "")}</h2><button type="button" class="pri" data-act="pjOpen" data-id="${esc(PJ.id)}">${ICON("edit")} ${L("افتح", "Open")}</button>
    <button type="button" data-act="pjCopy">${ICON("copy")} ${L("اعمل نسخة", "Duplicate")}</button>
    <button type="button" class="danger" data-act="pjDel">${ICON("trash")} ${L("احذف المشروع", "Delete project")}</button>`);
});
act("pjCopy", async () => { const { putP } = await import("./projects.js"); const P = structuredClone(PJ); P.id = Math.random().toString(36).slice(2, 10); P.name = (P.name || "") + " ²"; P.at = Date.now(); await putP(P); closeTop(); projects(); toast(L("انعملت نسخة", "Duplicated")); });
act("pjDel", async () => { await delP(PJ.id); closeTop(); projects(); toast(L("انحذف المشروع", "Project deleted")); });
// مشروع جديد من تصويري أو من المكتبة: بيبلّش بقالب «ليل دافي» وكلام من البنك
act("pjFiles", async b => {
  const files = [...b.files]; b.value = ""; if (!files.length) return;
  const P = newProject("warm"); P.clips = [colorClip("warm", P.clips[0]?.len || 12)]; P.blankOk = true;
  await openEditor(P); addFiles(files);
});
act("pjLib", () => {
  if (!(lib().items || []).some(it => it.preview)) return toast(L("لقطات المكتبة بتبيّن هون بالنسخة الحقيقية", "Library clips show here in the real copy"), 2600);
  emit("pick-clip", { onPick: it => { const P = newProject("warm"), c = clipFromLib(it, P.clips[0]?.len || 12); if (!c) return; P.clips = [c]; closeTop(); go(P); } });
});
// من قسم الترندات: افتح قالب الترند
on("edit-tpl", k => { sub = "make"; go(newProject(k)); });
