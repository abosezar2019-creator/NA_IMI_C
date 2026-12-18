// عقل الوكيل: أي مفتاح بيشتغل (Gemini، Groq، OpenRouter، Claude، ChatGPT، Mistral…). التطبيق بيعرف المزوّد من شكل المفتاح،
// والطلب بيروح من الموبايل لشركة الذكاء الاصطناعي مباشرة. المفاتيح على هالجهاز بس، مشفّرة بمفتاح خاص بالجهاز.
// إذا خلص المجاني أو وقع موديل، منجرّب الموديل يلي بعده، وبعدين المفتاح يلي بعده.
import { L, LS, emit } from "./core.js";
import { b64d, b64e } from "./lock.js";

const enc = new TextEncoder();

/* ---------- المزوّدين ----------
   kind: openai (متوافق مع OpenAI)، anthropic، gemini. free: فيه مجاني. see: بيشوف صور (2 = وفيديو كمان).
   tiers: الموديلات حسب «سريع / متوازن / قوي»، منجرّبها بالترتيب. إذا ما لقينا ولا واحد، منسأل المزوّد عن موديلاته. */
export const PROV = {
  gemini: { n: "Google Gemini", kind: "gemini", base: "https://generativelanguage.googleapis.com/v1beta", free: 1, see: 2, url: "https://aistudio.google.com/apikey", pre: "AIza",
    tiers: { fast: ["gemini-flash-lite-latest", "gemini-flash-latest"], balanced: ["gemini-flash-latest", "gemini-flash-lite-latest"], strong: ["gemini-pro-latest", "gemini-flash-latest"] } },
  groq: { n: "Groq", kind: "openai", base: "https://api.groq.com/openai/v1", free: 1, url: "https://console.groq.com/keys", pre: "gsk_",
    tiers: { fast: ["openai/gpt-oss-20b", "openai/gpt-oss-120b"], balanced: ["openai/gpt-oss-120b", "openai/gpt-oss-20b"], strong: ["openai/gpt-oss-120b"] } },
  openrouter: { n: "OpenRouter", kind: "openai", base: "https://openrouter.ai/api/v1", free: 1, see: 1, url: "https://openrouter.ai/settings/keys", pre: "sk-or-",
    tiers: { fast: ["openrouter/free"], balanced: ["openrouter/free"], strong: ["openrouter/free"] } },
  cerebras: { n: "Cerebras", kind: "openai", base: "https://api.cerebras.ai/v1", free: 1, url: "https://cloud.cerebras.ai", pre: "csk-",
    tiers: { fast: ["gpt-oss-120b"], balanced: ["gpt-oss-120b"], strong: ["gpt-oss-120b"] } },
  mistral: { n: "Mistral", kind: "openai", base: "https://api.mistral.ai/v1", free: 1, see: 1, url: "https://console.mistral.ai/api-keys",
    tiers: { fast: ["mistral-small-latest"], balanced: ["mistral-medium-latest", "mistral-small-latest"], strong: ["mistral-large-latest", "mistral-medium-latest"] } },
  huggingface: { n: "Hugging Face", kind: "openai", base: "https://router.huggingface.co/v1", free: 1, url: "https://huggingface.co/settings/tokens", pre: "hf_",
    tiers: { fast: [], balanced: [], strong: [] } },
  // Claude: الموديلات منسألها لـ Anthropic (أحدث Haiku للسريع، Sonnet للمتوازن، Opus للقوي)، فبتضل محدّثة لحالها
  anthropic: { n: "Claude (Anthropic)", kind: "anthropic", base: "https://api.anthropic.com/v1", see: 1, url: "https://platform.claude.com/settings/keys", pre: "sk-ant-",
    tiers: { fast: [], balanced: [], strong: [] } },
  openai: { n: "ChatGPT (OpenAI)", kind: "openai", base: "https://api.openai.com/v1", see: 1, url: "https://platform.openai.com/api-keys", pre: "sk-",
    tiers: { fast: ["gpt-5-mini"], balanced: ["gpt-5-mini", "gpt-5"], strong: ["gpt-5", "gpt-5-mini"] } },
  deepseek: { n: "DeepSeek", kind: "openai", base: "https://api.deepseek.com", url: "https://platform.deepseek.com/api_keys",
    tiers: { fast: ["deepseek-chat"], balanced: ["deepseek-chat"], strong: ["deepseek-chat"] } },
  xai: { n: "xAI (Grok)", kind: "openai", base: "https://api.x.ai/v1", see: 1, url: "https://console.x.ai", pre: "xai-",
    tiers: { fast: [], balanced: [], strong: [] } },
  custom: { n: "", kind: "openai", base: "", tiers: { fast: [], balanced: [], strong: [] } },
};
export const provName = p => p === "custom" ? L("مزوّد تاني", "Other provider") : PROV[p]?.n || p;

// المزوّد من شكل المفتاح
export function detect(k) {
  k = (k || "").trim();
  if (/^sk-ant-/.test(k)) return "anthropic";
  if (/^AIza[\w-]{30,}$/.test(k)) return "gemini";
  if (/^sk-or-/.test(k)) return "openrouter";
  if (/^gsk_/.test(k)) return "groq";
  if (/^xai-/.test(k)) return "xai";
  if (/^csk-/.test(k)) return "cerebras";
  if (/^hf_/.test(k)) return "huggingface";
  if (/^sk-[a-f0-9]{32}$/.test(k)) return "deepseek";
  if (/^sk-/.test(k)) return "openai";
  if (/^[A-Za-z0-9]{32}$/.test(k)) return "mistral";
  return "";
}

/* ---------- الإعدادات والمفاتيح (مشفّرة بمفتاح خاص بالجهاز ما بينصدّر) ---------- */
export const TIERS = ["fast", "balanced", "strong"];
export const cfg = () => ({ name: "", tier: "strong", keys: [], ...(LS("naimi-ai") || {}) });
const save = c => { LS("naimi-ai", c); emit("ai"); };
export const hasKey = () => cfg().keys.length > 0;
export const agentName = () => cfg().name || L("الوكيل", "Agent");
export const setName = n => { const c = cfg(); c.name = String(n || "").trim().slice(0, 20); c.named = 1; save(c); };
export const named = () => !!cfg().named;
export const setTier = t => { const c = cfg(); if (TIERS.includes(t)) { c.tier = t; save(c); } };

const idb = (mode, fn) => new Promise((ok, no) => {
  const q = indexedDB.open("naimi", 1); q.onupgradeneeded = () => q.result.createObjectStore("k"); q.onerror = () => no(q.error);
  q.onsuccess = () => { const t = q.result.transaction("k", mode), r = fn(t.objectStore("k")); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); };
});
async function devKey() {
  let k = await idb("readonly", s => s.get("ai")).catch(() => null);
  if (!k) { k = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]); await idb("readwrite", s => s.put(k, "ai")); }
  return k;
}
const RAW = {};
const mask = k => k.length > 12 ? k.slice(0, 5) + "…" + k.slice(-4) : "…";
export async function addKey(raw, { p, base, model, st } = {}) {
  raw = raw.trim(); const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await devKey(), enc.encode(raw));
  const c = cfg(), id = "k" + Date.now().toString(36);
  c.keys.push({ id, p, ...(base ? { base } : {}), ...(model ? { model } : {}), tail: mask(raw), at: Date.now(), ...(st ? { st } : {}), box: { iv: b64e(iv), ct: b64e(ct) } });
  RAW[id] = raw; save(c); return id;
}
async function rawKey(k) {
  if (RAW[k.id]) return RAW[k.id];
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64d(k.box.iv) }, await devKey(), b64d(k.box.ct));
  return (RAW[k.id] = new TextDecoder().decode(pt));
}
export function removeKey(id) { const c = cfg(); c.keys = c.keys.filter(k => k.id !== id); delete RAW[id]; save(c); }
export function setMain(id) { const c = cfg(), i = c.keys.findIndex(k => k.id === id); if (i > 0) { c.keys.unshift(...c.keys.splice(i, 1)); save(c); } }
function mark(id, st) { const c = cfg(), k = c.keys.find(x => x.id === id); if (k && k.st !== st) { k.st = st; k.chk = Date.now(); save(c); } }

// موديل ما زبط (خلص المجاني أو مش موجود): منرتاح منه شوي ومنكمّل بغيره
const coolMap = () => { const m = LS("naimi-ai-cool") || {}, now = Date.now(); for (const k in m) if (m[k] < now) delete m[k]; return m; };
const cooled = (id, m) => (coolMap()[id + "|" + m] || 0) > Date.now();
const cool = (id, m, ms) => { const c = coolMap(); c[id + "|" + m] = Date.now() + ms; LS("naimi-ai-cool", c); };
const good = (id, tier) => (LS("naimi-ai-m") || {})[id + "|" + tier];
const remember = (id, tier, m) => { const g = LS("naimi-ai-m") || {}; g[id + "|" + tier] = m; LS("naimi-ai-m", g); };
// «جرّب من جديد»: منرجّع كل موديلات المفتاح للتجربة، ومنعيد نختار الأحسن
export function reset(id) {
  const c = coolMap(), g = LS("naimi-ai-m") || {};
  for (const k in c) if (k.startsWith(id + "|")) delete c[k];
  for (const k in g) if (k.startsWith(id + "|")) delete g[k];
  LS("naimi-ai-cool", c); LS("naimi-ai-m", g);
}
// في مفتاح بيشوف صور (1) أو فيديو (2)؟
export const canSee = (need = 1) => cfg().keys.some(k => (PROV[k.p]?.see || (k.p === "custom" ? 1 : 0)) >= need);

/* ---------- الأخطاء ---------- */
export class AIError extends Error { constructor(kind, msg, status) { super(msg || kind); this.kind = kind; this.status = status || 0; } }
function classify(s, m) {
  m = String(m || "");
  if (/location|region|country|territor|not available in your/i.test(m) && (s === 400 || s === 403 || s === 451)) return "region";
  if (s === 401 || /api[_ -]?key.{0,20}(invalid|not valid|incorrect|expired)|invalid.{0,12}api[_ -]?key|API_KEY_INVALID|unauthori[sz]ed|authentication|invalid x-api-key/i.test(m)) return "key";
  if (s === 402 || s === 429 || /quota|rate.?limit|credit|billing|insufficient|exhausted|too many requests/i.test(m)) return "quota";
  if (s === 404 || /model.{0,40}(not found|does not exist|not supported|unknown|invalid|decommission|deprecat|no longer|not available)|no such model|unknown model|no endpoints found/i.test(m)) return "model";
  if (s === 403) return "key";
  if (s === 400 && /image|vision|multimodal|modalit|content.?type|inline_data|video|mime/i.test(m)) return "vision";
  if (s >= 500 || s === 408 || /overload/i.test(m)) return "busy";
  return "other";
}
async function toErr(r) {
  let t = ""; try { t = await r.text(); } catch {}
  let m = t;
  try { const j = JSON.parse(t), e = Array.isArray(j) ? j[0]?.error : j.error; m = (typeof e === "string" ? e : e?.message) || j.message || j.detail || t; } catch {}
  return new AIError(classify(r.status, m), String(m).slice(0, 400), r.status);
}
async function go(url, opt) {
  let r;
  try { r = await fetch(url, opt); } catch (e) { if (e.name === "AbortError") throw e; throw new AIError(navigator.onLine === false ? "offline" : "net", e.message); }
  if (!r.ok) throw await toErr(r);
  return r;
}
// رسالة مفهومة لصاحب الحساب
export function aiErr(e, p) {
  const n = provName(p || "");
  return ({
    nokey: L("ما في مفتاح. ضيف مفتاح من إعدادات الوكيل.", "No key yet. Add one in the agent settings."),
    key: L(`مفتاح ${n} مش صحيح أو انلغى. شيك عليه بالإعدادات.`, `The ${n} key is wrong or revoked. Check it in Settings.`),
    quota: L("خلص المجاني لهلّق (أو الرصيد). جرّب بعد شوي، أو ضيف مفتاح تاني والتطبيق بيكمّل فيه لحاله.", "The free limit (or credit) ran out for now. Try later, or add another key and the app switches by itself."),
    region: L(`${n} مش متاح ببلدك. جرّب مفتاح من مزوّد تاني (متل OpenRouter أو Groq).`, `${n} isn't available in your country. Try another provider (like OpenRouter or Groq).`),
    net: L(`ما قدرنا نوصل لـ ${n}. يمكن ما في نت، أو هالمزوّد ما بيسمح بالاتصال من المتصفح. جرّب Gemini أو OpenRouter أو Groq.`, `Couldn't reach ${n}. You may be offline, or it blocks browser calls. Try Gemini, OpenRouter or Groq.`),
    offline: L("ما في نت هلّق.", "You're offline."),
    model: L("ما لقينا موديل شغّال بهالمفتاح. جرّب «متوازن» أو «سريع» من الإعدادات، أو اكتب اسم الموديل بنفسك.", "No working model on this key. Try Balanced or Fast in Settings, or type a model name."),
    vision: L("هالموديل ما بيشوف صور أو فيديو. جرّب مفتاح Gemini أو Claude.", "This model can't see images or video. Try a Gemini or Claude key."),
    block: L("الموديل رفض يجاوب على هالطلب. جرّب تكتبه بطريقة تانية.", "The model declined this request. Try wording it differently."),
    busy: L("المزوّد مضغوط هلّق. جرّب كمان شوي.", "The provider is busy. Try again shortly."),
  })[e?.kind] || L("ما زبط: ", "Didn't work: ") + String(e?.message || "").slice(0, 160);
}

/* ---------- القراءة المتدفّقة (SSE) ---------- */
async function* sse(res) {
  const rd = res.body.getReader(), dec = new TextDecoder(); let buf = "";
  for (;;) {
    const { value, done } = await rd.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    let i; while ((i = buf.indexOf("\n")) >= 0) { const ln = buf.slice(0, i).replace(/\r$/, ""); buf = buf.slice(i + 1); if (ln.startsWith("data:")) yield ln.slice(5).trim(); }
  }
  if (buf.startsWith("data:")) yield buf.slice(5).trim();
}
const J = d => { try { return JSON.parse(d); } catch { return null; } };
// المحادثة لازم تبلّش بصاحب الحساب وتتناوب (رسالتين ورا بعض من نفس الطرف منجمّعهن)
function alt(msgs) {
  const out = [];
  for (const m of msgs) {
    if (!out.length && m.r !== "u") continue;
    const last = out[out.length - 1];
    if (last && last.r === m.r) { last.t = [last.t, m.t].filter(Boolean).join("\n\n"); last.imgs = [...(last.imgs || []), ...(m.imgs || [])]; last.vid ||= m.vid; }
    else out.push({ ...m, imgs: [...(m.imgs || [])] });
  }
  return out;
}

/* ---------- كل نوع مزوّد ---------- */
const RUN = {
  async openai(P, k, key, model, sys, msgs, onText, signal) {
    const base = (k.base || P.base).replace(/\/+$/, "");
    const messages = [{ role: "system", content: sys }, ...alt(msgs).map(m => ({ role: m.r === "u" ? "user" : "assistant",
      content: m.r === "u" && m.imgs?.length ? [{ type: "text", text: m.t || "." }, ...m.imgs.map(i => ({ type: "image_url", image_url: { url: `data:${i.mime};base64,${i.data}` } }))] : m.t || "." }))];
    const headers = { Authorization: "Bearer " + key, "Content-Type": "application/json", ...(k.p === "openrouter" ? { "HTTP-Referer": location.origin + location.pathname, "X-Title": "NA_IMI" } : {}) };
    const post = stream => go(base + "/chat/completions", { method: "POST", headers, body: JSON.stringify({ model, messages, ...(stream ? { stream: true } : {}) }), signal });
    let res;
    try { res = await post(true); }
    catch (e) {
      // بعض الموديلات ما بتقبل التدفّق (متل حسابات OpenAI غير الموثّقة): منطلب الجواب كامل
      if (e instanceof AIError && /stream/i.test(e.message) && e.kind !== "key" && e.kind !== "quota") {
        const j = await (await post(false)).json(), t = j.choices?.[0]?.message?.content || ""; if (t) onText(t); return t;
      }
      throw e;
    }
    let text = "";
    for await (const d of sse(res)) {
      if (d === "[DONE]") break; const j = J(d); if (!j) continue;
      if (j.error) throw new AIError(classify(+j.error.code || 500, j.error.message), j.error.message, +j.error.code || 0);
      const t = j.choices?.[0]?.delta?.content; if (t) { text += t; onText(t); }
    }
    return text;
  },
  async anthropic(P, k, key, model, sys, msgs, onText, signal, noFb) {
    // Opus وSonnet: إذا الموديل رفض، Anthropic بيعيد الطلب بموديل احتياطي لحاله (fallbacks)
    const fb = !noFb && /opus|sonnet/.test(model);
    const body = { model, max_tokens: 16000, stream: true, system: sys, ...(fb ? { fallbacks: "default" } : {}),
      messages: alt(msgs).map(m => ({ role: m.r === "u" ? "user" : "assistant",
        content: m.r === "u" && m.imgs?.length ? [...m.imgs.map(i => ({ type: "image", source: { type: "base64", media_type: i.mime, data: i.data } })), { type: "text", text: m.t || "." }] : m.t || "." })) };
    const headers = { "x-api-key": key, "anthropic-version": "2026-10-21", "content-type": "application/json", "anthropic-dangerous-direct-browser-access": "true", ...(fb ? { "anthropic-beta": "server-side-fallback-2026-07-01" } : {}) };
    let res;
    try { res = await go(P.base + "/messages", { method: "POST", headers, body: JSON.stringify(body), signal }); }
    catch (e) { if (fb && e instanceof AIError && e.status === 400 && /fallback|beta/i.test(e.message)) return RUN.anthropic(P, k, key, model, sys, msgs, onText, signal, true); throw e; }
    let text = "", stop = "";
    for await (const d of sse(res)) {
      const j = J(d); if (!j) continue;
      if (j.type === "error") throw new AIError(j.error?.type === "overloaded_error" ? "busy" : classify(500, j.error?.message), j.error?.message);
      if (j.type === "content_block_delta" && j.delta?.type === "text_delta") { text += j.delta.text; onText(j.delta.text); }
      if (j.type === "message_delta" && j.delta?.stop_reason) stop = j.delta.stop_reason;
    }
    if (stop === "refusal" && !text) throw new AIError("block", "refusal");
    return text;
  },
  async gemini(P, k, key, model, sys, msgs, onText, signal) {
    const contents = alt(msgs).map(m => ({ role: m.r === "u" ? "user" : "model",
      parts: [...(m.r === "u" && m.vid ? [{ inline_data: { mime_type: m.vid.mime, data: m.vid.data } }] : (m.r === "u" ? m.imgs || [] : []).map(i => ({ inline_data: { mime_type: i.mime, data: i.data } }))), { text: m.t || "." }] }));
    const res = await go(`${P.base}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, { method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ system_instruction: { parts: [{ text: sys }] }, contents }), signal });
    let text = "", fin = "";
    for await (const d of sse(res)) {
      const j = J(d); if (!j) continue;
      if (j.error) throw new AIError(classify(j.error.code || 500, j.error.message), j.error.message, j.error.code);
      if (j.promptFeedback?.blockReason) throw new AIError("block", j.promptFeedback.blockReason);
      const c = j.candidates?.[0]; fin = c?.finishReason || fin;
      for (const part of c?.content?.parts || []) if (part.text && !part.thought) { text += part.text; onText(part.text); }
    }
    if (!text && /SAFETY|PROHIBITED|BLOCK/.test(fin)) throw new AIError("block", fin);
    return text;
  },
};

/* ---------- الموديلات المتاحة بالمفتاح ---------- */
const antH = key => ({ "x-api-key": key, "anthropic-version": "2026-10-21", "anthropic-dangerous-direct-browser-access": "true" });
export async function listModels(k, key) {
  const P = PROV[k.p] || PROV.custom, base = (k.base || P.base).replace(/\/+$/, "");
  if (P.kind === "gemini") { const j = await (await go(`${base}/models?pageSize=200`, { headers: { "x-goog-api-key": key } })).json(); return (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes("generateContent")).map(m => m.name.replace(/^models\//, "")); }
  if (P.kind === "anthropic") { const j = await (await go(`${base}/models?limit=100`, { headers: antH(key) })).json(); return (j.data || []).map(m => m.id); }
  const j = await (await go(`${base}/models`, { headers: { Authorization: "Bearer " + key } })).json(); return (j.data || j.models || []).map(m => m.id || m.name).filter(Boolean);
}
const SKIP = /(embed|whisper|tts|audio|transcri|realtime|image|dall-e|moderation|guard|rerank|search|ocr|speech|sora|veo|imagen|aqa|codex|instruct|davinci|babbage|computer|robotics|live|native|lyria|banana|learnlm|vision-preview|safety|playai|orpheus|compound)/i;
// ترتيب تقريبي: الأحدث أول (5.5 قبل 4.8)، والسريع أو القوي حسب الاختيار
const ver = id => { const m = id.match(/(?:^|[-_/])(\d{1,2})(?:[-.](\d))?(?=[-_.]|$)/); return m ? +m[1] + (m[2] ? +m[2] / 10 : 0) : 0; };
// كلمة لحالها بالاسم (لحتى «mini» ما تطلع من «gemini»)
const W = w => new RegExp(`(?:^|[-_/.:])(?:${w})(?=$|[-_/.:])`, "i");
const BONUS = {
  fast: [[W("lite|nano|haiku|instant|8b|9b|20b"), 40], [W("mini|flash|small|fast|turbo"), 30]],
  balanced: [[W("sonnet|flash|medium|120b|70b"), 30], [W("opus|pro|large|mini"), 10]],
  strong: [[W("opus|ultra|large|405b"), 40], [W("pro|max|120b|70b|plus"), 35], [W("sonnet"), 30], [W("lite|nano|haiku|mini|8b|9b|20b"), -15]],
};
export function rankModels(ids, tier) {
  const sc = id => ver(id) * 10 + ((BONUS[tier] || BONUS.balanced).find(([re]) => re.test(id))?.[1] || 0) - (/(preview|exp|beta|alpha|\d{8})/i.test(id) ? 3 : 0);
  return ids.filter(id => !SKIP.test(id)).map((id, i) => ({ id, i, s: sc(id) })).sort((a, b) => b.s - a.s || a.i - b.i).map(x => x.id);
}

// تجربة مفتاح قبل ما ينحفظ: بيقرا الموديلات (ببلاش)، ولـ OpenRouter بيقرا حدود المفتاح
export async function testKey(p, raw, base) {
  const k = { p, base }, P = PROV[p] || PROV.custom;
  if (p === "openrouter") { const j = await (await go(P.base + "/key", { headers: { Authorization: "Bearer " + raw } })).json(); return { ok: true, free: !!j.data?.is_free_tier, n: 0 }; }
  try { const ids = await listModels(k, raw); return { ok: true, n: ids.length }; }
  catch (e) {
    if (!(e instanceof AIError) || e.kind !== "net" || P.kind !== "openai") throw e;
    // بعض المزوّدين بيسكّروا قائمة الموديلات من المتصفح بس بيسمحوا بالمحادثة: منجرّب كلمة وحدة
    const m = (P.tiers.fast[0] || k.model); if (!m) throw e;
    await RUN.openai(P, { p, base }, raw, m, "Reply with: ok", [{ r: "u", t: "hi" }], () => {});
    return { ok: true, n: 0 };
  }
}

// «جرّب» من إعدادات الوكيل: مفتاح محفوظ
export async function retest(id) {
  const k = cfg().keys.find(x => x.id === id); if (!k) throw new AIError("nokey");
  const raw = await rawKey(k); reset(id);
  try { const r = await testKey(k.p, raw, k.base); mark(id, "ok"); return r; }
  catch (e) { if (e.kind === "key") mark(id, "bad"); throw e; }
}

/* ---------- المحادثة: مفتاح ورا مفتاح، وموديل ورا موديل ---------- */
function cands(k, tier) {
  const P = PROV[k.p] || PROV.custom, rest = TIERS.filter(t => t !== tier).flatMap(t => P.tiers[t] || []);
  return [...new Set([k.model, good(k.id, tier), ...(P.tiers[tier] || []), ...rest].filter(Boolean))];
}
export async function chat({ sys, msgs, onText, signal, onTry, need = 0 }) {
  const c = cfg(); if (!c.keys.length) throw new AIError("nokey");
  // صور أو فيديو: منبلّش بالمفاتيح يلي بتشوف
  const see = k => PROV[k.p]?.see || (k.p === "custom" ? 1 : 0), keys = need ? [...c.keys].sort((a, b) => (see(b) >= need) - (see(a) >= need)) : c.keys;
  let last = null, lastP = "", rested = false;
  for (const k of keys) {
    const P = PROV[k.p] || PROV.custom; let key;
    try { key = await rawKey(k); } catch { continue; }
    const list = cands(k, c.tier); let listed = false;
    for (let i = 0; i < list.length || (!listed && (listed = true) && await more()); i++) {
      const model = list[i]; if (!model) continue;
      if (cooled(k.id, model)) { rested = true; continue; }
      let got = "";
      try {
        onTry?.({ p: k.p, model });
        const text = await RUN[P.kind](P, k, key, model, sys, msgs, t => { got += t; onText(t); }, signal);
        if (!text.trim()) throw new AIError("busy", "empty");
        remember(k.id, c.tier, model); mark(k.id, "ok");
        return { text, p: k.p, model };
      } catch (e) {
        if (e.name === "AbortError") throw e;
        if (got) { e.partial = got; e.p = k.p; throw e; }   // وصل نص: ما منعيد من الأول
        last = e; lastP = k.p;
        const kind = e.kind || "other";
        if (kind === "key") { mark(k.id, "bad"); break; }
        if (kind === "region" || kind === "net" || kind === "offline") break;
        if (kind === "quota" || kind === "busy") cool(k.id, model, /limit:\s*0|free.?tier|per.?day|daily|PerDay/i.test(e.message) ? 6 * 3600e3 : 90e3);
        if (kind === "model") cool(k.id, model, 24 * 3600e3);
      }
    }
    // إذا ما زبط ولا موديل من القائمة: منسأل المزوّد شو عنده
    async function more() {
      if (last?.kind !== "model" && list.length) return false;
      try { const ids = rankModels(await listModels(k, key), c.tier).filter(m => !list.includes(m) && !cooled(k.id, m)).slice(0, 4); list.push(...ids); return ids.length > 0; } catch { return false; }
    }
  }
  if (last) { last.p = lastP; throw last; }
  throw new AIError(rested ? "quota" : "model");
}
