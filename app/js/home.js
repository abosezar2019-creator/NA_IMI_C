// الرئيسية: شو الجاي، شو بانتظارك، والعدّ للنشر
import { $, S, L, esc, ICON, act, acct, videos, prefs, lib, words, stOf, LS, ring, copy, DAYS, toName, fmtDate, toast } from "./core.js";
import { badge, thumb, hydrate, nextVideo, nextSlot, slotOf, hourName, tags } from "./ui.js";
import { toApprove } from "./page.js";
import { unlockRec, videoURL, posterURL } from "./lock.js";
import * as gh from "./gh.js";

let installEvt = null;
const hasOut = v => /^(https:\/\/|v\/)/.test(v.output || "");
// فيديو الرئيسية ما بيشتغل لحاله: صورة الغلاف وزر تشغيل، وبالكبس بيشتغل كامل مكانه
act("heroPlay", async b => {
  const v = videos().find(x => x.n === +b.dataset.n); if (!v || b._busy) return; b._busy = 1; b.classList.add("load");
  try {
    const [u, p] = await Promise.all([videoURL(v), posterURL(v).catch(() => "")]); if (!u) throw 0;
    const el = document.createElement("video"); el.className = "hvid"; el.controls = true; el.playsInline = true; el.setAttribute("playsinline", ""); if (p) el.poster = p; el.src = u;
    b.replaceWith(el); el.play().catch(() => {});
  } catch { b._busy = 0; b.classList.remove("load"); toast(L("ما قدرت افتح الفيديو", "Couldn't open the video")); }
});
export const setInstall = e => { installEvt = e; };

function todo() {
  if (S.demo && !S.open) return [];
  const vs = videos(), ap = LS("naimi-approved") || {}, out = [];
  const rev = vs.filter(v => stOf(v) === "ready" && v.review === "pending").sort((a, b) => (a.day || "9") < (b.day || "9") ? -1 : 1);
  const ready = vs.filter(v => stOf(v) === "ready" && v.review !== "pending" && !ap[v.n]);
  const mk = vs.filter(v => stOf(v) === "needs-clip"), batch = (LS("naimi-pub") || prefs().publish_mode) !== "manual", need = batch ? toApprove() : [];
  const nNew = n => n === 1 ? "فيديو جديد" : n === 2 ? "فيديوين جداد" : n <= 10 ? `${n} فيديوهات جديدة` : `${n} فيديو جديد`;
  if (rev.length) out.push(["eye", L(`شوف ${nNew(rev.length)} وقيّم`, `Review ${rev.length} new video${rev.length > 1 ? "s" : ""}`), L("الفريق ركّبهم لحاله. ابلّش بالأقرب موعداً، وقلّو رأيك", "The team made them. Start with the soonest and tell it what you think"), rev.length > 1 ? `data-act="goTab" data-t="review"` : `data-act="video" data-n="${rev[0].n}"`]);
  if (need.length) out.push(["fp", L(`وافق على دفعة الأسبوع (${need.length})`, `Approve this week's batch (${need.length})`), L("بصمة وحدة، والناشر بيجدولهن بمواعيدهن", "One fingerprint, and the publisher schedules them on time"), `data-act="batch"`]);
  const nx = [...ready].sort((a, b) => (a.day || "9") < (b.day || "9") ? -1 : 1)[0];
  if (nx && !batch) out.push(["fp", L(`وافق على نشر فيديو ${nx.n}`, `Approve video ${nx.n}`), ready.length > 1 ? L(`${ready.length} جاهزين ناطرين موافقتك`, `${ready.length} ready, waiting for you`) : L("جاهز، ناطر موافقتك", "Ready, waiting for your approval"), `data-act="video" data-n="${nx.n}"`]);
  if (mk.length) out.push(["bot", L(`${mk.length} عم يتجهّزوا`, `${mk.length} in progress`), L("الفريق عم يجيب اللقطات ويركّب", "The team is fetching clips and editing"), `data-act="goTab" data-t="page"`]);
  if (!gh.connected()) out.push(["github", L("اربط GitHub", "Connect GitHub"), L("لتوصل طلباتك وتقييماتك للفريق لحالها", "So requests and ratings reach the team by themselves"), `data-act="goGh"`]);
  if (!unlockRec() && !S.open && window.PublicKeyCredential) out.push(["fp", L("فعّل البصمة", "Turn on fingerprint"), L("لتفتح أسرع بدل كلمة السر", "Open faster than with the password"), `data-act="sLock"`]);
  if (lib().pending) out.push(["library", L(`الكشّاف جاب ${lib().pending} لقطة جديدة`, `The scout found ${lib().pending} new clips`), L("الفريق عم يراجعها بالعين قبل ما تبيّن بالمكتبة", "The team is checking them before they show in the library"), `data-act="goTab" data-t="library"`]);
  return out;
}

export function render(el) {
  const h = new Date().getHours(), v = nextVideo(), p = prefs(), vs = videos();
  const greet = h < 5 ? L("سهرانين؟", "Up late?") : h < 12 ? L("صباح الخير", "Good morning") : h < 17 ? L("نهارك سعيد", "Good afternoon") : L("مسا الخير", "Good evening");
  const all = vs.length || 1, rd = vs.filter(x => stOf(x) !== "needs-clip").length, ps = vs.filter(x => stOf(x) === "posted").length, ap = Object.keys(LS("naimi-approved") || {}).length;
  const td = todo();
  el.innerHTML = `${S.demo && !S.open ? `<div class="card demo"><span class="lk">${ICON("lock")}</span><div><b>${L("نسخة تجريبية", "Demo copy")}</b><p class="mute small">${L("يلي هون أمثلة بس. المعلومات الحقيقية مقفولة بكلمة سر وبصمة.", "These are examples only. The real data is locked with a password and fingerprint.")}</p></div><button type="button" class="pri" data-act="unlock">${L("افتح النسخة الحقيقية", "Open the real copy")}</button></div>` : ""}
  <div class="big-title"><span class="cal">${greet}</span><h1>${!v ? L("كل الفيديوهات انتشرت", "Everything is posted") : stOf(v) === "ready" ? L("جاهز للنشر", "Ready to post") : L("الفيديو الجاي", "Up next")}</h1></div>
  ${v ? `<div class="card hero">${hasOut(v) && !S.demo ? `<div class="hplay" role="button" tabindex="0" data-act="heroPlay" data-n="${v.n}" aria-label="${L("شغّل الفيديو", "Play the video")}">${thumb(v, .6)}<span class="pbtn">${ICON("play")}</span></div>` : thumb(v, .6)}<div class="body">${badge(v)}<b class="lyr ar">${words(v).slice(0, 2).map(esc).join("<br>")}</b><p class="mute small">${L("فيديو", "Video")} ${v.n}${v.to ? " · " + esc(toName(v.to)) : ""}${v.day || v.at ? " · " + esc(fmtDate(slotOf(v), { weekday: "long", day: "numeric", month: "long" })) : ""}</p><div class="row"><button type="button" class="pri" data-act="video" data-n="${v.n}">${stOf(v) === "ready" ? L("شوف ووافق", "Watch & approve") : L("التفاصيل", "Details")}</button></div></div></div>`
    : `<div class="card"><p>${L("خلصت الفيديوهات. اعمل واحد جديد بالمونتاج، أو خلّي الفريق يقترح.", "All done. Make a new one in the Editor, or let the team suggest.")}</p><button type="button" class="pri" data-act="propose">${ICON("sparkle")} ${L("على ذوق الفريق", "Team's pick")}</button></div>`}
  ${td.length ? `<div class="card"><h2>${L("بانتظارك", "Waiting for you")} <small>${td.length}</small></h2><div class="todo">${td.map(([i, t, s, a]) => `<button type="button" ${a}><span class="ic">${ICON(i)}</span><span><b>${t}</b><small>${s}</small></span>${ICON("chev", "i chev")}</button>`).join("")}</div></div>` : ""}
  <div class="card"><h2>${L("العدّ للنشر", "Countdown")} <small id="slotLbl"></small></h2><div class="count" id="count">--:--:--</div><p class="mute small" id="slotNote"></p></div>
  <div class="card rings">${ring(rd, all, L("جاهزين", "Ready"))}${ring(ap, Math.max(rd, 1), L("وافقت", "Approved"))}${ring(ps, all, L("انتشروا", "Posted"))}</div>
  <div class="quick">
    <button type="button" data-act="goTab" data-t="edit">${ICON("film")}${L("المونتاج", "Editor")}</button>
    <button type="button" data-act="propose">${ICON("sparkle")}${L("اقتراح الفريق", "Team's pick")}</button>
    <button type="button" data-act="goTab" data-t="trends">${ICON("flame")}${L("الترندات", "Trends")}</button>
    <button type="button" data-act="cpTagsH">${ICON("hash")}${L("الهاشتاغات", "Hashtags")}</button>
  </div>
  ${installEvt ? `<div class="card"><h2>${L("ثبّت التطبيق", "Install the app")}</h2><p class="mute small">${L("بيصير بقائمة تطبيقاتك ويفتح بشاشة كاملة، وبيشتغل بلا نت.", "It joins your app list, opens full screen and works offline.")}</p><button type="button" class="pri" data-act="install">${L("تثبيت NA_IMI", "Install NA_IMI")}</button></div>` : ""}
  ${!LS("naimi-news-3") ? `<div class="card"><div class="between"><h2>${ICON("star")} ${L("جديد بالتطبيق", "New in the app")}</h2><button type="button" class="ghost rb" data-act="newsOff" aria-label="${L("سكّر", "Close")}">${ICON("x")}</button></div><p class="small">${L("صار فيه «المونتاج»: محرّر فيديو على الموبايل بقوالب جاهزة وتصدير MP4. و«الترندات» من العالم مع مصادرها، والنشر التلقائي بموافقة على دفعة الأسبوع، وتبويب للفريق (15 وكيل) بصفحتي.", "New: the Editor, a phone video editor with ready templates and MP4 export. Plus global Trends with sources, autopilot with weekly batch approval, and a Team tab (15 agents) in My page.")}</p><button type="button" data-act="sNews">${L("شو كمان؟", "What else?")}</button></div>` : ""}`;
  hydrate(el); tick();
}
export function tick() {
  const c = $("count"); if (!c) return;
  const p = prefs(), v = nextVideo(), s = v ? slotOf(v, p) : nextSlot(p), now = new Date(); if (!s) return;
  const ms = s - now, vs = videos(), D = DAYS(), hn = `${hourName(s.getHours())}${s.getMinutes() ? ":" + String(s.getMinutes()).padStart(2, "0") : ""}`;
  if (ms <= 0) {
    const late = ms < -2 * 3600e3;
    c.textContent = late ? L("فات", "Late") : L("هلّق", "Now");
    $("slotLbl").textContent = v ? `${L("فيديو", "Video")} ${v.n}` : L("وقت النشر", "Time to post");
    $("slotNote").textContent = late ? L("فات موعده وما انعلّم إنو انتشر. علّمه من الفيديو نفسه، أو غيّر موعده.", "Its time passed and it isn't marked as posted. Mark it from the video, or change its date.") : stOf(v || {}) === "scheduled" ? L("مجدول، رح ينزل لحاله. شاركه بالستوري بعد ما ينزل.", "Scheduled; it goes out by itself. Share it to your story after.") : L("نزّل الفيديو وشاركه بالستوري.", "Download the video and share it to your story.");
    return;
  }
  // لحد 3 أيام: ساعات ودقايق وثواني، وبعدها بالأيام
  const t = Math.floor(ms / 1000), q = n => String(n).padStart(2, "0"), dd = Math.round(t / 86400);
  c.textContent = t < 72 * 3600 ? `${q(Math.floor(t / 3600))}:${q(Math.floor(t % 3600 / 60))}:${q(t % 60)}` : L(`بعد ${dd} أيام`, `In ${dd} days`);
  const today = s.toDateString() === now.toDateString();
  $("slotLbl").textContent = (today ? L(`الليلة الساعة ${hn}`, `Tonight at ${hn}`) : L(`${D[s.getDay()]} الساعة ${hn}`, `${D[s.getDay()]} at ${hn}`)) + (v ? ` · ${L("فيديو", "Video")} ${v.n}` : "");
  const ready = vs.filter(x => stOf(x) === "ready" || stOf(x) === "scheduled").length, any = vs.some(x => stOf(x) === "posted");
  $("slotNote").textContent = stOf(v || {}) === "scheduled" ? L("مجدول على إنستغرام، رح ينزل لحاله.", "Scheduled on Instagram; it goes out by itself.") : !any && ready < 3 ? L(`منبلّش لما يجهز 3 فيديوهات. هلّق ${ready} جاهز.`, `We start once 3 are ready. ${ready} ready now.`) : L("حضّر الكابشن قبل بربع ساعة.", "Get the caption ready 15 minutes before.");
}
act("cpTagsH", () => copy(tags(), L("نُسخت الهاشتاغات", "Hashtags copied")));
act("newsOff", b => { LS("naimi-news-3", 1); b.closest(".card").remove(); });
act("install", async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; document.querySelector('[data-act="install"]')?.closest(".card")?.remove(); });
