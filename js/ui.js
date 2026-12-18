// قطع مشتركة بين الأقسام: حالة الفيديو، الغلاف، الكابشن، الإرسال للفريق
import { S, SET, L, esc, ICON, acct, videos, prefs, words, stOf, share, toast, $$, LS, emit } from "./core.js";
import { posterURL } from "./lock.js";
import * as gh from "./gh.js";

export const ST = { ready: ["ok", "جاهز", "Ready"], "needs-clip": ["wait", "عم تنجاب لقطته", "Getting a clip"], posted: ["done", "انتشر", "Posted"], review: ["info", "شوفه وقيّمه", "Review it"], scheduled: ["sch", "مجدول", "Scheduled"] };
export const stKey = v => { const s = stOf(v); return s === "ready" && v.review === "pending" ? "review" : s; };
export function badge(v) { const [c, a, e] = ST[stKey(v)] || ST["needs-clip"]; return `<span class="badge ${c}"><i></i>${L(a, e)}</span>`; }

// غلاف الفيديو: الصورة الحقيقية إذا موجودة، وإلا الخاطرة على خلفية دافية
export function thumb(v, fs = .72) {
  const ph = `<div class="ph${v.look === "bw" ? " bw" : ""}" style="font-size:${fs}rem">${words(v).slice(0, 2).map(esc).join("<br>")}</div>`;
  return `<div class="thumb"${v.poster ? ` data-poster="${v.n}"` : ""}>${ph}</div>`;
}
// بعد الرسم: منحط الأغلفة الحقيقية (بتنفك من القفل إذا مشفّرة)
export function hydrate(root = document) {
  $$("[data-poster]", root).forEach(el => {
    if (el._done) return; el._done = 1;
    const v = videos().find(x => x.n === +el.dataset.poster); if (!v) return;
    posterURL(v).then(u => { if (!u) return; const i = new Image(); i.alt = ""; i.decoding = "async"; i.onload = () => { el.querySelector(".ph")?.remove(); el.prepend(i); }; i.src = u; }).catch(() => {});
  });
}

export const tags = () => (acct().hashtags || []).join(" ");
export const ctas = () => acct().profile?.ctas?.length ? acct().profile.ctas : [""];
export const caption = (v, cta = ctas()[0]) => `${words(v).join(v.lyrics?.length ? "\n" : " ")}\n\n${cta}\n\n${tags()}`.replace(/\n{3,}/g, "\n\n");
// الترتيب حسب يوم النشر (day)، مش حسب الرقم. يلي ما إله يوم بيجي بالآخر.
const dayKey = v => v.day || (v.at || "").slice(0, 10) || "9999";
export const byDay = (a, b) => dayKey(a) < dayKey(b) ? -1 : dayKey(a) > dayKey(b) ? 1 : a.n - b.n;
export const queue = () => videos().filter(v => stOf(v) !== "posted").sort(byDay);
export const nextVideo = () => queue()[0];
// موعد فيديو: الموعد المجدول (at)، وإلا يومه على ساعة النشر، وإلا الموعد الجاي حسب التوجيه
export function slotOf(v, p = prefs()) {
  if (v?.at) return new Date(v.at);
  if (v?.day) { const d = new Date(v.day + "T00:00:00"); d.setHours(p.post_hour ?? 22, 0, 0, 0); return d; }
  return nextSlot(p);
}
export const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// موعد النشر الجاي حسب التوجيه
export function nextSlot(p, from = new Date()) {
  const days = p.post_days?.length ? p.post_days : [0, 2, 4, 5, 6], h = p.post_hour ?? 22;
  for (let i = 0; i < 9; i++) { const d = new Date(from); d.setDate(d.getDate() + i); d.setHours(h, 0, 0, 0); if (days.includes(d.getDay()) && d.getTime() + 2 * 3600e3 > from.getTime()) return d; }
}
export const hourName = h => SET.lang === "en" ? (h % 12 || 12) + (h < 12 ? " am" : " pm") : `${h % 12 || 12} ${h < 12 ? "الصبح" : h < 17 ? "الضهر" : h < 19 ? "العصر" : "بالليل"}`;

/* ---------- الإرسال للفريق ----------
   إذا GitHub مربوط: التعديل بينكتب مباشرة بالملف والفريق بيشتغل لحاله.
   وإلا: رسالة جاهزة بتنبعت للفريق بالمحادثة (مشاركة أو نسخ). */
export async function send({ what, gh: op, local, msg }) {
  if (S.demo) { toast(L("هاد بالنسخة التجريبية بس. افتح النسخة الحقيقية لتبعت.", "This is the demo. Unlock the real copy to send."), 2600); return false; }
  if (gh.connected() && op) {
    toast(L("عم يبعت…", "Sending…"), 8000);
    try { await op(); local?.(); emit("sent", what); toast(L("✅ وصل للفريق. التحديث بيبيّن هون بعد كم دقيقة.", "✅ Sent. The update shows here in a few minutes."), 3400); return true; }
    catch (e) { toast(gh.ghErr(e), 4200); return false; }
  }
  const ok = await share(`📝 ${L("طلب من تطبيق NA_IMI", "Request from the NA_IMI app")}\n${msg}`, L("نُسخ الطلب، الصقه للفريق بالمحادثة", "Copied — paste it to the team in the chat"));
  if (ok) { local?.(); LS("naimi-sent-hint") || (LS("naimi-sent-hint", 1), setTimeout(() => toast(L("نصيحة: اربط GitHub من الإعدادات وبتوصل طلباتك لحالها", "Tip: connect GitHub in Settings and requests go straight to the team"), 3600), 2600)); }
  return ok;
}
// تعديل فيديو: بالملف إذا مربوط، وبالذاكرة هون لحتى يبيّن فوراً
export function sendVideo(n, change, label, msg) {
  const a = acct();
  return send({
    what: "video", msg: `${label}\n${L("فيديو", "Video")} ${n}\n${JSON.stringify(change, null, 0)}`,
    gh: () => gh.editVideos(a.id, d => { const v = d.videos.find(x => x.n === n); if (!v) throw new gh.GhError(404, "video"); Object.assign(v, change); for (const k in change) if (change[k] === null) delete v[k]; }, `App: ${label} #${n}`),
    local: () => { const v = a.videos.find(x => x.n === n); if (v) { Object.assign(v, change); for (const k in change) if (change[k] === null) delete v[k]; } emit("render"); },
  });
}
export const row = ({ icon, t, s, val, act, attrs = "", chev = true, tag = "button" }) =>
  `<${tag} ${tag === "button" ? 'type="button"' : ""} ${act ? `data-act="${act}"` : ""} ${attrs}><span class="li">${ICON(icon)}</span><span><b>${t}</b>${s ? `<small>${s}</small>` : ""}</span><span class="val">${val ?? ""}${chev ? ICON("chev", "i chev") : ""}</span></${tag}>`;
export const libItem = key => S.data?.library?.items?.find(x => x.key === key);
export const favs = () => new Set(LS("naimi-favs") || []);
