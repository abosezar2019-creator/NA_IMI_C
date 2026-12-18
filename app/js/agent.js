// الوكيل: مدير الفريق جوّا التطبيق. دردشة بأي مفتاح ذكاء اصطناعي (على هالجهاز بس)، بيشوف صور وفيديو،
// بيعمل الشغل الخفيف (خاطرة، توجيه، تقييم…) كأوامر ما بتتنفّذ إلا بكبسة «نفّذ»، والشغل التقيل بيصير مهمة لوكيل من الفريق.
import { $, S, SET, L, LOC, esc, ICON, act, on, emit, acct, videos, prefs, lib, words, stOf, LS, sheet, panel, closeTop, toast, copy, vib, seg, MOODS, moodName, toName, themeName, DAYS, fmtDate } from "./core.js";
import { send, sendVideo, queue, isoDay, hourName, ST, stKey } from "./ui.js";
import { unlock } from "./lock.js";
import * as gh from "./gh.js";
import * as ai from "./llm.js";
import { sendNew } from "./studio.js";

/* ---------- الريبوت ---------- */
const BOT = `<svg viewBox="0 0 64 64" aria-hidden="true"><path class="ant" d="M32 14V7.5"/><circle class="bulb" cx="32" cy="5.6" r="3.3"/>
<rect class="ear" x="4.6" y="27" width="6.2" height="13" rx="3.1"/><rect class="ear" x="53.2" y="27" width="6.2" height="13" rx="3.1"/>
<rect class="head" x="9" y="13.5" width="46" height="40" rx="15"/><rect class="face" x="15" y="21.5" width="34" height="23" rx="10"/>
<g class="eyes"><ellipse cx="25" cy="31.5" rx="3.6" ry="4.1"/><ellipse cx="39" cy="31.5" rx="3.6" ry="4.1"/></g>
<ellipse class="mouth" cx="32" cy="39" rx="4.4" ry="1.3"/><circle class="blush" cx="19.6" cy="38" r="2"/><circle class="blush" cx="44.4" cy="38" r="2"/></svg>`;
const robot = (cls = "") => `<span class="rbt ${cls}">${BOT}</span>`;
const DOTS = `<span class="dots" aria-label="…"><i></i><i></i><i></i></span>`;

/* ---------- الحالة ---------- */
const CH = "naimi-chat";
let M = LS(CH) || [];       // [{id, r:"u"|"a", t, at, th:[صور صغيرة], vid, meta:{p, model}, err, loc, cut, acts:{k:{s, n}}}]
let busy = null, att = [], DRAFT = "", PEND = null, paintQ = 0;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const persist = () => { if (M.length > 70) M = M.slice(-60); LS(CH, M.slice(-60)); };
const locked = () => S.demo && !S.open;
const memName = id => { const m = (S.data?.team?.members || []).find(x => x.id === id); return m ? L(...m.t) : id; };

/* ---------- الشاشة ---------- */
let stale = false;
export function render(el) {
  if (busy) return;   // عم يكتب: ما منرسم من جديد
  if (document.activeElement?.id === "agIn" && $("agMsgs")) { stale = true; return; }   // عم تكتب إنت: منستنى
  stale = false;
  if (locked() && ai.hasKey()) return sleepScreen(el);
  if (!ai.hasKey()) return keyScreen(el);
  if (!ai.named()) return nameScreen(el);
  chatScreen(el);
}

// النسخة مقفولة: الوكيل نايم لحد ما تفتح (بيشتغل على معلوماتك الحقيقية)
function sleepScreen(el) {
  el.innerHTML = `<div class="agkey">${robot("big sleep")}<div class="big-title"><span class="cal">${esc(ai.agentName())}</span><h1>${L("نايم لحد ما تفتح", "Asleep until you unlock")}</h1></div>
  <div class="card"><p class="mute small">${L("الوكيل بيشتغل على معلومات صفحتك الحقيقية، فبيفتح مع التطبيق.", "The agent works on your page's real data, so it opens with the app.")}</p><button type="button" class="pri" data-act="agUnlock">${ICON("fp")} ${L("افتح", "Unlock")}</button></div></div>`;
}
act("agUnlock", () => unlock());

function keyForm(pre) {
  return `<label>${L("المفتاح", "Key")}<input id="${pre}K" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" dir="ltr" placeholder="AIza…  ·  sk-…  ·  gsk_…" data-inp="agDet" data-pre="${pre}"></label>
  <p class="small det" id="${pre}Det"></p>
  <details class="adv" id="${pre}Adv"><summary>${L("متقدّم: مزوّد تاني أو موديل معيّن", "Advanced: another provider or a specific model")}</summary>
    <label>${L("المزوّد", "Provider")}<select id="${pre}P" data-chg="agDet" data-pre="${pre}"><option value="">${L("تلقائي (من شكل المفتاح)", "Automatic (from the key)")}</option>${Object.keys(ai.PROV).map(p => `<option value="${p}">${esc(ai.provName(p))}</option>`).join("")}</select></label>
    <label>${L("رابط الـ API (لأي مزوّد متوافق مع OpenAI)", "API URL (any OpenAI-compatible provider)")}<input id="${pre}B" dir="ltr" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://…/v1"></label>
    <label>${L("اسم الموديل (اختياري)", "Model name (optional)")}<input id="${pre}M" dir="ltr" autocomplete="off" spellcheck="false" placeholder="${L("فاضي = التطبيق بيختار الأحسن", "Empty = the app picks the best")}"></label>
  </details>`;
}
function keyScreen(el) {
  el.innerHTML = `<div class="agkey">
  <div class="hello">${robot("big")}<span class="say">${L("حطّلي مفتاح، وبصير إشتغل 🔑", "Give me a key and I'll get to work 🔑")}</span></div>
  <div class="big-title"><span class="cal">${L("الوكيل", "The agent")}</span><h1>${L("مدير فريقك، بجيبتك", "Your team lead, in your pocket")}</h1></div>
  <div class="card">
    <div class="between"><h2>${L("مفتاح الذكاء الاصطناعي", "AI key")}</h2><button type="button" class="ghost ib" data-act="agHelp" aria-label="${L("معلومات عن المفاتيح", "About keys")}">${ICON("info")}</button></div>
    <p class="mute small">${L("بيشتغل بأي مفتاح: مجاني (Gemini، Groq، OpenRouter…) أو مدفوع (Claude، ChatGPT…). التطبيق بيعرف المزوّد من شكل المفتاح لحاله.", "Works with any key: free (Gemini, Groq, OpenRouter…) or paid (Claude, ChatGPT…). The app recognizes the provider from the key itself.")}</p>
    ${keyForm("ag")}
    <button type="button" class="pri" data-act="agSave" data-pre="ag">${ICON("check")} ${L("جرّب واحفظ", "Test and save")}</button>
    <button type="button" data-act="agHelp">${ICON("help")} ${L("من وين بجيب مفتاح؟ وشو المفاتيح يلي بتشتغل؟", "Where do I get a key, and which ones work?")}</button>
    <p class="hint">${L("المفتاح بينحفظ على هالجهاز بس، مشفّر، وما بيروح لأي مكان غير المزوّد نفسه. لا تبعته لحدا، ولا تكتبه بالمحادثة مع الفريق.", "The key stays on this device only, encrypted, and goes nowhere but the provider itself. Don't send it to anyone or type it in the team chat.")}</p>
  </div></div>`;
}
// المزوّد من شكل المفتاح، وهو عم ينكتب
act("agDet", b => {
  const pre = b.dataset.pre, raw = ($(pre + "K")?.value || "").trim().replace(/^Bearer\s+/i, ""), box = $(pre + "Det"); if (!box) return;
  const p = $(pre + "P")?.value || ai.detect(raw), P = ai.PROV[p];
  if (!raw) { box.innerHTML = ""; return; }
  if (/^(ghp_|github_pat_|gho_|ghs_)/.test(raw)) { box.innerHTML = `<span class="err">${L("هيدا مفتاح GitHub، مش مفتاح ذكاء اصطناعي. GitHub بينربط من الإعدادات.", "That's a GitHub token, not an AI key. GitHub is connected in Settings.")}</span>`; return; }
  if (!p) { box.innerHTML = `<span class="mute">${L("ما عرفت المزوّد من شكله. اختاره من «متقدّم»، أو حط رابط الـ API إذا مزوّد تاني.", "Couldn't tell the provider. Pick it under Advanced, or add the API URL for another provider.")}</span>`; return; }
  const bits = [P?.free ? L("فيه مجاني", "has a free tier") : p === "custom" ? "" : L("مدفوع", "paid"), P?.see === 2 ? L("بيشوف صور وفيديو", "sees images and video") : P?.see ? L("بيشوف صور", "sees images") : L("كلام بس", "text only")].filter(Boolean);
  box.innerHTML = `<span class="okline">✓ ${esc(ai.provName(p))}</span>${p !== "custom" ? ` <span class="mute">(${bits.join("، ")})</span>` : ""}`;
});
async function tryKey(pre, btn) {
  const raw = ($(pre + "K").value || "").trim().replace(/^Bearer\s+/i, ""), base = ($(pre + "B").value || "").trim().replace(/\/+$/, ""), model = ($(pre + "M").value || "").trim();
  let p = $(pre + "P").value || ai.detect(raw) || (base ? "custom" : "");
  const det = $(pre + "Det");
  if (raw.length < 12) { toast(L("الصق المفتاح كامل", "Paste the whole key")); $(pre + "K").focus(); return false; }
  if (/^(ghp_|github_pat_|gho_|ghs_)/.test(raw)) { toast(L("هيدا مفتاح GitHub، مش مفتاح ذكاء اصطناعي", "That's a GitHub token, not an AI key")); return false; }
  if (base && !/^https:\/\/[^\s]+$/.test(base)) { toast(L("الرابط لازم يبلّش بـ https://", "The URL must start with https://")); return false; }
  if (!p) { $(pre + "Adv").open = true; det.innerHTML = `<span class="err">${L("اختار المزوّد من القائمة، أو حط رابط الـ API.", "Pick the provider from the list, or add the API URL.")}</span>`; return false; }
  if (p === "custom" && !base) { $(pre + "Adv").open = true; toast(L("حط رابط الـ API للمزوّد", "Add the provider's API URL")); return false; }
  btn.disabled = true; const was = btn.innerHTML; btn.innerHTML = `<span class="spin"></span> ${L("عم جرّب المفتاح…", "Testing the key…")}`;
  try {
    const r = await ai.testKey(p, raw, base || undefined);
    await ai.addKey(raw, { p, base: base || undefined, model: model || undefined, st: "ok" });
    toast(`✅ ${L("اشتغل!", "It works!")} ${esc(ai.provName(p))}${r.free ? " · " + L("مجاني", "free") : ""}`, 2600); vib(15);
    return true;
  } catch (e) {
    det.innerHTML = `<span class="err">${esc(ai.aiErr(e, p))}</span>${e.kind === "net" ? ` <button type="button" class="ghost tiny" data-act="agSaveAny" data-pre="${pre}">${L("احفظه بلا تجربة", "Save without testing")}</button>` : ""}`;
    return false;
  } finally { btn.disabled = false; btn.innerHTML = was; }
}
act("agSave", async b => { if (await tryKey(b.dataset.pre, b)) render($("agent")); });
act("agSaveAny", async b => {
  const pre = b.dataset.pre, raw = $(pre + "K").value.trim().replace(/^Bearer\s+/i, ""), base = $(pre + "B").value.trim().replace(/\/+$/, "") || undefined;
  const p = $(pre + "P").value || ai.detect(raw) || (base ? "custom" : ""); if (!p) return;
  await ai.addKey(raw, { p, base, model: $(pre + "M").value.trim() || undefined });
  if (pre === "ak") { closeTop(); drawSet(); } else render($("agent"));
});

/* ---------- من وين بجيب مفتاح ---------- */
const lnk = u => `<a href="${u}" target="_blank" rel="noopener noreferrer" class="ltr">${u.replace(/^https:\/\//, "")}</a>`;
function helpHTML() {
  const pv = (p, star, what, steps, note) => `<div class="prov"><div class="between"><b>${esc(ai.provName(p))}</b>${star ? `<span class="badge ok"><i></i>${L("أحسن بداية", "Best start")}</span>` : ""}</div>
    <p class="small">${what}</p><ol>${steps.map(s => `<li>${s}</li>`).join("")}</ol>${note ? `<p class="hint">${note}</p>` : ""}</div>`;
  return `<h2>${L("شو المفاتيح يلي بتشتغل؟", "Which keys work?")}</h2>
  <p class="small">${L("الوكيل بيشتغل بأي مفتاح من هدول، والتطبيق بيعرف المزوّد من شكل المفتاح. فيك تحط أكتر من مفتاح: إذا خلص المجاني بواحد، بيكمّل بالتاني لحاله.", "The agent works with any of these keys, and the app recognizes the provider from the key. Add more than one: if a free limit runs out on one, it continues on the next by itself.")}</p>
  <h3>${L("مجاني", "Free")}</h3><div class="provs">
  ${pv("gemini", 1, L("بيشوف صور وفيديو، وإله حد مجاني كل يوم.", "Sees images and video, with a daily free limit."),
    [L(`افتح ${lnk("https://aistudio.google.com/apikey")} وسجّل بحساب Google`, `Open ${lnk("https://aistudio.google.com/apikey")} and sign in with Google`), L("اكبس «Create API key»", "Tap “Create API key”"), L("انسخ المفتاح (بيبلّش بـ AIza) وحطه هون", "Copy the key (starts with AIza) and paste it here")],
    L("الحدود المجانية بتبيّن بـ AI Studio. Google ممكن تستعمل محادثات المجاني لتحسين خدماتها، فلا تكتب فيها شي سرّي.", "Free limits show in AI Studio. Google may use free-tier chats to improve its services, so don't write anything secret."))}
  ${pv("groq", 0, L("سريع كتير، كلام بس (ما بيشوف صور).", "Very fast, text only (no images)."),
    [L(`سجّل بـ ${lnk("https://console.groq.com/keys")}`, `Sign up at ${lnk("https://console.groq.com/keys")}`), L("اكبس «Create API Key»", "Tap “Create API Key”"), L("المفتاح بيبلّش بـ gsk_", "The key starts with gsk_")])}
  ${pv("openrouter", 0, L("مفتاح واحد لموديلات كتير، منها مجانية: لحد 50 رسالة باليوم، و1000 باليوم إذا شحنت 10$ مرة وحدة.", "One key for many models, including free ones: up to 50 messages a day, or 1000 a day after a one-time $10 top-up."),
    [L(`سجّل بـ ${lnk("https://openrouter.ai/settings/keys")}`, `Sign up at ${lnk("https://openrouter.ai/settings/keys")}`), L("اكبس «Create Key»", "Tap “Create Key”"), L("المفتاح بيبلّش بـ sk-or-", "The key starts with sk-or-")])}
  </div>
  <h3>${L("تجريبي (حسب شروطهم)", "Trial (on their terms)")}</h3><div class="provs">
  ${pv("cerebras", 0, L("سريع، كلام بس.", "Fast, text only."), [lnk("https://cloud.cerebras.ai"), L("المفتاح بيبلّش بـ csk-", "The key starts with csk-")])}
  ${pv("mistral", 0, L("بيشوف صور. بعض الحسابات بتطلب تفعيل الدفع قبل المفتاح.", "Sees images. Some accounts must enable billing before getting a key."), [lnk("https://console.mistral.ai/api-keys")])}
  ${pv("huggingface", 0, L("موديلات مفتوحة كتير، برصيد شهري صغير.", "Many open models, with a small monthly credit."), [lnk("https://huggingface.co/settings/tokens"), L("المفتاح بيبلّش بـ hf_", "The key starts with hf_")])}
  </div>
  <h3>${L("مدفوع (بتدفع حسب الاستعمال)", "Paid (pay as you go)")}</h3><div class="provs">
  ${pv("anthropic", 0, L("قوي بالكتابة وبيشوف صور. «قوي» = Opus (الأقوى)، «متوازن» = Sonnet، «سريع» = Haiku (الأرخص).", "Strong at writing and sees images. Strong = Opus (the strongest), Balanced = Sonnet, Fast = Haiku (the cheapest)."),
    [L(`افتح ${lnk("https://platform.claude.com/settings/keys")}`, `Open ${lnk("https://platform.claude.com/settings/keys")}`), L("اشحن رصيد، واكبس «Create Key»", "Add credit, then tap “Create Key”"), L("المفتاح بيبلّش بـ sk-ant-", "The key starts with sk-ant-")])}
  ${pv("openai", 0, L("بيشوف صور.", "Sees images."), [lnk("https://platform.openai.com/api-keys"), L("المفتاح بيبلّش بـ sk-", "The key starts with sk-")])}
  ${pv("deepseek", 0, L("رخيص، كلام بس.", "Cheap, text only."), [lnk("https://platform.deepseek.com/api_keys")])}
  ${pv("xai", 0, L("بيشوف صور.", "Sees images."), [lnk("https://console.x.ai"), L("المفتاح بيبلّش بـ xai-", "The key starts with xai-")])}
  </div>
  <div class="prov"><b>${L("مزوّد تاني", "Another provider")}</b><p class="small">${L("أي مزوّد متوافق مع OpenAI: افتح «متقدّم»، حط رابط الـ API (بيخلص بـ /v1 عادةً) والمفتاح، واسم الموديل إذا بتعرفه.", "Any OpenAI-compatible provider: open Advanced, add the API URL (usually ending in /v1), the key, and the model name if you know it.")}</p></div>
  <div class="card"><h3>${L("نصايح", "Tips")}</h3><ul class="small" style="margin:0;padding-inline-start:1.2rem;display:grid;gap:.3rem">
    <li>${L("حط مفتاحين أو تلاتة من مزوّدين مختلفين: إذا خلص المجاني أو وقع واحد، التطبيق بيكمّل بغيره لحاله.", "Add two or three keys from different providers: if one runs out or fails, the app continues on another by itself.")}</li>
    <li>${L("إذا مزوّد مش متاح ببلدك، جرّب غيره (OpenRouter أو Groq مثلاً).", "If a provider isn't available in your country, try another (OpenRouter or Groq, for example).")}</li>
    <li>${L("المفتاح بيضل على هالجهاز بس، مشفّر. لا تبعته لحدا ولا تكتبه بالمحادثة مع الفريق.", "The key stays on this device only, encrypted. Don't send it to anyone or type it in the team chat.")}</li>
    <li>${L("المدفوع بتدفعه للمزوّد نفسه حسب الاستعمال، والتطبيق ما بياخد شي.", "Paid use is billed by the provider itself; the app takes nothing.")}</li></ul></div>`;
}
act("agHelp", () => sheet(helpHTML()));

/* ---------- التسمية ---------- */
function nameScreen(el) {
  el.innerHTML = `<div class="agkey"><div class="hello">${robot("big")}<span class="say">${L("اشتغلت ✅ شو بدك تسمّيني؟", "I'm on ✅ What will you call me?")}</span></div>
  <div class="big-title"><span class="cal">${L("آخر خطوة", "Last step")}</span><h1>${L("سمّي وكيلك", "Name your agent")}</h1></div>
  <div class="card"><label>${L("اسم الوكيل", "Agent name")}<input id="agN" maxlength="20" autocomplete="off" placeholder="${L("مثلاً: أيمن", "e.g. Ayman")}" enterkeyhint="done"></label>
    <button type="button" class="pri" data-act="agName">${ICON("check")} ${L("خلص، هيدا اسمه", "Done, that's the name")}</button>
    <button type="button" class="ghost" data-act="agNameSkip">${L("خلّيه «الوكيل»", "Keep “Agent”")}</button>
    <p class="hint">${L("فيك تغيّره بأي وقت من إعدادات الوكيل.", "You can change it anytime in the agent settings.")}</p></div></div>`;
}
act("agName", () => { const n = ($("agN")?.value || "").trim(); if (!n) { $("agN")?.focus(); return toast(L("اكتب اسم، أو اكبس «خلّيه الوكيل»", "Type a name, or tap Keep")); } named(n); });
act("agNameSkip", () => named(""));
function named(n) { ai.setName(n); if (!M.length) greet(); persist(); render($("agent")); }
function greet() {
  const n = ai.agentName();
  M.push({ id: uid(), r: "a", loc: 1, at: Date.now(), t: L(`أهلين! أنا ${n}، مدير فريقك 🤖
بعرف صفحتك، والفيديوهات الجاية، وتوجيهك، ومعي 15 وكيل.

قلّي شو بدك:
- خواطر جديدة لبنك الكلام
- فيديو جديد بالقائمة
- تعديل بالتوجيه، أو تقييم فيديو
- أي شغلة لأي وكيل بالفريق، وأنا بوزّعها

وإذا بعتلي صورة أو فيديو، بقلّك شو بيلبقله. ولا شي بيتنفّذ إلا لما تكبس «نفّذ».`, `Hi! I'm ${n}, your team lead 🤖
I know your page, the upcoming videos and your direction, and I have 15 agents with me.

Tell me what you need:
- New lines for the word bank
- A new video in the list
- A change in direction, or a video rating
- Any job for any agent on the team, and I'll hand it out

Send me a photo or video and I'll tell you what suits it. Nothing runs until you tap “Run”.`) });
}

/* ---------- الدردشة ---------- */
const SUG = () => [
  L("اكتبلي 3 خواطر إلها للشتوية", "Write me 3 winter lines to her"),
  L("شو أحسن شي نعمله هالأسبوع؟", "What's the best move this week?"),
  L("اطلب من كشّاف الترندات يشوف شو رايج هلّق", "Ask the trend scout what's hot now"),
  L("زيد فيديوهات إله بالتوجيه", "Add more videos to him in the direction"),
  L("شو رأيك بفيديو الليلة؟", "What do you think of tonight's video?"),
];
function status() {
  const k = ai.cfg().keys[0];
  return k ? L(`جاهز · ${ai.provName(k.p)}`, `Ready · ${ai.provName(k.p)}`) : "";
}
function chatScreen(el) {
  const y = scrollY, end = innerHeight + scrollY >= document.documentElement.scrollHeight - 160;
  el.innerHTML = `<div class="agent">
  <div class="agwm" aria-hidden="true"><i></i></div>
  <div class="card aghd">${robot("")}<div class="grow"><b>${esc(ai.agentName())}</b><small id="agSt">${esc(status())}</small></div>
    <button type="button" class="ghost ib" data-act="agTasks" aria-label="${L("المهام عند الفريق", "Team tasks")}">${ICON("inbox")}</button>
    <button type="button" class="ghost ib" data-act="agSet" aria-label="${L("إعدادات الوكيل", "Agent settings")}">${ICON("sliders")}</button></div>
  <div class="msgs" id="agMsgs" role="log" aria-live="polite">${M.map(msgHTML).join("")}</div>
  ${M.filter(m => m.r === "u").length < 2 ? `<div class="chips sug">${SUG().map(s => `<button type="button" class="chip" data-act="agSug" data-t="${esc(s)}">${esc(s)}</button>`).join("")}</div>` : ""}
  <div class="comp" id="agComp"><div class="atts" id="agAtt" hidden></div>
    <div class="cbar"><button type="button" class="ghost ib" data-act="agAttach" aria-label="${L("صورة أو فيديو", "Photo or video")}">${ICON("image")}</button>
      <textarea id="agIn" rows="1" maxlength="4000" placeholder="${esc(L(`اكتب لـ ${ai.agentName()}…`, `Message ${ai.agentName()}…`))}" data-inp="agGrow" enterkeyhint="send" dir="auto">${esc(DRAFT)}</textarea>
      <button type="button" class="pri ib" id="agSend" data-act="agSend" aria-label="${L("ابعت", "Send")}">${ICON("send")}</button></div></div>
  <input type="file" id="agFile" accept="image/*,video/*" multiple hidden data-chg="agFile"></div>`;
  drawAtt(); grow($("agIn"));
  requestAnimationFrame(() => { if (!$("agent").classList.contains("on")) return; if (end || y < 40) scrollTo(0, document.documentElement.scrollHeight); else scrollTo(0, y); });
  if (PEND) { const t = PEND; PEND = null; setTimeout(() => sendMsg(t), 0); }
}
document.addEventListener("focusout", e => { if (e.target.id === "agIn" && stale) setTimeout(() => { if (stale && !busy && document.activeElement?.id !== "agIn") render($("agent")); }, 300); });
const grow = t => { if (!t) return; t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight + 2, 160) + "px"; };
act("agGrow", b => { DRAFT = b.value; grow(b); });
document.addEventListener("keydown", e => {
  if (e.target.id !== "agIn" || e.key !== "Enter" || e.shiftKey || e.isComposing) return;
  e.preventDefault(); if (!busy) sendMsg(e.target.value);
});
act("agSend", () => { if (busy) { busy.ctl.abort(); return; } sendMsg($("agIn")?.value || ""); });
act("agSug", b => sendMsg(b.dataset.t));
act("agAttach", () => $("agFile")?.click());
act("agFile", async b => { const fs = [...(b.files || [])]; b.value = ""; await addFiles(fs); });
act("agAttX", b => { att.splice(+b.dataset.i, 1); drawAtt(); });
act("agCopy", b => { const m = M[+b.dataset.i]; if (m) copy(plain(m.t)); });
act("agCpQ", b => { const q = b.closest("blockquote"); if (q) copy([...q.childNodes].filter(n => n !== b).map(n => n.nodeName === "BR" ? "\n" : n.textContent).join("").trim(), L("نُسخت الخاطرة", "Line copied")); });
const plain = t => parts(t).filter(x => x.md != null).map(x => x.md).join("\n").replace(/^>\s?/gm, "").replace(/\*\*/g, "").replace(/\n{3,}/g, "\n\n").trim();

/* ---------- كتابة الرسائل (markdown آمن: منهرّب كلشي أول) ---------- */
function md(src) {
  const blocks = [];
  const s = esc(String(src || "").replace(/\r/g, "")).replace(/```[\w-]*[ \t]*\n?([\s\S]*?)(?:```|$)/g, (_, c) => { blocks.push(`<pre>${c.replace(/\n$/, "")}</pre>`); return `\u0000${blocks.length - 1}\u0000`; });
  const inl = t => t.replace(/`([^`\n]+)`/g, "<code>$1</code>").replace(/\*\*([^*\n]+?)\*\*/g, "<b>$1</b>")
    .replace(/\[([^\]\n]{1,120})\]\((https:\/\/[^\s)<]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/(^|[\s(])(https:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer" class="ltr">$2</a>');
  const out = []; let para = [], list = null, quote = [];
  const fP = () => { if (para.length) { out.push(`<p>${para.map(inl).join("<br>")}</p>`); para = []; } };
  const fL = () => { if (list) { out.push(`<${list.t}>${list.items.map(x => `<li>${inl(x)}</li>`).join("")}</${list.t}>`); list = null; } };
  const fQ = () => { if (quote.length) { out.push(`<blockquote>${quote.map(inl).join("<br>")}<button type="button" class="cq" data-act="agCpQ" aria-label="${L("انسخ", "Copy")}">${ICON("copy")}</button></blockquote>`); quote = []; } };
  for (const raw of s.split("\n")) {
    const ln = raw.trim(); let m;
    if (!ln) { fP(); fL(); fQ(); continue; }
    if (/^\u0000\d+\u0000$/.test(ln)) { fP(); fL(); fQ(); out.push(ln); continue; }
    if ((m = ln.match(/^&gt;\s?(.*)$/))) { fP(); fL(); if (m[1].trim()) quote.push(m[1].trim()); continue; }
    fQ();
    if ((m = ln.match(/^#{1,4}\s+(.+)$/))) { fP(); fL(); out.push(`<h4>${inl(m[1])}</h4>`); continue; }
    if ((m = ln.match(/^(?:[-*•]|\d{1,2}[.)])\s+(.+)$/))) { fP(); const t = /^\d/.test(ln) ? "ol" : "ul"; if (!list || list.t !== t) { fL(); list = { t, items: [] }; } list.items.push(m[1]); continue; }
    fL(); para.push(ln);
  }
  fP(); fL(); fQ();
  return out.join("").replace(/\u0000(\d+)\u0000/g, (_, i) => blocks[+i]);
}
// الأوامر: كتل ```action (أو ```json فيها type معروف)
const KNOWN = ["idea", "video", "prefs", "fb", "redo", "rerender", "stats", "task"];
function parseAct(src) { try { const j = JSON.parse(String(src || "").trim()); return j && typeof j === "object" && !Array.isArray(j) && KNOWN.includes(j.type) ? j : null; } catch { return null; } }
// سطر بسطر: كل ``` بيفتح أو بيسكّر كتلة، فكود عادي ما بيبلع أمر
function parts(t) {
  const out = []; let buf = [], k = 0, f = null;
  for (const ln of String(t || "").split("\n")) {
    const fence = ln.trim().match(/^```\s*([\w-]*)\s*$/);
    if (!f && fence) { f = { lang: fence[1].toLowerCase(), open: ln, body: [] }; continue; }
    if (f && /^\s*```\s*$/.test(ln)) {
      const body = f.body.join("\n");
      if (f.lang === "action" || ((f.lang === "json" || !f.lang) && parseAct(body))) { if (buf.length) out.push({ md: buf.join("\n") }); buf = []; out.push({ act: body, k: k++ }); }
      else buf.push(f.open, ...f.body, ln);
      f = null; continue;
    }
    if (f) f.body.push(ln); else buf.push(ln);
  }
  if (f) { out.open = f.lang; buf.push(f.open, ...f.body); }    // كتلة لسا ما تسكّرت (عم ينكتب)
  if (buf.length) out.push({ md: buf.join("\n") });
  return out;
}
function bodyHTML(m, i, live) {
  const t = m.t || ""; if (!t.trim()) return live ? DOTS : "";
  let ps = parts(t), tail = "";
  // عم ينكتب أمر: منخبّي الـ JSON لحد ما يخلص
  if (live && ps.open != null && ["action", "json", ""].includes(ps.open)) { const lastMd = ps[ps.length - 1]; const o = lastMd.md.lastIndexOf("```"); lastMd.md = lastMd.md.slice(0, o); tail = `<div class="acard wait"><span class="spin"></span> ${L("عم يجهّز طلب…", "Preparing a request…")}</div>`; }
  return ps.map(x => x.md != null ? md(x.md) : cardHTML(m, i, x.k, x.act, live)).join("") + tail;
}
function msgHTML(m, i) {
  if (m.r === "u") return `<div class="msg u" data-i="${i}"><div class="bb">${m.th?.length ? `<div class="mth">${m.th.map(s => s ? `<img src="${s}" alt="">` : `<span class="ph">${ICON("video")}</span>`).join("")}${m.vid ? `<i class="vt">${ICON("play")}</i>` : ""}</div>` : ""}${m.t ? `<div class="md">${md(m.t)}</div>` : ""}</div></div>`;
  return `<div class="msg a${m.err ? " bad" : ""}" data-i="${i}">${robot("av")}<div class="bb"><div class="md">${bodyHTML(m, i, busy?.m === m)}</div>${!m.loc && m.t && busy?.m !== m ? `<div class="meta">${m.meta?.model ? `<span class="ltr">${esc(ai.provName(m.meta.p))} · ${esc(m.meta.model)}</span>` : m.cut ? `<span>${L("انقطع", "Cut off")}</span>` : ""}${m.err ? "" : `<button type="button" class="ghost" data-act="agCopy" data-i="${i}" aria-label="${L("انسخ", "Copy")}">${ICON("copy")}</button>`}</div>` : ""}</div></div>`;
}
function cardHTML(m, i, k, src, live) {
  const a = parseAct(src);
  if (!a) return `<div class="acard bad"><p class="small err">${L("أمر مش مفهوم. قلّه يعيده.", "An unclear command. Ask it to try again.")}</p></div>`;
  const P = plan(a), st = m.acts?.[k];
  const badge = st?.s === "done" ? `<span class="badge ok"><i></i>${st.n ? L(`انبعتت · #${st.n}`, `Sent · #${st.n}`) : st.via === "chat" ? L("انبعت بالمحادثة", "Sent via chat") : L("تنفّذ", "Done")}</span>` : st?.s === "no" ? `<span class="badge info"><i></i>${L("انلغت", "Skipped")}</span>` : "";
  return `<div class="acard${st ? " " + st.s : ""}"><div class="ah">${ICON(P.icon)}<b>${P.t}</b>${badge}</div>${P.body ? `<div class="ab">${P.body}</div>` : ""}${P.err ? `<p class="small err">${esc(P.err)}</p>` : ""}${P.warn ? `<p class="hint">${esc(P.warn)}</p>` : ""}
    ${!st && !P.err && !live ? `<div class="row"><button type="button" class="pri" data-act="agDo" data-i="${i}" data-k="${k}">${ICON("check")} ${L("نفّذ", "Run")}</button><button type="button" class="ghost" data-act="agNo" data-i="${i}" data-k="${k}">${L("مش هلّق", "Not now")}</button></div>` : st?.s === "no" && !live ? `<div class="row"><button type="button" class="ghost" data-act="agUndo" data-i="${i}" data-k="${k}">${ICON("undo")} ${L("رجّعها", "Bring it back")}</button></div>` : ""}</div>`;
}
const redraw = i => { const el = document.querySelector(`#agMsgs .msg[data-i="${i}"]`); if (el && M[i]) el.outerHTML = msgHTML(M[i], i); };
const nearEnd = () => innerHeight + scrollY >= document.documentElement.scrollHeight - 200;
function paint(i) {
  if (paintQ) return;
  paintQ = requestAnimationFrame(() => { paintQ = 0; const end = nearEnd(); redraw(i); if (end) scrollTo(0, document.documentElement.scrollHeight); });
}
function robo(state, txt) {
  const r = document.querySelector("#agent .aghd .rbt"); if (r) { r.classList.toggle("think", state === "think"); r.classList.toggle("talk", state === "talk"); }
  const s = $("agSt"); if (s) s.textContent = txt ?? status();
  const b = $("agSend"); if (b) { b.innerHTML = ICON(busy ? "x" : "send"); b.setAttribute("aria-label", busy ? L("وقّف", "Stop") : L("ابعت", "Send")); b.classList.toggle("stop", !!busy); }
}

/* ---------- الصور والفيديو (بيتصغّروا على الموبايل قبل ما يروحوا) ---------- */
const jpg = (src, w, h, max, q) => { const s = Math.min(1, max / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s)); c.getContext("2d").drawImage(src, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", q); };
const b64 = du => ({ mime: "image/jpeg", data: du.split(",")[1] });
const fileB64 = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = () => no(r.error); r.readAsDataURL(f); });
async function fromImage(f) {
  const u = URL.createObjectURL(f);
  try { const i = new Image(); i.src = u; await i.decode(); return { kind: "img", imgs: [b64(jpg(i, i.naturalWidth, i.naturalHeight, 1280, .85))], th: jpg(i, i.naturalWidth, i.naturalHeight, 128, .6) }; }
  finally { URL.revokeObjectURL(u); }
}
async function fromVideo(f) {
  const u = URL.createObjectURL(f), v = document.createElement("video"), imgs = []; let th = "";
  v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = u;
  try {
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error("video")); setTimeout(() => no(new Error("timeout")), 15000); });
    const d = isFinite(v.duration) ? v.duration : 0;
    for (let k = 0; k < 6 && d && v.videoWidth; k++) {
      await new Promise(ok => { v.onseeked = ok; v.currentTime = Math.min(Math.max(0, d - .05), d * (k + .5) / 6); setTimeout(ok, 3000); });
      imgs.push(b64(jpg(v, v.videoWidth, v.videoHeight, 512, .72))); if (k === 1 || !th) th = jpg(v, v.videoWidth, v.videoHeight, 128, .6);
    }
  } catch {} finally { v.removeAttribute("src"); v.load(); URL.revokeObjectURL(u); }
  // Gemini بيشوف الفيديو نفسه (لحد 12 ميغا)، والباقي بيشوفوا 6 صور منه
  const vid = f.size <= 12e6 ? { mime: f.type === "video/quicktime" ? "video/mov" : f.type || "video/mp4", data: await fileB64(f).catch(() => "") } : null;
  if (!imgs.length && !vid?.data) throw new Error("video");
  return { kind: "vid", imgs, vid: vid?.data ? vid : null, th };
}
async function addFiles(fs) {
  if (!fs.length) return;
  toast(L("عم جهّز…", "Preparing…"), 6000);
  for (const f of fs.slice(0, Math.max(0, 4 - att.length))) {
    try { if (/^image\//.test(f.type)) att.push(await fromImage(f)); else if (/^video\//.test(f.type)) att.push(await fromVideo(f)); }
    catch { toast(L("ما قدرت إفتح هالملف", "Couldn't open this file")); }
  }
  toast(att.length ? L("جاهز، اكتب سؤالك وابعت", "Ready — write your question and send") : L("ما انضاف شي", "Nothing added"));
  drawAtt();
}
function drawAtt() {
  const box = $("agAtt"); if (!box) return;
  box.innerHTML = att.map((a, i) => `<div class="att">${a.th ? `<img src="${a.th}" alt="">` : `<span class="ph">${ICON(a.kind === "vid" ? "video" : "image")}</span>`}${a.kind === "vid" ? `<i class="vt">${ICON("play")}</i>` : ""}<button type="button" data-act="agAttX" data-i="${i}" aria-label="${L("شيل", "Remove")}">${ICON("x")}</button></div>`).join("");
  box.hidden = !att.length;
}

/* ---------- الإرسال ---------- */
async function sendMsg(text) {
  text = String(text || "").trim();
  if (busy) { if (text) PEND = text; return; }
  if (!text && !att.length) { $("agIn")?.focus(); return; }
  if (!ai.hasKey()) return render($("agent"));
  const files = att; att = []; DRAFT = "";
  const um = { id: uid(), r: "u", t: text, at: Date.now(), ...(files.length ? { th: files.map(f => f.th || ""), ...(files.some(f => f.kind === "vid") ? { vid: 1 } : {}) } : {}) };
  M.push(um);
  const hasVid = files.some(f => f.vid), need = files.length ? (hasVid && ai.canSee(2) ? 2 : 1) : 0;
  if (need && !ai.canSee(1)) {
    M.push({ id: uid(), r: "a", loc: 1, at: Date.now(), t: L("مفاتيحك هلّق ما بتشوف صور. ضيف مفتاح Gemini (مجاني) أو Claude من إعدادات الوكيل، وبعدين ابعتها من جديد.", "Your keys can't see images yet. Add a Gemini (free) or Claude key in the agent settings, then send it again.") });
    persist(); return chatScreen($("agent"));
  }
  const am = { id: uid(), r: "a", t: "", at: Date.now() }; M.push(am);
  const ctl = new AbortController(); busy = { ctl, m: am }; let tries = 0, idle;
  persist(); chatScreen($("agent"));
  const hist = M.filter(m => m !== am && !m.loc && !m.err && (m.t || m.th?.length)).slice(-14).map(m => ({ r: m.r, t: m.r === "a" ? forModel(m) : m.t }));
  const cur = hist[hist.length - 1];
  if (cur && files.length) {
    cur.imgs = files.flatMap(f => f.imgs || []); const v = need === 2 && files.find(f => f.vid); if (v) cur.vid = v.vid;
    if (!cur.t) cur.t = hasVid ? L("شو رأيك بهالفيديو؟ شو بيلبقله؟", "What do you think of this video? What suits it?") : L("شو رأيك بهالصورة؟ شو بيلبقلها؟", "What do you think of this photo? What suits it?");
    if (hasVid && !v) cur.t += L("\n(هيدول صور من الفيديو بالترتيب)", "\n(These are frames from the video, in order)");
  }
  const kick = () => { clearTimeout(idle); idle = setTimeout(() => ctl.abort(), 90e3); }; kick();
  const i = M.indexOf(am); robo("think", L("عم يفكّر…", "Thinking…"));
  try {
    const r = await ai.chat({ sys: sysPrompt(), msgs: hist, signal: ctl.signal, need,
      onTry: ({ p }) => { if (tries++) robo("think", L(`عم جرّب ${ai.provName(p)}…`, `Trying ${ai.provName(p)}…`)); },
      onText: t => { kick(); am.t += t; if (am.t.length === t.length) robo("talk", L("عم يكتب…", "Typing…")); paint(i); } });
    am.t = r.text; am.meta = { p: r.p, model: r.model };
  } catch (e) {
    if (e.name === "AbortError") { if (am.t.trim()) am.cut = 1; else { am.t = L("وقّفته.", "Stopped."); am.err = 1; } }
    else if (e.partial) { am.t = e.partial; am.cut = 1; toast(ai.aiErr(e, e.p), 4000); }
    else { am.t = ai.aiErr(e, e.p); am.err = 1; if (e.kind === "nokey") { M = M.filter(x => x !== am); } }
  } finally {
    clearTimeout(idle); cancelAnimationFrame(paintQ); paintQ = 0; busy = null; persist();
    const end = nearEnd(); redraw(i); robo(""); if (end) scrollTo(0, document.documentElement.scrollHeight);
    if (PEND) { const t = PEND; PEND = null; setTimeout(() => sendMsg(t), 400); }
  }
}
// شو صار بالأوامر يلي اقترحها (لحتى يعرف بالرد الجاي)
function forModel(m) {
  const t = String(m.t || "").slice(0, 6000), n = parts(t).filter(x => x.act != null).length; if (!n) return t;
  const s = [...Array(n)].map((_, k) => { const x = m.acts?.[k]?.s; return `${k + 1}: ${x === "done" ? "تنفّذ" : x === "no" ? "صاحب الحساب ما بدّه" : "لسا"}`; }).join("، ");
  return `${t}\n\n(حالة الأوامر: ${s})`;
}
// من قسم الفريق: «اطلب من فلان…» بيوصل هون
export function ask(text) { PEND = text; if ($("agent")?.classList.contains("on") && ai.hasKey() && ai.named() && !locked()) { const t = PEND; PEND = null; sendMsg(t); } }
on("ask-agent", ({ id, text }) => { let n = 0; const go = () => { if ($("agent")?.classList.contains("on") || n++ > 20) ask(L(`اطلب من ${memName(id)} (${id}): ${text}`, `Ask ${memName(id)} (${id}): ${text}`)); else setTimeout(go, 50); }; go(); });

/* ---------- عقل الوكيل: مين هو، القواعد، والصفحة هلّق ---------- */
function sysPrompt() {
  const a = acct(), p = prefs(), T = S.data?.team || {}, name = ai.agentName(), now = new Date(), day = isoDay(now);
  const today = now.toLocaleDateString("ar-SY-u-nu-latn", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const team = (T.members || []).map(m => `- ${m.id}: ${m.t[0]} — ${m.role[0]}`).join("\n") || "- social-media-manager: المدير";
  const q = queue().slice(0, 12).map(v => `- #${v.n}${v.day ? ` (${v.day})` : ""} [${(ST[stKey(v)] || [])[1] || v.status}] ${[v.to, v.mood].filter(Boolean).join("/")}: ${words(v).join(" / ")}${v.tag ? ` — «${v.tag}»` : ""}`).join("\n") || "- (ما في)";
  const fb = videos().filter(v => v.fb).slice(-8).map(v => `- #${v.n} ${v.fb.r === "up" ? "👍" : "👎"}${v.fb.why?.length ? ` (${v.fb.why.join("، ")})` : ""}${v.fb.note ? `: ${v.fb.note}` : ""}`).join("\n") || "- (ما في لسا)";
  const st = a.stats || {}, fl = (st.followers || []).slice(-4).map(f => `${f.day}: ${f.n}`).join("، "), goal = st.goal?.followers ? `الهدف ${st.goal.followers} متابع لـ ${st.goal.to || ""}` : "";
  const reels = (st.reels || []).slice(-5).map(r => `#${r.n}: ${r.views ?? "?"} مشاهدة، ${r.sends ?? "?"} إرسال، ${r.saves ?? "?"} حفظ`).join("؛ ");
  const tr = (S.data?.trends?.items || []).filter(t => !t.until || t.until >= day).sort((x, y) => (y.heat || 0) - (x.heat || 0)).slice(0, 8).map(t => `- ${t.t?.[0] || t.id}${t.how?.[0] ? `: ${t.how[0]}` : ""}`).join("\n") || "- (ما في)";
  const P = Object.entries({ to_mix: p.to_mix, look: p.look, font: p.font, per_week: p.per_week, post_days: p.post_days, post_hour: p.post_hour, moods: p.moods, themes_more: p.themes_more, themes_less: p.themes_less, tag: p.tag, publish_mode: p.publish_mode || "batch", notes: p.notes, avoid: p.avoid })
    .filter(([, v]) => v != null && v !== "" && !(Array.isArray(v) && !v.length)).map(([k, v]) => `${k}=${Array.isArray(v) ? v.join(",") : v}`).join("، ");
  return `إنت «${name}»، مدير فريق السوشل ميديا لحساب إنستغرام ${a.handle || "@na_imi_1"}: حالات وخواطر حب بالليل بلهجة شامية، لجمهور سوريا ولبنان والشرق الأوسط.
عم تحكي مع صاحب الحساب من تطبيق NA_IMI على موبايله. إنت فوق الفريق كلّه (${(T.members || []).length || 15} وكيل): بتفهم شو بدّو، بتعمل الشغل الخفيف إنت، وبتبعت الشغل التقيل للوكيل المناسب.

# كيف بتحكي
- ${SET.lang === "en" ? "بالإنكليزي (التطبيق بالإنكليزي)، إلا إذا كتبلك بالعربي." : "بالعربي الشامي دايماً، إلا إذا كتبلك بلغة تانية."} جمل قصيرة وواضحة ودافية، بلا مقدّمات ولا تكرار.
- أي خاطرة أو كلام جاهز للفيديو: كل سطر لحاله ببداية "> ".
- ولا مرة بتخترع أرقام أو نتائج أو آراء متابعين أو ترندات. إذا ما بتعرف، قول ما بعرف، أو اعمل مهمة لـ trend-scout أو social-analytics.
- ما بتطلب كلمة سر ولا مفتاح ولا رمز أبداً.

# قواعد ما بتنكسر
- المحتوى حب نظيف ومتوازن (فيديو إلها وفيديو إله)، مناسب من عمر 12 وطالع: ولا شي حساس (قُبَل، لبس كاشف، أو أي شي ما بيناسب الصغار).
- كلامنا الخاص بس. كلمات الغنيات المشهورة ما بتنكتب جوّا الفيديو (إلها حقوق)؛ الغنية المشهورة بتنحط من مكتبة إنستغرام وقت النشر.
- اللقطات: تصوير صاحب الحساب أو Pexels وPixabay وMixkit المرخّصة بس. لا من حسابات تانية ولا حفلات ولا صور Google.
- إنت ما بتنشر ولا بتجدول على إنستغرام أبداً. النشر بس بموافقة صاحب الحساب: زر «موافقة على النشر» أو «دفعة الأسبوع» بالتطبيق، ورسالتها بتنبعت للفريق بالمحادثة. إذا طلب نشر، دلّه على هالزر.
- أي أداة مدفوعة (vidIQ أو توليد فيديو أو صوت): قول إنو إلها سعر، والفريق بيقلّه السعر وبيستنى موافقته.

# الفريق
${team}

# الأوامر (لما بدّك تغيّر شي بالصفحة)
اكتب كل أمر بكتلة لحالها بهالشكل بالزبط:
\`\`\`action
{"type":"idea","lyrics":["سطر أول","سطر تاني"],"tag":"إلك وبس","mood":"دفا","to":"إلها"}
\`\`\`
التطبيق بيورجي الأمر كرت، وما بيتنفّذ إلا لما صاحب الحساب يكبس «نفّذ». فما تقول «عملتها»؛ قول «جهّزتلك ياها، اكبس نفّذ». ولا تكتب الـ JSON برّا الكتلة.
- idea: خاطرة لبنك الكلام. lyrics من 2 لـ 6 سطور، كل سطر لحد 40 حرف. tag لحد 4 كلمات. mood واحد من: ${MOODS.map(m => m[0]).join("، ")}. to: إلها أو إله أو للتنين.
- video: فيديو جديد بالقائمة (الفريق بيجيب لقطة مرخّصة وبيركّبه لحاله). نفس حقول idea، وزيد "search": كلمتين أو تلاتة بالإنكليزي للقطة (متل "rain window night")، و"look": warm أو bw، و"note" اختياري للفريق.
- prefs: تعديل التوجيه: {"type":"prefs","set":{...}}. المسموح: to_mix (her/balanced/him)، look (warm/bw/mix)، font (ruqaa/amiri/mix)، per_week (1-14)، post_hour (0-23)، post_days (أرقام 0-6، الأحد = 0)، moods، themes_more، themes_less، tag، notes، avoid، publish_mode (manual أو batch بس؛ التلقائي الكامل مقفول).
- fb: تقييم فيديو: {"type":"fb","n":12,"r":"up","why":["words"],"note":"..."}. why من: clip، words، look، sound، timing.
- redo: لقطة تانية لفيديو: {"type":"redo","n":12,"search":"rain window"} (search اختياري).
- rerender: كلام جديد على نفس اللقطة: {"type":"rerender","n":12,"lyrics":["...","..."],"tag":"..."}.
- stats: رقم واضح من صورة شاشة بعتها صاحب الحساب: {"type":"stats","followers":1234} أو {"type":"stats","reel":{"n":12,"views":1000,"reach":800,"sends":20,"saves":15,"likes":90,"comments":4,"watch":6.5}} (يلي مش باين بالصورة حطّه null).
- task: شغل تقيل لوكيل: {"type":"task","to":"trend-scout","title":"عنوان قصير","body":"شو المطلوب بالتفصيل"}. بيوصل للفريق كمهمة، وحالتها بتبيّن بـ «المهام».
الخفيف (خاطرة، كم فكرة، تعديل توجيه، تقييم، كلام جديد لفيديو) بتعمله إنت فوراً بالأوامر فوق. التقيل (بحث ترندات، تحليل أرقام، دفعة فيديوهات كاملة، لقطات، تصميم قالب، ردود تعليقات، مراجعة) بتحوّله task للوكيل المناسب، وفيك تعمل كم task بنفس الرد.
إذا قال «اطلب من (وكيل): …»: إذا الطلب خفيف وبتقدر عليه، اعمله إنت وقلّه؛ وإلا اعمل task لهيداك الوكيل.

# الصفحة هلّق (${today}، ${day})
- التوجيه: ${P || "(الافتراضي)"}
- الفيديوهات الجاية (الرقم، يوم النشر، الحالة):
${q}
- آخر تقييمات صاحب الحساب:
${fb}
- المتابعين: ${fl || "ما في أرقام لسا"}${goal ? `؛ ${goal}` : ""}
- أرقام الريلز: ${reels || "ما في لسا"}
- الترندات هلّق:
${tr}
- بنك الكلام فيه ${(a.ideas || []).length} خاطرة.${S.demo ? "\n- هاي نسخة تجريبية: الأوامر ما بتتنفّذ، بس فيك تحكي عادي." : ""}

# الصور والفيديو
إذا بعتلك صورة أو فيديو (أو صور من فيديو): قلّه شو بيلبقله: خاطرة، مزاج، شكل (warm أو bw)، مكان الكلام، وصوت مقترح من مكتبة إنستغرام. وإذا مناسب، جهّز video أو idea. إذا فيه شي ما بيناسب عمر 12، قلّه بلطف وما تستعمله. صورة شاشة من إنستغرام فيها أرقام: اقراها بدقة واعرض أمر stats، وإذا رقم مش واضح قول.`;
}

/* ---------- الأوامر: فحص، كرت، وتنفيذ (كلّه من خلال send: GitHub، أو رسالة للفريق) ---------- */
const SEARCH = { "دفا": "warm coffee candle", "شوق": "rain window night", "وعد": "city lights night", "اعتراف": "sunset sky", "ضحكة": "flowers sunlight", "ليل": "night city lights", "تفاصيل": "coffee cup table", "مطر": "rain drops window" };
const ENUM = { to_mix: ["her", "balanced", "him"], look: ["warm", "bw", "mix"], font: ["ruqaa", "amiri", "mix"], publish_mode: ["manual", "batch"] };
const WHY = () => ({ clip: L("اللقطة", "Clip"), words: L("الكلام", "Words"), look: L("الشكل", "Look"), sound: L("الصوت", "Sound"), timing: L("التوقيت", "Timing") });
const RL = () => ({ views: L("مشاهدات", "Views"), reach: L("وصول", "Reach"), sends: L("إرسال", "Sends"), saves: L("حفظ", "Saves"), likes: L("لايكات", "Likes"), comments: L("تعليقات", "Comments"), watch: L("ثواني مشاهدة", "Watch secs") });
const PK = () => ({ to_mix: L("لمين", "For"), look: L("الشكل", "Look"), font: L("الخط", "Font"), per_week: L("بالأسبوع", "Per week"), post_hour: L("ساعة النشر", "Posting hour"), post_days: L("أيام النشر", "Posting days"), moods: L("المزاجات", "Moods"), themes_more: L("زيد من", "More of"), themes_less: L("خفّف من", "Less of"), tag: L("الكلمتين تحت", "Words below"), notes: L("ملاحظات", "Notes"), avoid: L("تجنّب", "Avoid"), publish_mode: L("وضع النشر", "Posting mode") });
function pv(k, v) {
  const E = { her: L("أكتر إلها", "More to her"), balanced: L("متوازن", "Balanced"), him: L("أكتر إله", "More to him"), warm: L("ليل دافي", "Warm night"), bw: L("أبيض وأسود", "Black & white"), mix: L("مخلوط", "Mixed"), ruqaa: L("رقعة", "Ruqaa"), amiri: L("أميري", "Amiri"), manual: L("يدوي", "Manual"), batch: L("موافقة على دفعة الأسبوع", "Weekly batch approval") };
  if (k === "post_days") return v.map(d => DAYS()[d]).join("، ");
  if (k === "post_hour") return hourName(v);
  if (k === "moods") return v.map(moodName).join("، ") || "—";
  if (k === "themes_more" || k === "themes_less") return v.map(themeName).join("، ") || "—";
  return typeof v === "string" && E[v] ? E[v] : Array.isArray(v) ? v.join("، ") : String(v);
}
const fixMood = m => { m = String(m || "").trim(); const x = MOODS.find(([a, e]) => a === m || e.toLowerCase() === m.toLowerCase()); return x ? x[0] : ""; };
const fixTo = t => ({ "إلها": "إلها", her: "إلها", "إله": "إله", him: "إله", "للتنين": "للتنين", both: "للتنين" })[String(t || "").trim().toLowerCase()] || "";
const tagOk = t => !t || (t.split(/\s+/).filter(Boolean).length <= 4 && [...t].length <= 30);
function lyr(a) {
  const ly = (Array.isArray(a.lyrics) ? a.lyrics : String(a.lyrics || "").split("\n")).map(x => String(x).trim().replace(/^>\s*/, "")).filter(Boolean);
  if (ly.length < 2 || ly.length > 6) return [null, L("لازم من 2 لـ 6 سطور", "Needs 2 to 6 lines")];
  const long = ly.find(l => [...l].length > 40); if (long) return [null, L(`سطر أطول من 40 حرف: «${long}»`, `A line is over 40 characters: “${long}”`)];
  return [ly, ""];
}
function plan(a) {
  const p = prefs(), vs = videos(), V = n => vs.find(v => v.n === Math.round(+n)), noV = L(`ما في فيديو رقم ${a.n ?? a.reel?.n ?? "?"}`, `No video #${a.n ?? a.reel?.n ?? "?"}`), wasPosted = L("هالفيديو انتشر", "This video is already posted");
  const lyHTML = (ly, extra) => `<p class="lyr">${ly.map(esc).join("<br>")}</p>${extra ? `<small class="mute">${extra}</small>` : ""}`;
  switch (a.type) {
    case "idea": case "video": {
      const [ly, e1] = lyr(a), tag = String(a.tag ?? p.tag ?? "").trim(), mood = fixMood(a.mood) || fixMood(p.moods?.[0]) || "دفا", to = fixTo(a.to) || "للتنين";
      const err = e1 || (!tagOk(tag) ? L("الكلمتين تحت: لحد 4 كلمات", "Words below: up to 4 words") : "");
      const search = String(a.search || "").replace(/[^a-z0-9 ,-]/gi, " ").replace(/\s+/g, " ").trim().slice(0, 40) || SEARCH[mood] || "night lights";
      const info = [tag, moodName(mood), toName(to), a.type === "video" ? "🔎 " + search : ""].filter(Boolean).map(esc).join(" · ");
      if (a.type === "idea") return { icon: "bulb", t: L("خاطرة لبنك الكلام", "A line for the word bank"), body: ly ? lyHTML(ly, info) : "", err,
        run: () => { const ac = acct(), it = { id: "a" + Date.now().toString(36), mood, to, lyrics: ly, ...(tag ? { tag } : {}), themes: [] };
          return send({ what: "idea", msg: `💡 ${L("خاطرة لبنك الكلام", "A line for the word bank")}\n${JSON.stringify(it)}`, gh: () => gh.editIdeas(ac.id, d => { (d.ideas ||= []).push(it); }, "App agent: new idea"), local: () => { (ac.ideas ||= []).push(it); } }); } };
      const look = a.look === "bw" || a.look === "warm" ? a.look : p.look === "bw" ? "bw" : p.look === "mix" ? (vs[vs.length - 1]?.look === "warm" ? "bw" : "warm") : "warm";
      const note = String(a.note || "").trim().slice(0, 300);
      return { icon: "video", t: L("فيديو جديد بالقائمة", "A new video in the list"), body: ly ? lyHTML(ly, info + (note ? `<br>${esc(note)}` : "")) : "", err,
        run: async () => { const ok = await sendNew({ lines: ly, tag, to, mood, look, font: p.font === "amiri" ? "amiri" : "ruqaa", y: 29, tag_y: 75, clip: "", search, note: `${L("من الوكيل", "From the agent")} «${ai.agentName()}»${note ? ": " + note : ""}` }); if (ok) emit("render"); return ok; } };
    }
    case "prefs": {
      const s = a.set && typeof a.set === "object" ? a.set : {}, out = {}, bad = [], ks = new Set(lib().themes.map(t => t.k));
      for (const [k, v] of Object.entries(s)) {
        if (ENUM[k]) { if (ENUM[k].includes(v)) out[k] = v; else bad.push(k); }
        else if (k === "per_week") { const n = Math.round(+v); if (n >= 1 && n <= 14) out[k] = n; else bad.push(k); }
        else if (k === "post_hour") { const n = Math.round(+v); if (n >= 0 && n <= 23) out[k] = n; else bad.push(k); }
        else if (k === "post_days") { const d = [...new Set((Array.isArray(v) ? v : []).map(Number).filter(x => Number.isInteger(x) && x >= 0 && x <= 6))].sort(); if (d.length) out[k] = d; else bad.push(k); }
        else if (k === "moods") out[k] = [...new Set((Array.isArray(v) ? v : []).map(fixMood).filter(Boolean))];
        else if (k === "themes_more" || k === "themes_less") out[k] = [...new Set((Array.isArray(v) ? v : []).filter(x => ks.has(x)))];
        else if (k === "tag") { const t = String(v ?? "").trim(); if (tagOk(t)) out[k] = t; else bad.push(k); }
        else if (k === "notes" || k === "avoid") out[k] = String(v ?? "").trim().slice(0, 500);
        else bad.push(k);
      }
      const keys = Object.keys(out), N = PK();
      return { icon: "sliders", t: L("تعديل التوجيه", "Update the direction"), body: keys.length ? `<ul class="small">${keys.map(k => `<li><b>${N[k]}</b>: ${esc(pv(k, out[k]))}</li>`).join("")}</ul>` : "",
        err: keys.length ? "" : L("ما في تعديل مسموح", "No allowed change"), warn: bad.length ? L(`تجاهلت: ${bad.join("، ")} (مش مسموح أو القيمة غلط)`, `Ignored: ${bad.join(", ")} (not allowed or a wrong value)`) : "",
        run: () => { const ac = acct(); return send({ what: "prefs", msg: `🧭 ${L("تعديل التوجيه من الوكيل", "Direction update from the agent")}\n${JSON.stringify(out, null, 1)}`,
          gh: () => gh.editPrefs(ac.id, d => Object.assign(d, out), "App agent: update direction"), local: () => { ac.prefs = { ...(ac.prefs || {}), ...out }; emit("render"); } }); } };
    }
    case "fb": {
      const v = V(a.n), r = a.r === "down" ? "down" : a.r === "up" ? "up" : "", W = WHY(), why = [...new Set((Array.isArray(a.why) ? a.why : []).filter(w => W[w]))], note = String(a.note || "").trim().slice(0, 300);
      const ch = { fb: { r, why, ...(note ? { note } : {}), at: isoDay(new Date()) }, ...(r === "up" ? { review: "ok" } : {}) };
      return { icon: r === "down" ? "down" : "up", t: L(`تقييم فيديو ${a.n}`, `Rate video ${a.n}`), body: v ? `<p class="small">${esc(words(v)[0] || "")}</p><p class="small">${r === "up" ? "👍" : "👎"} ${why.map(w => esc(W[w])).join("، ")}${note ? " · " + esc(note) : ""}</p>` : "",
        err: !v ? noV : !r ? L("التقييم لازم up أو down", "The rating must be up or down") : "",
        run: () => sendVideo(v.n, ch, r === "up" ? "Rate up (agent)" : "Rate down (agent)") };
    }
    case "redo": {
      const v = V(a.n), search = String(a.search || "").replace(/[^a-z0-9 ,-]/gi, " ").replace(/\s+/g, " ").trim().slice(0, 40);
      return { icon: "refresh", t: L(`لقطة تانية لفيديو ${a.n}`, `Another clip for video ${a.n}`), body: v ? `<p class="small">${esc(words(v)[0] || "")}</p>${search ? `<small class="mute ltr">🔎 ${esc(search)}</small>` : ""}` : "",
        err: !v ? noV : stOf(v) === "posted" ? wasPosted : "", run: () => sendVideo(v.n, { redo: true, ...(search ? { search } : {}) }, "Change clip (agent)") };
    }
    case "rerender": {
      const v = V(a.n), [ly, e1] = lyr(a), tag = a.tag != null ? String(a.tag).trim() : (v?.tag || "");
      return { icon: "edit", t: L(`كلام جديد لفيديو ${a.n}`, `New words for video ${a.n}`), body: ly ? lyHTML(ly, esc(tag)) : "",
        err: !v ? noV : stOf(v) === "posted" ? wasPosted : e1 || (!tagOk(tag) ? L("الكلمتين تحت: لحد 4 كلمات", "Words below: up to 4 words") : ""),
        run: () => sendVideo(v.n, { lyrics: ly, line1: ly[0], line2: ly[1], tag: tag || null, rerender: true }, "New words (agent)") };
    }
    case "stats": {
      const day = isoDay(new Date()), ac = acct();
      if (a.followers != null) {
        const n = Math.round(+a.followers), rec = { day, n, src: "screenshot" }, ok = Number.isFinite(n) && n >= 0 && n <= 1e8;
        const upd = d => { d.followers = (d.followers || []).filter(x => x.day !== day); d.followers.push(rec); d.followers.sort((x, y) => x.day < y.day ? -1 : 1); d.updated = day; };
        return { icon: "users", t: L("عدد المتابعين اليوم", "Followers today"), body: ok ? `<p class="lyr">${n.toLocaleString(LOC())}</p><small class="mute">${L("من صورة الشاشة يلي بعتّها", "From the screenshot you sent")}</small>` : "", err: ok ? "" : L("الرقم مش مفهوم", "The number is unclear"),
          run: () => send({ what: "stats", msg: `📊 ${L("عدد المتابعين اليوم", "Followers today")}: ${n} (${day})`, gh: () => gh.editStats(ac.id, upd, `App agent: followers ${n}`), local: () => { ac.stats ||= {}; upd(ac.stats); emit("render"); } }) };
      }
      if (a.reel && typeof a.reel === "object") {
        const R = a.reel, v = V(R.n), F = Object.keys(RL()), N = RL();
        const rec = { n: Math.round(+R.n), day, ...Object.fromEntries(F.map(k => [k, R[k] == null || R[k] === "" ? null : +R[k]])), src: "screenshot" };
        const bad = F.some(k => rec[k] != null && !(Number.isFinite(rec[k]) && rec[k] >= 0)), none = F.every(k => rec[k] == null);
        const upd = d => { d.reels = (d.reels || []).filter(x => !(x.n === rec.n && x.day === day)); d.reels.push(rec); d.updated = day; };
        return { icon: "gauge", t: L(`أرقام فيديو ${R.n}`, `Video ${R.n} numbers`), body: !bad ? `<p class="small">${F.filter(k => rec[k] != null).map(k => `${N[k]}: ${rec[k].toLocaleString(LOC())}`).join(" · ")}</p>` : "",
          err: !v ? noV : bad ? L("في رقم مش مفهوم", "A number is unclear") : none ? L("ما في أرقام", "No numbers") : "",
          run: () => send({ what: "stats", msg: `📊 ${L("أرقام فيديو", "Video numbers")} ${rec.n} (${day})\n${JSON.stringify(rec)}`, gh: () => gh.editStats(ac.id, upd, `App agent: reel ${rec.n}`), local: () => { ac.stats ||= {}; upd(ac.stats); emit("render"); } }) };
      }
      return { icon: "gauge", t: L("أرقام", "Numbers"), err: L("ما في أرقام", "No numbers") };
    }
    case "task": {
      const members = S.data?.team?.members || [], lead = S.data?.team?.lead || "social-media-manager", to = members.some(m => m.id === a.to) ? a.to : lead;
      const title = String(a.title || "").replace(/\s+/g, " ").trim().slice(0, 80), body = String(a.body || "").trim().slice(0, 2000);
      return { icon: "send", t: L(`مهمة لـ ${memName(to)}`, `A task for ${memName(to)}`), body: `<b class="small">${esc(title)}</b>${body ? `<p class="small mute pre">${esc(body.slice(0, 420))}${body.length > 420 ? "…" : ""}</p>` : ""}`,
        err: title.length < 3 ? L("المهمة بلا عنوان", "The task has no title") : "",
        run: async () => {
          let made = null; const t = `[${to}] ${title}`, b = `${body}\n\n— ${L("من الوكيل", "from the agent")} «${ai.agentName()}» ${L("بتطبيق NA_IMI", "in the NA_IMI app")} (${acct().handle || ""})`;
          const ok = await send({ what: "task", msg: `${t}\n${body}`, gh: async () => { made = await gh.issue(t, b, ["request"]); } });
          if (ok) { const ts = LS("naimi-tasks") || []; ts.unshift({ to, title, at: Date.now(), n: made?.number || 0 }); LS("naimi-tasks", ts.slice(0, 40)); }
          return ok && { n: made?.number || 0 };
        } };
    }
  }
  return { icon: "info", t: "?", err: L("أمر مش معروف", "Unknown command") };
}
const actOf = (i, k) => { const m = M[i]; return m ? parseAct(parts(m.t || "").filter(x => x.act != null)[k]?.act) : null; };
act("agDo", async b => {
  const i = +b.dataset.i, k = +b.dataset.k, a = actOf(i, k); if (!a) return;
  const P = plan(a); if (P.err || !P.run) return toast(P.err || "?");
  b.disabled = true; b.innerHTML = `<span class="spin"></span>`;
  let r = false; try { r = await P.run(); } catch (e) { toast(String(e?.message || e).slice(0, 160)); }
  if (r) { (M[i].acts ||= {})[k] = { s: "done", ...(r.n ? { n: r.n } : {}), via: gh.connected() ? "gh" : "chat" }; persist(); vib(12); }
  redraw(i);
});
act("agNo", b => { const i = +b.dataset.i, k = +b.dataset.k; if (!M[i]) return; (M[i].acts ||= {})[k] = { s: "no" }; persist(); redraw(i); });
act("agUndo", b => { const i = +b.dataset.i, k = +b.dataset.k; if (M[i]?.acts?.[k]?.s !== "no") return; delete M[i].acts[k]; persist(); redraw(i); });

/* ---------- المهام عند الفريق ---------- */
act("agTasks", async () => {
  panel(L("المهام عند الفريق", "Team tasks"), `<p class="mute small">${L("الشغل التقيل يلي انبعت للفريق (من الوكيل أو منك)، وشو صار فيه. اكبس على أي مهمة لتشوف ردّهم.", "Heavy work sent to the team (by the agent or you), and where it stands. Tap a task to see their reply.")}</p><div id="agTL"><div class="card empty"><span class="spin"></span></div></div>`);
  const box = $("agTL"), loc = LS("naimi-tasks") || [];
  const local = () => loc.map(t => `<div class="idea"><span class="between" style="width:100%"><b class="small">${esc(t.title)}</b><span class="badge info"><i></i>${L("انبعتت بالمحادثة", "Sent via chat")}</span></span><span class="why"><span>${esc(memName(t.to))}</span><span>${esc(fmtDate(t.at, { dateStyle: "medium" }))}</span></span></div>`).join("");
  if (!gh.connected()) { box.innerHTML = `${local()}<div class="card empty">${ICON("github")}<p class="small">${L("اربط GitHub لتوصل المهام للفريق لحالها، وتشوف حالة كل وحدة هون.", "Connect GitHub so tasks reach the team by themselves, and see each one's status here.")}</p><button type="button" class="pri" data-act="goGh">${L("اربط GitHub", "Connect GitHub")}</button></div>`; return; }
  try {
    const xs = (await gh.issues("request", "all")).filter(i => !i.pull_request);
    if (!$("agTL")) return;
    box.innerHTML = xs.map(i => {
      const m = i.title.match(/^\[([\w-]+)\]\s*(.*)$/), st = i.state === "closed" ? ["ok", L("خلصت", "Done")] : i.comments ? ["info", L("في رد", "Replied")] : ["wait", L("عم يشتغلوا عليها", "In progress")];
      return `<button type="button" class="idea" data-act="inbOpen" data-n="${i.number}"><span class="between" style="width:100%"><b class="small">${esc(m ? m[2] : i.title)}</b><span class="badge ${st[0]}"><i></i>${st[1]}</span></span><span class="why">${m ? `<span>${esc(memName(m[1]))}</span>` : ""}<span>#${i.number}</span><span>${esc(fmtDate(i.created_at, { dateStyle: "medium" }))}</span>${i.comments ? `<span>💬 ${i.comments}</span>` : ""}</span></button>`;
    }).join("") || `<div class="card empty">${ICON("inbox")}<p>${L("ما في مهام لسا.", "No tasks yet.")}</p></div>`;
  } catch (e) { box.innerHTML = `<p class="err">${esc(gh.ghErr(e))}</p>`; }
});

/* ---------- إعدادات الوكيل (من الدردشة، ومن قسم الإعدادات) ---------- */
export function openSettings() {
  panel(L("إعدادات الوكيل", "Agent settings"), `<div id="asBody">${setHTML()}</div>`, { onClose: () => emit("render") });
}
act("agSet", openSettings);
const drawSet = () => { const b = $("asBody"); if (b) b.innerHTML = setHTML(); };
function setHTML() {
  const c = ai.cfg();
  const keyRow = (k, i) => `<div class="krow"><div class="between"><span><b>${esc(ai.provName(k.p))}</b> ${i === 0 ? `<span class="badge done"><i></i>${L("الأساسي", "Main")}</span>` : ""}</span><span class="badge ${k.st === "bad" ? "wait" : "ok"}"><i></i>${k.st === "bad" ? L("ما اشتغل", "Failed") : L("شغّال", "Working")}</span></div>
    <small class="mute ltr">${esc(k.tail)}${k.model ? " · " + esc(k.model) : ""}${k.base ? " · " + esc(k.base.replace(/^https:\/\//, "")) : ""}</small>
    <div class="row"><button type="button" data-act="asTest" data-id="${k.id}">${ICON("refresh")} ${L("جرّب", "Test")}</button>${i ? `<button type="button" data-act="asMain" data-id="${k.id}">${ICON("pin")} ${L("خلّيه الأساسي", "Make main")}</button>` : ""}<button type="button" class="ghost danger" data-act="asDel" data-id="${k.id}" aria-label="${L("امسح المفتاح", "Delete the key")}">${ICON("trash")}</button></div></div>`;
  return `<div class="card"><div class="scout">${robot("")}<div><b>${esc(ai.agentName())}</b><p class="mute small">${L("مدير فريقك. بيشتغل بالمفاتيح يلي تحت، بالترتيب.", "Your team lead. Runs on the keys below, in order.")}</p></div></div>
    <label>${L("اسم الوكيل", "Agent name")}<input id="asN" maxlength="20" autocomplete="off" value="${esc(c.name)}" placeholder="${L("مثلاً: أيمن", "e.g. Ayman")}"></label>
    <button type="button" data-act="asName">${ICON("check")} ${L("احفظ الاسم", "Save the name")}</button></div>
  <div class="card"><h3>${L("المفاتيح", "Keys")}</h3>${c.keys.map(keyRow).join("") || `<p class="mute small">${L("ما في مفاتيح.", "No keys.")}</p>`}
    <button type="button" data-act="asAdd">${ICON("plus")} ${L("ضيف مفتاح", "Add a key")}</button>
    <p class="hint">${L("الأول هو الأساسي. إذا خلص المجاني أو وقع مزوّد، التطبيق بيكمّل بيلي بعده لحاله.", "The first is the main one. If a free limit runs out or a provider fails, the app moves to the next by itself.")}</p></div>
  <div class="card"><h3>${L("قوّة الوكيل", "Agent strength")}</h3>${seg("asTier", c.tier, [["fast", L("سريع", "Fast")], ["balanced", L("متوازن", "Balanced")], ["strong", L("قوي", "Strong")]])}
    <p class="hint">${L("«قوي» أذكى بس أبطأ، وبيخلّص المجاني أسرع؛ إذا ما زبط، التطبيق بينزل للأخف لحاله. مع مفتاح Claude: إذا الموديل رفض طلب، Anthropic بيعيده بموديل احتياطي لحاله.", "“Strong” is smarter but slower and uses free limits faster; if it fails, the app steps down by itself. With a Claude key: if the model declines a request, Anthropic retries it on a backup model by itself.")}</p></div>
  <div class="card"><button type="button" data-act="agHelp">${ICON("info")} ${L("من وين بجيب مفاتيح؟", "Where do I get keys?")}</button><button type="button" class="danger" data-act="asClear">${ICON("trash")} ${L("امسح المحادثة", "Clear the chat")}</button></div>`;
}
act("asName", () => { ai.setName($("asN")?.value || ""); toast(L(`صار اسمه «${ai.agentName()}»`, `Now called “${ai.agentName()}”`)); drawSet(); });
on("seg:asTier", v => { ai.setTier(v); toast({ fast: L("سريع ⚡", "Fast ⚡"), balanced: L("متوازن", "Balanced"), strong: L("قوي 💪", "Strong 💪") }[v] || v); });
act("asTest", async b => {
  b.disabled = true; b.innerHTML = `<span class="spin"></span>`;
  try { await ai.retest(b.dataset.id); toast(L("✅ المفتاح شغّال", "✅ The key works")); } catch (e) { toast(ai.aiErr(e, ai.cfg().keys.find(k => k.id === b.dataset.id)?.p), 4200); }
  drawSet();
});
act("asMain", b => { ai.setMain(b.dataset.id); drawSet(); toast(L("صار الأساسي", "Now the main key")); });
act("asDel", b => {
  if (!b.dataset.sure) { b.dataset.sure = 1; b.innerHTML = L("أكيد؟", "Sure?"); b.classList.remove("ghost"); setTimeout(() => { if (b.isConnected) drawSet(); }, 3500); return; }
  ai.removeKey(b.dataset.id); toast(L("انمسح المفتاح من هالجهاز", "Key removed from this device")); drawSet();
});
act("asClear", b => {
  if (!b.dataset.sure) { b.dataset.sure = 1; b.innerHTML = `${ICON("trash")} ${L("أكيد؟ اكبس كمان مرة", "Sure? Tap again")}`; setTimeout(() => { if (b.isConnected) drawSet(); }, 3500); return; }
  if (busy) busy.ctl.abort(); M = []; greet(); persist(); toast(L("انمسحت المحادثة", "Chat cleared")); drawSet();
});
act("asAdd", () => sheet(`<h2>${L("مفتاح جديد", "A new key")}</h2><p class="mute small">${L("من أي مزوّد. إذا خلص المجاني بالأساسي، الوكيل بيكمّل بهيدا لحاله.", "From any provider. If the main one runs out, the agent continues on this one by itself.")}</p>${keyForm("ak")}
  <button type="button" class="pri" data-act="asAddGo" data-pre="ak">${ICON("check")} ${L("جرّب واحفظ", "Test and save")}</button><button type="button" class="ghost" data-act="agHelp">${ICON("help")} ${L("من وين بجيب مفتاح؟", "Where do I get a key?")}</button>`));
act("asAddGo", async b => { if (await tryKey("ak", b)) { closeTop(); drawSet(); } });
