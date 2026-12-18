// الترندات: شو رايج بإنستغرام بالعالم وبالعربي، ليش، وكيف منستعمله، مع المصدر لكل بند (كشّاف الترندات بيحدّثها كل أسبوع)
import { $, S, L, LOC, esc, ICON, act, emit, fmtDate, sheet, closeTop, toast, videos, afterBack } from "./core.js";
import { send } from "./ui.js";
import { tplOf } from "./templates.js";
import * as gh from "./gh.js";

const KINDS = [["", "الكل", "All"], ["season", "مواسم", "Seasons"], ["format", "أشكال", "Formats"], ["platform", "قواعد إنستغرام", "Instagram rules"], ["growth", "نمو", "Growth"], ["tool", "أدوات", "Tools"]];
const EV = { official: ["رسمي من إنستغرام", "Official"], study: ["دراسة", "Study"], report: ["تقرير", "Report"], team: ["تجربة الفريق", "Team's take"] };
let kind = "";
const today = () => new Date().toISOString().slice(0, 10);
const dayName = d => new Date(d + "T12:00:00").toLocaleDateString(LOC(), { day: "numeric", month: "long" });
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

export function render(el) {
  const T = S.data?.trends || {}, items = (T.items || []).filter(t => !t.until || t.until >= today());
  const cal = (T.calendar || []).filter(c => c.day >= today()).slice(0, 6);
  el.innerHTML = `<div class="big-title"><span class="cal">${L("الترندات", "Trends")}</span><h1>${L("شو رايج هلّق", "What's hot now")}</h1></div>
  <div class="card scout"><span class="bot">${ICON("flame")}</span><div><b>${L("كشّاف الترندات", "Trend scout")}</b><p class="mute small">${items.length ? L(`${items.length} ترند شغّال${T.updated ? ` · آخر تحديث ${esc(fmtDate(T.updated, { dateStyle: "medium" }))}` : ""}`, `${items.length} live trends${T.updated ? ` · updated ${esc(fmtDate(T.updated, { dateStyle: "medium" }))}` : ""}`) : L("لسا ما في ترندات.", "No trends yet.")}</p></div>
    <p class="small mute" style="grid-column:1/-1">${L("كل بند معه مصدره ونوع الدليل: رسمي من إنستغرام، دراسة، تقرير، أو تجربة الفريق. ما في أرقام مخترعة.", "Every item has its source and evidence type: official, study, report or the team's own take. No made-up numbers.")}</p>
    <button type="button" class="pri" style="grid-column:1/-1" data-act="trAsk">${ICON("refresh")} ${L("اطلب تحديث الترندات", "Ask for a trends update")}</button></div>
  ${cal.length ? `<div class="card"><h2>${ICON("cal")} ${L("الروزنامة", "Calendar")}</h2><div class="tcal">${cal.map(c => { const d = Math.round((new Date(c.day + "T12:00:00") - new Date()) / 864e5); return `<div><span class="d"><b>${new Date(c.day + "T12:00:00").getDate()}</b>${esc(new Date(c.day + "T12:00:00").toLocaleDateString(LOC(), { month: "short" }))}</span><span><b class="small">${esc(L(...c.t))}</b><small class="mute">${d <= 0 ? L("اليوم", "Today") : d === 1 ? L("بكرا", "Tomorrow") : L(`بعد ${d} يوم`, `In ${d} days`)}${c.videos?.length ? " · " + c.videos.map(n => `<a href="#" data-act="trVid" data-n="${n}">${L("فيديو", "Video")} ${n}</a>`).join("، ") : ""}</small></span></div>`; }).join("")}</div></div>` : ""}
  <div class="scrollx">${KINDS.filter(([k]) => !k || items.some(t => t.kind === k)).map(([k, a, e]) => `<button type="button" class="chip" data-act="trKind" data-k="${k}" aria-pressed="${kind === k}">${L(a, e)}${k ? ` <small class="mute">${items.filter(t => t.kind === k).length}</small>` : ""}</button>`).join("")}</div>
  <div id="trList" class="vstack"></div>
  ${T.sounds ? `<div class="card"><h2>${ICON("music")} ${esc(L(...T.sounds.t))}</h2><p class="small">${esc(L(...T.sounds.how))}</p></div>` : ""}`;
  list();
}
function list() {
  const h = $("trList"); if (!h) return;
  const items = (S.data?.trends?.items || []).filter(t => (!t.until || t.until >= today()) && (!kind || t.kind === kind)).sort((a, b) => b.heat - a.heat);
  h.innerHTML = items.map(t => {
    const tp = t.template ? tplOf(t.template) : null, vs = (t.videos || []).filter(n => videos().some(v => v.n === n));
    return `<article class="card trend"><div class="between"><span class="heat" aria-label="${L("قوة الترند", "Heat")} ${t.heat}/3">${"🔥".repeat(t.heat)}<span class="dim">${"🔥".repeat(3 - t.heat)}</span></span><span class="badge ${t.ev === "official" ? "ok" : t.ev === "team" ? "done" : "info"}"><i></i>${esc(L(...(EV[t.ev] || EV.report)))}</span></div>
      <h3>${esc(L(...t.t))}</h3><p class="small">${esc(L(...t.why))}</p>
      <div class="how"><b class="tiny">${L("كيف منستعمله", "How we use it")}</b><p class="small">${esc(L(...t.how))}</p></div>
      ${tp || vs.length ? `<div class="row">${tp && t.template !== "warm" ? `<button type="button" class="pri" data-act="trTpl" data-k="${t.template}">${ICON("film")} ${L(`جرّب قالب «${tp.t[0]}»`, `Try the “${tp.t[1]}” template`)}</button>` : ""}${vs.map(n => `<button type="button" data-act="trVid" data-n="${n}">${ICON("video")} ${L("فيديو", "Video")} ${n}</button>`).join("")}</div>` : ""}
      <p class="tiny mute">${t.until ? L(`لحد ${dayName(t.until)}`, `Until ${dayName(t.until)}`) + " · " : ""}${(t.src || []).length ? (t.src || []).map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(host(u))}</a>`).join(" · ") : L("بلا مصدر خارجي (تجربة الفريق)", "No outside source (team's take)")}</p></article>`;
  }).join("") || `<div class="card empty">${ICON("flame")}<p>${L("ما في شي بهالقسم هلّق.", "Nothing in this group right now.")}</p></div>`;
}
act("trKind", b => { kind = b.dataset.k; b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); list(); });
act("trTpl", b => { const k = b.dataset.k; afterBack(() => { location.hash = "#edit"; setTimeout(() => emit("edit-tpl", k), 60); }); });
act("trVid", (b, e) => { e?.preventDefault?.(); const n = +b.dataset.n; if (!videos().some(v => v.n === n)) return toast(L("هالفيديو مش بهالنسخة", "That video isn't in this copy")); emit("open-video", n); });
act("trAsk", () => sheet(`<h2>${L("تحديث الترندات", "Update the trends")}</h2><p class="mute small">${L("كشّاف الترندات بيدوّر على شو رايج هالأسبوع بإنستغرام (بالعالم وبالعربي)، وبيحدّث هالقسم مع مصدر لكل بند.", "The trend scout checks what's trending on Instagram this week (global and Arabic) and updates this section with a source for each item.")}</p>
  <label>${L("شي بدك يدوّر عليه؟ (اختياري)", "Anything specific? (optional)")}<textarea id="trQ" maxlength="300" placeholder="${L("مثلاً: ترندات عيد الحب، أو أصوات رايجة للخواطر", "e.g. Valentine's trends, or trending sounds for love lines")}"></textarea></label>
  <button type="button" class="pri" data-act="trAskGo">${ICON("send")} ${L("ابعت للكشّاف", "Send to the scout")}</button>`));
act("trAskGo", async () => {
  const q = $("trQ").value.trim(), title = L("[trend-scout] حدّث الترندات", "[trend-scout] Update trends") + (q ? ": " + q.slice(0, 50) : "");
  const body = `${q || L("حدّث رادار الترندات لهالأسبوع.", "Update the trend radar for this week.")}\n\n— ${L("من تطبيق NA_IMI", "from the NA_IMI app")}`;
  if (await send({ what: "ask", msg: `${title}\n${body}`, gh: () => gh.issue(title, body, ["request"]) })) closeTop();
});
