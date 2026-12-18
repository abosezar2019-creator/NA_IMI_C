// التحليلات (صفحتي): أرقام الحساب الحقيقية بس. بتوصل من صور شاشة صاحب الحساب، أو بيكتبها بإيدو، أو من vidIQ بعد موافقته. ولا رقم مخترع.
import { $, S, L, LOC, esc, ICON, act, acct, videos, words, emit } from "./core.js";
import { thumb, send, hourName } from "./ui.js";
import * as gh from "./gh.js";

const st = () => acct().stats || {};
const nf = n => n == null || n === "" ? "—" : Number(n).toLocaleString(LOC());
const dayOf = d => new Date(d + "T12:00:00");
const short = d => dayOf(d).toLocaleDateString(LOC(), { day: "numeric", month: "long" });
const M = [["views", "👁", "المشاهدات", "Views"], ["reach", "👥", "الوصول", "Reach"], ["sends", "📤", "الإرسال", "Sends"], ["saves", "🔖", "الحفظ", "Saves"], ["likes", "❤️", "اللايكات", "Likes"], ["comments", "💬", "التعليقات", "Comments"], ["watch", "⏱", "مدة المشاهدة", "Watch time"]];
const SRC = { screenshot: ["من صورة شاشة", "From a screenshot"], manual: ["كتبتها إنت", "Entered by you"], vidiq: ["من vidIQ", "From vidIQ"] };

export function statsHTML() {
  const s = st(), goal = s.goal?.followers || 5000;
  const F = [...(s.followers || [])].filter(x => x && x.day && x.n != null).sort((a, b) => a.day < b.day ? -1 : 1), last = F[F.length - 1];
  let g7 = null;
  if (last && F.length > 1) { const d0 = dayOf(last.day); d0.setDate(d0.getDate() - 7); const base = [...F].reverse().find(x => dayOf(x.day) <= d0) || F[0]; if (base !== last) g7 = { n: last.n - base.n, from: base.day }; }
  const pct = last ? Math.min(100, Math.max(0, last.n / goal * 100)) : 0;
  const to = s.goal?.to ? dayOf(s.goal.to) : null, daysLeft = to ? Math.max(0, Math.ceil((to - new Date()) / 864e5)) : null;
  const R = (s.reels || []).filter(r => r && r.n != null).map(r => ({ ...r, v: videos().find(x => x.n === r.n) })).sort((a, b) => (b.day || "") < (a.day || "") ? -1 : 1);
  const wk = new Date(); wk.setDate(wk.getDate() - 7);
  const top = R.filter(r => r.day && dayOf(r.day) >= wk).sort((a, b) => (b.sends ?? -1) - (a.sends ?? -1) || (b.views ?? -1) - (a.views ?? -1)).slice(0, 3);
  const best = s.best_time ? L(...s.best_time) : bestHour(R);
  return `<div class="card stat-hero">
    <div class="between"><h2>${ICON("users")} ${L("المتابعين", "Followers")}</h2>${last ? `<small class="mute">${esc(short(last.day))} · ${esc(L(...(SRC[last.src] || SRC.manual)))}</small>` : ""}</div>
    <div class="bignum">${nf(last?.n)}</div>
    <div class="goalbar" role="img" aria-label="${L("الهدف", "Goal")} ${goal}"><i style="width:${pct.toFixed(1)}%"></i></div>
    <div class="between small"><span>${last ? L(`باقي <b>${nf(Math.max(0, goal - last.n))}</b> للـ ${nf(goal)}`, `<b>${nf(Math.max(0, goal - last.n))}</b> to go to ${nf(goal)}`) : L(`الهدف: ${nf(goal)} متابع`, `Goal: ${nf(goal)} followers`)}</span>${daysLeft != null ? `<span class="mute">${L(`ضل ${daysLeft} يوم بالحملة`, `${daysLeft} days left in the push`)}</span>` : ""}</div>
    ${g7 ? `<p class="small ${g7.n >= 0 ? "okline" : "err"}">${g7.n >= 0 ? "▲" : "▼"} ${nf(Math.abs(g7.n))} ${L(`من ${short(g7.from)}`, `since ${short(g7.from)}`)}</p>` : ""}
  </div>
  ${top.length ? `<div class="card"><h2>${ICON("star")} ${L("أكتر 3 انبعتوا هالأسبوع", "Top 3 sent this week")}</h2><div class="toprow">${top.map((r, i) => `<button type="button" data-act="video" data-n="${r.n}"><span class="rk">${i + 1}</span>${r.v ? thumb(r.v, .45) : ""}<small>📤 ${nf(r.sends)} · 👁 ${nf(r.views)}</small></button>`).join("")}</div><p class="hint">${L("الإرسال أهم إشارة لإنستغرام ليوصّل الريل لناس جداد.", "Sends are Instagram's strongest signal for reaching new people.")}</p></div>` : ""}
  <div class="card"><h2>${ICON("video")} ${L("أرقام كل ريل", "Per-reel numbers")} <small>${R.length || ""}</small></h2>
    ${R.length ? `<div class="reels">${R.map(r => `<button type="button" class="reel" data-act="video" data-n="${r.n}">${r.v ? thumb(r.v, .4) : ""}<span><b class="small">${L("فيديو", "Video")} ${r.n}${r.v ? ` · <span class="lyr">${esc(words(r.v)[0] || "")}</span>` : ""}</b><span class="mets">${M.filter(([k]) => r[k] != null).map(([k, e, a, en]) => `<span title="${esc(L(a, en))}">${e} ${k === "watch" ? nf(r[k]) + L(" ث", "s") : nf(r[k])}</span>`).join("")}</span><small class="mute">${r.day ? esc(short(r.day)) : ""}${r.src ? " · " + esc(L(...(SRC[r.src] || SRC.manual))) : ""}</small></span></button>`).join("")}</div>`
      : `<p class="mute small">${L("لما تنزل الريلز وتوصل أرقامها، بتبيّن هون: المشاهدات، الوصول، الإرسال، الحفظ، اللايكات، التعليقات ومدة المشاهدة.", "Once reels are out and their numbers arrive, they show here: views, reach, sends, saves, likes, comments and watch time.")}</p>`}
  </div>
  <div class="card"><h2>${ICON("cal")} ${L("أحسن وقت للنشر", "Best time to post")}</h2><p class="small">${best ? esc(best) : L("بدّو 4 ريلز عالأقل مع أرقامهن لنعرف. لهلّق منمشي على 10 بالليل من التوجيه.", "Needs at least 4 reels with numbers. Until then we follow 10 pm from Direction.")}</p></div>
  ${s.team_note ? `<div class="card"><h2>${ICON("bulb")} ${L("ملاحظة الفريق", "The team's note")}</h2><p class="small" style="white-space:pre-line">${esc(L(...s.team_note))}</p></div>` : ""}
  <div class="card"><h2>${ICON("help")} ${L("كيف بتوصل الأرقام", "How the numbers arrive")}</h2>
    <div class="how3">
      <p><b>📸 ${L("صور شاشة (ببلاش)", "Screenshots (free)")}</b><br><span class="small mute">${L("بإنستغرام: لوحة المحترفين ← الإحصائيات. صوّر المتابعين وأرقام كل ريل، وابعتهن للوكيل أو بالمحادثة، والفريق بيعبّيهن هون.", "In Instagram: Professional dashboard → Insights. Screenshot followers and each reel's numbers and send them to the agent or in the chat; the team fills them in here.")}</span></p>
      <p><b>📊 vidIQ</b><br><span class="small mute">${L("الفريق بيجيب الأرقام لحاله كل أسبوع بـ 10 كريديت. بس بعد موافقتك بالمحادثة.", "The team pulls the numbers weekly for 10 credits — only after you approve in the chat.")}</span></p>
    </div>
    ${S.demo ? "" : `<label class="small" for="stN"><b>✍️ ${L("اكتب عدد المتابعين اليوم", "Enter today's follower count")}</b></label><div class="row"><input id="stN" type="number" inputmode="numeric" min="0" max="100000000" placeholder="${L("مثلاً 1250", "e.g. 1250")}" class="grow"><button type="button" class="pri" data-act="stAdd">${ICON("check")} ${L("حفظ", "Save")}</button></div>`}
  </div>`;
}
// أحسن ساعة من الريلز نفسها (إذا في 4 عالأقل إلهن موعد ومشاهدات)
function bestHour(R) {
  const by = {};
  for (const r of R) { const at = r.v?.at; if (!at || r.views == null) continue; const h = new Date(at).getHours(); (by[h] ||= []).push(r.views); }
  const all = Object.values(by).flat(); if (all.length < 4) return "";
  const [h, xs] = Object.entries(by).sort((a, b) => avg(b[1]) - avg(a[1]))[0];
  return L(`${hourName(+h)}: معدّل ${nf(Math.round(avg(xs)))} مشاهدة (من ${xs.length} ريل)`, `${hourName(+h)}: ${nf(Math.round(avg(xs)))} views on average (${xs.length} reels)`);
}
const avg = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);

act("stAdd", () => {
  const el = $("stN"), n = Math.round(+el?.value); if (!el || !el.value || !isFinite(n) || n < 0 || n > 1e8) { el?.focus(); return; }
  const a = acct(), day = new Date().toISOString().slice(0, 10), rec = { day, n, src: "manual" };
  const upd = d => { d.followers = (d.followers || []).filter(x => x.day !== day); d.followers.push(rec); d.followers.sort((x, y) => x.day < y.day ? -1 : 1); d.updated = day; };
  send({ what: "stats", msg: `📊 ${L("عدد المتابعين اليوم", "Followers today")}: ${n} (${day})`, gh: () => gh.editStats(a.id, upd, `App: followers ${n}`), local: () => { a.stats ||= {}; upd(a.stats); emit("render"); } });
});
