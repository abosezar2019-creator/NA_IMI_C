// الرئيسية: شو الجاي، شو بانتظارك، والعدّ للنشر
import { $, S, L, esc, ICON, act, acct, videos, prefs, lib, words, stOf, LS, ring, copy, DAYS, toName } from "./core.js";
import { badge, thumb, hydrate, nextVideo, nextSlot, hourName, tags } from "./ui.js";
import { openVideo } from "./page.js";
import { unlockRec } from "./lock.js";
import * as gh from "./gh.js";

let installEvt = null;
export const setInstall = e => { installEvt = e; };

function todo() {
  if (S.demo && !S.open) return [];
  const vs = videos(), ap = LS("naimi-approved") || {}, out = [];
  const rev = vs.filter(v => stOf(v) === "ready" && v.review === "pending");
  const ready = vs.filter(v => stOf(v) === "ready" && v.review !== "pending" && !ap[v.n]);
  const mk = vs.filter(v => stOf(v) === "needs-clip");
  if (rev.length) out.push(["eye", L(`شوف ${rev.length > 1 ? `${rev.length} فيديوهات جديدة` : "فيديو جديد"} وقيّم`, `Review ${rev.length} new video${rev.length > 1 ? "s" : ""}`), L("الفريق ركّبهم لحاله، قلّو رأيك", "The team made them; tell it what you think"), `data-act="video" data-n="${rev[0].n}"`]);
  const nx = [...ready].sort((a, b) => b.n - a.n)[0];
  if (nx) out.push(["fp", L(`وافق على نشر فيديو ${nx.n}`, `Approve video ${nx.n}`), ready.length > 1 ? L(`${ready.length} جاهزين ناطرين موافقتك`, `${ready.length} ready, waiting for you`) : L("جاهز، ناطر موافقتك", "Ready, waiting for your approval"), `data-act="video" data-n="${nx.n}"`]);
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
  ${v ? `<div class="card hero">${thumb(v, .6)}<div class="body">${badge(v)}<b class="lyr ar">${words(v).slice(0, 2).map(esc).join("<br>")}</b><p class="mute small">${L("فيديو", "Video")} ${v.n}${v.to ? " · " + esc(toName(v.to)) : ""}</p><div class="row"><button type="button" class="pri" data-act="video" data-n="${v.n}">${stOf(v) === "ready" ? L("شوف ووافق", "Watch & approve") : L("التفاصيل", "Details")}</button></div></div></div>`
    : `<div class="card"><p>${L("خلصت الفيديوهات. اعمل واحد جديد من الاستوديو، أو خلّي الفريق يقترح.", "All done. Make a new one in the Studio, or let the team suggest.")}</p><button type="button" class="pri" data-act="propose">${ICON("sparkle")} ${L("على ذوق الفريق", "Team's pick")}</button></div>`}
  ${td.length ? `<div class="card"><h2>${L("بانتظارك", "Waiting for you")} <small>${td.length}</small></h2><div class="todo">${td.map(([i, t, s, a]) => `<button type="button" ${a}><span class="ic">${ICON(i)}</span><span><b>${t}</b><small>${s}</small></span>${ICON("chev", "i chev")}</button>`).join("")}</div></div>` : ""}
  <div class="card"><h2>${L("العدّ للنشر", "Countdown")} <small id="slotLbl"></small></h2><div class="count" id="count">--:--:--</div><p class="mute small" id="slotNote"></p></div>
  <div class="card rings">${ring(rd, all, L("جاهزين", "Ready"))}${ring(ap, Math.max(rd, 1), L("وافقت", "Approved"))}${ring(ps, all, L("انتشروا", "Posted"))}</div>
  <div class="quick">
    <button type="button" data-act="maker">${ICON("edit")}${L("فيديو على ذوقي", "My way")}</button>
    <button type="button" data-act="propose">${ICON("sparkle")}${L("اقتراح الفريق", "Team's pick")}</button>
    <button type="button" data-act="goTab" data-t="library">${ICON("library")}${L("اللقطات", "Clips")}</button>
    <button type="button" data-act="cpTagsH">${ICON("hash")}${L("الهاشتاغات", "Hashtags")}</button>
  </div>
  ${installEvt ? `<div class="card"><h2>${L("ثبّت التطبيق", "Install the app")}</h2><p class="mute small">${L("بيصير بقائمة تطبيقاتك ويفتح بشاشة كاملة، وبيشتغل بلا نت.", "It joins your app list, opens full screen and works offline.")}</p><button type="button" class="pri" data-act="install">${L("تثبيت NA_IMI", "Install NA_IMI")}</button></div>` : ""}
  ${!LS("naimi-news-2") ? `<div class="card"><div class="between"><h2>${ICON("star")} ${L("جديد بالتطبيق", "New in the app")}</h2><button type="button" class="ghost rb" data-act="newsOff" aria-label="${L("سكّر", "Close")}">${ICON("x")}</button></div><p class="small">${L("صار فيه أقسام: صفحتك، استوديو بتعمل فيه فيديو على ذوقك أو على ذوق الفريق، مكتبة لقطات مرخّصة، وإعدادات كاملة.", "Now with sections: your page, a studio to make videos your way or the team's, a licensed clip library, and full settings.")}</p><button type="button" data-act="sNews">${L("شو كمان؟", "What else?")}</button></div>` : ""}`;
  hydrate(el); tick();
}
export function tick() {
  const c = $("count"); if (!c) return;
  const p = prefs(), s = nextSlot(p), now = new Date(); if (!s) return;
  const ms = s - now, vs = videos(), D = DAYS();
  if (ms <= 0) { c.textContent = L("هلّق", "Now"); $("slotLbl").textContent = L("وقت النشر", "Time to post"); $("slotNote").textContent = L("نزّل الفيديو وشاركه بالستوري.", "Download the video and share it to your story."); return; }
  const t = Math.floor(ms / 1000), q = n => String(n).padStart(2, "0"); c.textContent = `${q(Math.floor(t / 3600))}:${q(Math.floor(t % 3600 / 60))}:${q(t % 60)}`;
  const today = s.toDateString() === now.toDateString(), hn = hourName(p.post_hour ?? 22);
  $("slotLbl").textContent = today ? L(`الليلة الساعة ${hn}`, `Tonight at ${hn}`) : L(`${D[s.getDay()]} الساعة ${hn}`, `${D[s.getDay()]} at ${hn}`);
  const ready = vs.filter(v => stOf(v) === "ready").length, any = vs.some(v => stOf(v) === "posted");
  $("slotNote").textContent = !any && ready < 3 ? L(`منبلّش لما يجهز 3 فيديوهات. هلّق ${ready} جاهز.`, `We start once 3 are ready. ${ready} ready now.`) : L("حضّر الكابشن قبل بربع ساعة.", "Get the caption ready 15 minutes before.");
}
act("cpTagsH", () => copy(tags(), L("نُسخت الهاشتاغات", "Hashtags copied")));
act("newsOff", b => { LS("naimi-news-2", 1); b.closest(".card").remove(); });
act("install", async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; document.querySelector('[data-act="install"]')?.closest(".card")?.remove(); });
