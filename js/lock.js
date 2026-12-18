// القفل: كلمة سر + بصمة. الزوار بيشوفوا data/demo.json، والحقيقي بـ data/vault.json مقفول (AES-GCM)، ومفتاحه بيطلع من كلمة السر.
// البصمة (WebAuthn): إذا الجهاز بيدعم PRF، البصمة نفسها بتفك المفتاح؛ وإلا المفتاح بينحفظ بالجهاز (غير قابل للتصدير) وما بينستعمل إلا بعد البصمة.
import { $, S, L, LS, ICON, esc, sheet, closeTop, toast, vib, emit, SET } from "./core.js";

const enc = new TextEncoder();
export const b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const b64e = u => { const a = new Uint8Array(u); let s = ""; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000)); return btoa(s); };
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const PRF_SALT = enc.encode("na-imi-prf-v1");
let VAULT = null, KEYBITS = null;
export const hasKey = () => !!KEYBITS;
export const unlockRec = () => { const r = LS("naimi-bio"); return r && r.mode !== "uv" ? r : null; };
export const canBio = async () => { try { return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; } };
export const aesKey = (raw, use) => crypto.subtle.importKey("raw", raw, "AES-GCM", false, use);

export async function getVault() { if (VAULT) return VAULT; try { const r = await fetch("data/vault.json", { cache: "no-cache" }); if (r.ok) VAULT = await r.json(); } catch {} return VAULT; }
export function resetVault() { VAULT = null; }
async function decryptWith(key) { const v = await getVault(); const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64d(v.iv) }, key, b64d(v.ct)); return JSON.parse(new TextDecoder().decode(pt)); }
async function passUnlock(p) {
  const v = await getVault(); const base = await crypto.subtle.importKey("raw", enc.encode(p), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: b64d(v.salt), iterations: v.iter }, base, 256));
  const d = await decryptWith(await aesKey(bits, ["decrypt"])); KEYBITS = bits; return d;
}
const idb = (mode, fn) => new Promise((ok, no) => {
  const q = indexedDB.open("naimi", 1); q.onupgradeneeded = () => q.result.createObjectStore("k"); q.onerror = () => no(q.error);
  q.onsuccess = () => { const t = q.result.transaction("k", mode), r = fn(t.objectStore("k")); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); };
});
async function assertBio(rec, prf) {
  const a = await navigator.credentials.get({ publicKey: { challenge: rnd(32), allowCredentials: [{ type: "public-key", id: b64d(rec.id), transports: ["internal", "hybrid"] }], userVerification: "required", timeout: 60000, ...(prf ? { extensions: { prf: { eval: { first: PRF_SALT } } } } : {}) } });
  return a.getClientExtensionResults?.()?.prf?.results?.first || null;
}
const credOpts = ext => ({ publicKey: { challenge: rnd(32), rp: { name: "NA_IMI" }, user: { id: rnd(16), name: "na_imi_1", displayName: "NA_IMI" },
  pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }], authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "preferred" }, timeout: 60000, ...(ext ? { extensions: ext } : {}) } });
export async function enrollUV() { const cred = await navigator.credentials.create(credOpts()); const rec = { id: b64e(cred.rawId), mode: "uv" }; LS("naimi-bio", rec); return rec; }
async function enrollBio() {
  const cred = await navigator.credentials.create(credOpts({ prf: { eval: { first: PRF_SALT } } }));
  const rec = { id: b64e(cred.rawId) }, ext = cred.getClientExtensionResults?.() || {};
  let prf = ext.prf?.results?.first || null;
  if (!prf && ext.prf?.enabled) prf = await assertBio(rec, true).catch(() => null);
  if (prf) { const iv = rnd(12); rec.mode = "prf"; rec.iv = b64e(iv); rec.w = b64e(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(prf, ["encrypt"]), KEYBITS)); }
  else { const k = await aesKey(KEYBITS, ["decrypt"]); await idb("readwrite", s => s.put(k, "vault")); rec.mode = "local"; }
  LS("naimi-bio", rec); return rec;
}
async function bioUnlock() {
  const rec = unlockRec(); const prf = await assertBio(rec, rec.mode === "prf");
  if (rec.mode === "prf") {
    if (!prf) throw new Error("noprf");
    KEYBITS = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64d(rec.iv) }, await aesKey(prf, ["decrypt"]), b64d(rec.w)));
    return decryptWith(await aesKey(KEYBITS, ["decrypt"]));
  }
  const k = await idb("readonly", s => s.get("vault")); if (!k) throw new Error("nokey"); return decryptWith(k);
}
// بيجيب آخر نسخة من المعلومات الحقيقية بدون ما يسأل من جديد (التطبيق مفتوح أصلاً بهالجلسة)
export async function refreshReal() {
  resetVault(); const v = await getVault(); if (!v) return null;
  if (KEYBITS) return decryptWith(await aesKey(KEYBITS, ["decrypt"]));
  if (unlockRec()?.mode === "local") { const k = await idb("readonly", s => s.get("vault")); if (k) return decryptWith(k); }
  return null;
}
export function forgetBio() { LS("naimi-bio", null); return idb("readwrite", s => s.delete("vault")).catch(() => {}); }

/* الملفات المشفّرة (الفيديوهات v/*.bin وأغلفتها): منفكّها هون ومنشغّلها من الذاكرة */
const BLOBS = {};
export async function mediaURL(url, k, iv, type) {
  if (!url) return "";
  if (!k) return url;
  if (BLOBS[url]) return BLOBS[url];
  return BLOBS[url] = (async () => {
    const r = await fetch(url); if (!r.ok) throw new Error("fetch");
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64d(iv) }, await aesKey(b64d(k), ["decrypt"]), await r.arrayBuffer());
    return BLOBS[url] = URL.createObjectURL(new Blob([pt], { type }));
  })().catch(e => { delete BLOBS[url]; throw e; });
}
export const posterURL = v => v.poster ? mediaURL(v.poster, v.pk, v.pi, "image/jpeg") : Promise.resolve("");
export const videoURL = v => /^(https:\/\/|v\/)/.test(v.output || "") ? mediaURL(v.output, v.vk, v.vi, "video/mp4") : Promise.resolve("");
export function clearBlobs() { for (const k in BLOBS) { const u = BLOBS[k]; if (typeof u === "string") URL.revokeObjectURL(u); delete BLOBS[k]; } }

/* ---------- الشاشات ---------- */
let pending = null;   // وعد التحقق المفتوح هلّق
const settle = d => { const f = pending; pending = null; f?.(d); };

// بيفتح شاشة التحقق وبيرجّع البيانات الحقيقية، أو null إذا انسكّرت.
export function auth(title, why) {
  return new Promise(async res => {
    settle(null); pending = res;
    const onClose = () => settle(null);
    if (S.open) {   // القفل مش مفعّل: البصمة بس للتأكيد (موافقات النشر)
      const rec = LS("naimi-bio"), bio = await canBio();
      sheet(`<div class="vault">${bio ? `<button type="button" class="bigc" id="bioGo" aria-label="${L("أكّد بالبصمة", "Confirm with fingerprint")}">${ICON("fp")}</button>` : `<span class="bigc">${ICON("fp")}</span>`}<h2>${esc(title)}</h2><p class="mute small">${esc(why)}</p>
        ${bio ? `<p class="mute small">${rec ? L("حط إصبعك لتأكّد.", "Touch the sensor to confirm.") : L("أول مرة: بتتفعّل البصمة على هالجهاز وبتأكّد بنفس الوقت.", "First time: this sets up the fingerprint on this device and confirms.")}</p>` : `<button type="button" class="pri full" id="okGo">${L("تأكيد", "Confirm")}</button>`}<p class="err small" id="aerr" role="alert"></p></div>`, { onClose });
      const fin = () => { settle(S.data); closeTop(); };
      if ($("okGo")) $("okGo").onclick = fin;
      if ($("bioGo")) $("bioGo").onclick = async () => {
        $("aerr").textContent = "";
        try { rec ? await assertBio(rec, false) : await enrollUV(); fin(); }
        catch (e) { if (rec && e.name !== "NotAllowedError") LS("naimi-bio", null); $("aerr").textContent = L("ما تأكّدت البصمة. جرّب كمان مرة.", "Fingerprint not confirmed. Try again."); }
      };
      return;
    }
    const v = await getVault(), rec = unlockRec();
    if (!v) { sheet(`<div class="vault"><span class="bigc">${ICON("lock")}</span><h2>${L("النسخة الحقيقية لسا مش منزّلة", "The real copy isn't published yet")}</h2><p class="mute small">${L("لازم تنحط كلمة السر بإعدادات GitHub (سر اسمه APP_PASS)، وبعدها بتنزل المعلومات هون مقفولة. إذا ما في نت، جرّب لما يرجع.", "Set the APP_PASS secret on GitHub first. If you're offline, try again when you're back online.")}</p></div>`, { onClose }); return; }
    sheet(`<div class="vault">${rec ? `<button type="button" class="bigc" id="bioGo" aria-label="${L("افتح بالبصمة", "Open with fingerprint")}">${ICON("fp")}</button>` : `<span class="bigc">${ICON("lock")}</span>`}
      <h2>${esc(title)}</h2><p class="mute small">${esc(why)}</p>${rec ? `<div class="or">${L("أو بكلمة السر", "or with the password")}</div>` : ""}
      <form id="pwf"><div class="row"><input class="grow" type="password" id="pw" placeholder="${L("كلمة السر", "Password")}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" dir="ltr" aria-label="${L("كلمة السر", "Password")}" required><button type="button" id="pwShow" aria-pressed="false">${L("أظهر", "Show")}</button></div><button type="submit" class="pri full" id="pwb">${L("افتح", "Open")}</button></form>
      <p class="err small" id="aerr" role="alert"></p></div>`, { onClose });
    const fin = d => { settle(d); closeTop(); };
    $("pwf").onsubmit = async e => {
      e.preventDefault(); const b = $("pwb"); $("aerr").textContent = ""; b.disabled = true; b.textContent = L("عم يفتح…", "Opening…");
      // كلمة السر أحرف وأرقام بس: الفراغ والسطر الجديد من النسخ واللصق بينشالوا
      try { fin(await passUnlock($("pw").value.replace(/\s+/g, ""))); }
      catch (err) {
        $("aerr").textContent = err?.name === "OperationError" ? L("كلمة السر غلط. اكبس «أظهر» وتأكد من الأحرف الكبيرة والصغيرة.", "Wrong password. Tap Show and check upper and lower case.") : L("ما قدرت جيب المعلومات المقفولة. تأكد من النت وجرّب كمان مرة.", "Couldn't load the locked data. Check your connection and try again.");
        $("pw").select(); vib([30, 40, 30]);
      } finally { b.disabled = false; b.textContent = L("افتح", "Open"); }
    };
    $("pwShow").onclick = () => { const i = $("pw"), on = i.type === "password"; i.type = on ? "text" : "password"; $("pwShow").textContent = on ? L("خبّي", "Hide") : L("أظهر", "Show"); $("pwShow").setAttribute("aria-pressed", on); };
    if (rec) $("bioGo").onclick = async () => {
      $("aerr").textContent = "";
      try { fin(await bioUnlock()); }
      catch (e) {
        if (e.name === "NotAllowedError") $("aerr").textContent = L("انلغت البصمة. جرّب كمان مرة أو استعمل كلمة السر.", "Cancelled. Try again or use the password.");
        else { await forgetBio(); $("aerr").textContent = L("البصمة ما عادت تفتح (يمكن تغيّرت كلمة السر). افتح بكلمة السر وفعّلها من جديد.", "The fingerprint no longer opens it (the password may have changed). Use the password and set it up again."); $("bioGo").disabled = true; }
      }
    };
  });
}

export async function setupBio() {
  if (!KEYBITS) { toast(L("افتح بكلمة السر أول", "Open with the password first")); return false; }
  try { await enrollBio(); vib(15); toast(L("تفعّلت البصمة ✅", "Fingerprint on ✅")); emit("lock"); return true; }
  catch (e) { toast(e.name === "NotAllowedError" ? L("انلغى التفعيل", "Cancelled") : L("ما زبط تفعيل البصمة", "Couldn't set up the fingerprint")); return false; }
}

// بيفتح النسخة الحقيقية (من زر القفل أو أي زر "افتح")
export async function unlock() {
  if (!S.demo) return true;
  const d = await auth(L("افتح النسخة الحقيقية", "Open the real copy"), L("ببصمة إصبعك أو بكلمة السر.", "With your fingerprint or the password."));
  if (!d) return false;
  emit("data", d); vib(15); toast(L("انفتحت ✅", "Unlocked ✅"));
  if (!unlockRec() && KEYBITS && await canBio() && !LS("naimi-bio-asked")) {
    LS("naimi-bio-asked", 1);
    sheet(`<div class="vault"><span class="bigc">${ICON("fp")}</span><h2>${L("بدك تفتح بالبصمة؟", "Open with your fingerprint?")}</h2><p class="mute small">${L("المرة الجاية بتفتح ببصمة إصبعك بدل كلمة السر، على هالجهاز بس.", "Next time, open with your fingerprint instead of the password — on this device only.")}</p></div><button type="button" class="pri" id="bioOn">${L("فعّل البصمة", "Turn on")}</button><button type="button" data-close="1">${L("مش هلّق", "Not now")}</button>`);
    $("bioOn").onclick = async () => { if (await setupBio()) closeTop(); };
  }
  return true;
}
export function lockNow(msg) { KEYBITS = null; clearBlobs(); emit("lock-now"); if (msg) toast(msg); }

// شاشة زر القفل بالراس
export async function lockSheet() {
  if (S.demo && !S.open) return unlock();
  const rec = S.open ? LS("naimi-bio") : unlockRec(), bio = await canBio();
  const bioRow = bio ? (rec ? `<p class="okline small">✅ ${L("البصمة مفعّلة على هالجهاز", "Fingerprint is on for this device")}</p><button type="button" id="bioOff">${L("إلغاء البصمة على هالجهاز", "Remove fingerprint on this device")}</button>` : `<button type="button" class="pri" id="bioOn">${ICON("fp")} ${L("فعّل البصمة", "Turn on fingerprint")}</button>`) : `<p class="mute small">${L("هالجهاز ما بيدعم البصمة من المتصفح، فبتضل كلمة السر.", "This device doesn't support fingerprint in the browser, so the password stays.")}</p>`;
  if (S.open) sheet(`<div class="vault"><span class="bigc">${ICON("unlock")}</span><h2>${L("القفل مش مفعّل", "The lock is off")}</h2><p class="mute small">${L("المعلومات بتبين لأي حدا معه الرابط. لتقفلها: حط كلمة سر بإعدادات GitHub كسر اسمه APP_PASS.", "Anyone with the link can see the data. To lock it, add an APP_PASS secret on GitHub.")}</p></div>${bioRow}`);
  else sheet(`<div class="vault"><span class="bigc">${ICON("unlock")}</span><h2>${L("النسخة الحقيقية مفتوحة", "The real copy is open")}</h2><p class="mute small">${L(`بتنقفل لحالها إذا تركت التطبيق بالخلفية أكتر من ${Math.round(SET.autolock / 60)} دقيقة.`, `It locks itself after ${Math.round(SET.autolock / 60)} min in the background.`)}</p></div>${bioRow}<button type="button" id="lockGo">${ICON("lock")} ${L("اقفل هلّق", "Lock now")}</button>`);
  if ($("lockGo")) $("lockGo").onclick = () => { closeTop(); lockNow(L("انقفلت", "Locked")); };
  if ($("bioOff")) $("bioOff").onclick = async () => { await forgetBio(); toast(L("انلغت البصمة", "Fingerprint removed")); emit("lock"); closeTop(); };
  if ($("bioOn")) $("bioOn").onclick = async () => {
    if (S.open) { try { await enrollUV(); toast(L("تفعّلت البصمة ✅", "Fingerprint on ✅")); emit("lock"); closeTop(); } catch (e) { toast(e.name === "NotAllowedError" ? L("انلغى التفعيل", "Cancelled") : L("ما زبط تفعيل البصمة", "Couldn't set it up")); } }
    else if (await setupBio()) closeTop();
  };
}
