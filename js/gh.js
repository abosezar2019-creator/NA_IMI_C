// الربط مع GitHub: التطبيق بيكتب طلباتك مباشرة بملفات المشروع (videos.json، prefs.json، wishes.json)
// أو بيفتح طلب (Issue)، والفريق (GitHub Actions) بيشتغل لحاله. المفتاح بينحفظ على هالجهاز بس، مشفّر.
import { S, L, LS, emit, toast } from "./core.js";
import { aesKey, b64d, b64e } from "./lock.js";

const API = "https://api.github.com/";
const enc = new TextEncoder(), dec = new TextDecoder();
export const repo = () => S.data?.repo || "abosezar2019-creator/NA_IMI_C";
export const branch = () => S.data?.branch || "claude/dreamy-volta-5ig6wt";
export const PATHS = {
  videos: id => `content/accounts/${id}/videos.json`,
  prefs: id => `content/accounts/${id}/prefs.json`,
  wishes: () => "content/library/wishes.json",
  stats: id => `content/accounts/${id}/stats.json`,
  ideas: id => `content/accounts/${id}/ideas.json`,
};

/* ---------- المفتاح: مشفّر بمفتاح خاص بالجهاز (ما بينصدّر) ---------- */
const idb = (mode, fn) => new Promise((ok, no) => {
  const q = indexedDB.open("naimi", 1); q.onupgradeneeded = () => q.result.createObjectStore("k"); q.onerror = () => no(q.error);
  q.onsuccess = () => { const t = q.result.transaction("k", mode), r = fn(t.objectStore("k")); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); };
});
async function devKey() {
  let k = await idb("readonly", s => s.get("gh")).catch(() => null);
  if (!k) { k = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]); await idb("readwrite", s => s.put(k, "gh")); }
  return k;
}
let TOKEN = null;
export const connected = () => !!LS("naimi-gh");
export const ghInfo = () => LS("naimi-gh") || null;   // {login, at, exp, box}
export async function saveToken(tok, info) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await devKey(), enc.encode(tok));
  LS("naimi-gh", { ...info, box: { iv: b64e(iv), ct: b64e(ct) } }); TOKEN = tok; emit("gh");
}
async function token() {
  if (TOKEN) return TOKEN;
  const r = LS("naimi-gh"); if (!r?.box) return null;
  try { TOKEN = dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64d(r.box.iv) }, await devKey(), b64d(r.box.ct))); } catch { TOKEN = null; }
  return TOKEN;
}
export async function disconnect() { LS("naimi-gh", null); TOKEN = null; await idb("readwrite", s => s.delete("gh")).catch(() => {}); emit("gh"); }

/* ---------- طلبات API ---------- */
export class GhError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
export async function api(path, opt = {}, tok) {
  const t = tok || await token(); if (!t) throw new GhError(0, "no-token");
  const r = await fetch(API + path, { ...opt, headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", Authorization: "Bearer " + t, ...(opt.body ? { "Content-Type": "application/json" } : {}), ...(opt.headers || {}) } });
  if (r.status === 204) return null;
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new GhError(r.status, j.message || r.statusText);
  return j;
}
export function ghErr(e) {
  if (!navigator.onLine) return L("ما في نت.", "You're offline.");
  if (e.status === 0) return L("مش مربوط بـ GitHub.", "Not connected to GitHub.");
  if (e.status === 401) return L("المفتاح غلط أو انتهى. اربط من جديد من الإعدادات.", "The token is wrong or expired. Connect again in Settings.");
  if (e.status === 403) return L("المفتاح ما إله صلاحية لهالشي. لازم Contents وIssues: Read and write.", "The token lacks permission. It needs Contents and Issues: Read and write.");
  if (e.status === 404) return L("ما لقيت المستودع. تأكد إنك اخترت NA_IMI_C وقت عملت المفتاح.", "Repository not found. Make sure you picked NA_IMI_C for the token.");
  if (e.status === 409 || e.status === 422) return L("الملف تغيّر بنفس اللحظة. جرّب كمان مرة.", "The file changed at the same moment. Try again.");
  return L("ما زبط: ", "Didn't work: ") + (e.message || "");
}

// بيتأكد من المفتاح قبل ما ينحفظ: بيقرا المستودع وملف التوجيه
export async function verify(tok) {
  const me = await api("user", {}, tok).catch(e => { if (e.status === 403) return {}; throw e; });
  const rp = await api(`repos/${repo()}`, {}, tok);
  await api(`repos/${repo()}/contents/${PATHS.prefs(S.data?.accounts?.[0]?.id || "na_imi_1")}?ref=${encodeURIComponent(branch())}`, {}, tok);
  return { login: me.login || "", private: !!rp.private, at: Date.now() };
}

/* ---------- قراءة وكتابة الملفات ---------- */
const b64u = s => b64e(enc.encode(s));
const u64 = s => dec.decode(b64d(s.replace(/\n/g, "")));
export async function getFile(path) {
  const j = await api(`repos/${repo()}/contents/${path}?ref=${encodeURIComponent(branch())}`);
  return { sha: j.sha, text: u64(j.content || "") };
}
export async function putFile(path, text, sha, message) {
  return api(`repos/${repo()}/contents/${path}`, { method: "PUT", body: JSON.stringify({ message, content: b64u(text), sha, branch: branch() }) });
}
// بيقرا ملف JSON، بيعدّله، وبيكتبه بنفس شكله. إذا تغيّر بنفس اللحظة بيعيد مرة.
export async function editJSON(path, fn, message, dump = d => JSON.stringify(d, null, 2) + "\n") {
  for (let i = 0; i < 2; i++) {
    const f = await getFile(path), d = JSON.parse(f.text), r = fn(d);
    if (r === false) return d;
    try { await putFile(path, dump(d), f.sha, message + " (from the app)"); emit("gh-write", path); return d; }
    catch (e) { if (i || (e.status !== 409 && e.status !== 422)) throw e; }
  }
}
// نفس شكل json.dumps بالبايثون (فواصل ", " و": ")، لحتى التعديل من التطبيق يطلع سطر واحد بالفرق
export function pyjson(x) {
  if (x === null || x === undefined) return "null";
  if (Array.isArray(x)) return "[" + x.map(pyjson).join(", ") + "]";
  if (typeof x === "object") return "{" + Object.entries(x).filter(([, v]) => v !== undefined).map(([k, v]) => JSON.stringify(k) + ": " + pyjson(v)).join(", ") + "}";
  return JSON.stringify(x);
}
// نفس dump() بـ auto-clips.py: كل فيديو بسطر، والبروفايل مفتوح
export function dumpVideos(d) {
  const head = Object.entries(d).filter(([k]) => k !== "videos").map(([k, v]) => `  ${JSON.stringify(k)}: ${k === "profile" ? "{\n" + Object.entries(v).map(([a, b]) => `    ${JSON.stringify(a)}: ${pyjson(b)}`).join(",\n") + "\n  }" : pyjson(v)}`).join(",\n");
  return "{\n" + head + ",\n  \"videos\": [\n" + d.videos.map(v => "    " + pyjson(v)).join(",\n") + "\n  ]\n}\n";
}
export const editVideos = (id, fn, msg) => editJSON(PATHS.videos(id), fn, msg, dumpVideos);
export const editPrefs = (id, fn, msg) => editJSON(PATHS.prefs(id), fn, msg);
export const editWishes = (fn, msg) => editJSON(PATHS.wishes(), fn, msg);
export const editStats = (id, fn, msg) => editJSON(PATHS.stats(id), fn, msg);
// نفس شكل ideas.json: الأصوات والأفكار كل وحدة بسطر
export function dumpIdeas(d) {
  const ent = ([k, v]) => k === "sounds" ? `  "sounds": {\n${Object.entries(v).map(([a, b]) => `    ${JSON.stringify(a)}: ${pyjson(b)}`).join(",\n")}\n  }`
    : k === "ideas" ? `  "ideas": [\n${v.map(x => "    " + pyjson(x)).join(",\n")}\n  ]` : `  ${JSON.stringify(k)}: ${pyjson(v)}`;
  return "{\n" + Object.entries(d).map(ent).join(",\n") + "\n}\n";
}
export const editIdeas = (id, fn, msg) => editJSON(PATHS.ideas(id), fn, msg, dumpIdeas);

/* ---------- الطلبات (Issues) ---------- */
export const issue = (title, body, labels) => api(`repos/${repo()}/issues`, { method: "POST", body: JSON.stringify({ title, body, labels }) })
  .catch(e => e.status === 422 ? api(`repos/${repo()}/issues`, { method: "POST", body: JSON.stringify({ title, body }) }) : Promise.reject(e));
export const issues = (labels, state = "all") => api(`repos/${repo()}/issues?state=${state}&per_page=30&labels=${encodeURIComponent(labels)}`);
export const comments = n => api(`repos/${repo()}/issues/${n}/comments?per_page=50`);
// رابط فتح طلب جاهز بالمتصفح (إذا مش مربوط)
export const newIssueURL = (title, body, labels) => `https://github.com/${repo()}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}&labels=${encodeURIComponent(labels)}`;

/* ---------- شو عم يشتغل الفريق هلّق ---------- */
const WF = { "Make NA_IMI clips": ["عم يجهّز الفيديوهات", "Making videos"], "Library scout": ["عم يجيب لقطات", "Fetching clips"], "Deploy NA_IMI app": ["عم ينزّل التحديث", "Publishing update"] };
export async function activity() {
  const j = await api(`repos/${repo()}/actions/runs?branch=${encodeURIComponent(branch())}&per_page=8`);
  const live = (j.workflow_runs || []).filter(r => r.status !== "completed");
  return { live: live.map(r => ({ name: r.name, label: WF[r.name] ? L(...WF[r.name]) : r.name, at: r.created_at })), last: j.workflow_runs?.[0] };
}
export const tokenURL = () => {
  const q = new URLSearchParams({ name: "NA_IMI app", description: L("تطبيق NA_IMI: كتابة الطلبات والتوجيه على المشروع", "NA_IMI app: write requests and preferences"), expires_in: "366", contents: "write", issues: "write", actions: "read" });
  return "https://github.com/settings/personal-access-tokens/new?" + q;
};
export function needConnect() { toast(L("اربط GitHub من الإعدادات، أو ابعت الطلب للفريق بالمحادثة", "Connect GitHub in Settings, or send it to the team in the chat"), 3200); }
