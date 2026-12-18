// الإعدادات: الحساب والمزامنة، الأمان، المظهر، الخط، اللغة، التذكير، النسخة الاحتياطية، المساعدة، وحول التطبيق
import { $, S, SET, L, esc, ICON, act, on, emit, setSetting, acct, LS, sheet, panel, closeTop, toast, copy, download, seg, segVal, swt, fmtDate, vib, DEFAULTS } from "./core.js";
import { THEMES, themeLabel, applyTheme, UI_FONTS, CAL_FONTS, applyFonts } from "./fx.js";
import { lockSheet, unlockRec, canBio, lockNow, unlock } from "./lock.js";
import { row, send } from "./ui.js";
import * as gh from "./gh.js";
import * as ai from "./llm.js";

export const VERSION = "2.2";
const GUIDE = "https://claude.ai/artifact/McCBCkNqdESait7oUH5XGu";

export function render(el) {
  const g = gh.ghInfo(), state = S.open ? L("مفتوحة (القفل مش مفعّل)", "Open (lock off)") : S.demo ? L("نسخة تجريبية · مقفولة", "Demo · locked") : L("النسخة الحقيقية مفتوحة", "Real copy unlocked");
  const fontName = (UI_FONTS.find(f => f.k === SET.ui)?.n) || L("خط الجهاز", "Device font");
  el.innerHTML = `<div class="big-title"><span class="cal">${L("الإعدادات", "Settings")}</span><h1>${L("كل شي بمكانه", "Everything in its place")}</h1></div>
  <div class="card prof"><img src="icons/icon-192.png" alt=""><div><b>NA_IMI</b><p class="mute small ltr">${esc(acct().handle || "")}</p><p class="tiny"><span class="badge ${S.demo && !S.open ? "wait" : "ok"}"><i></i>${state}</span></p></div></div>

  <div class="group"><h3>${L("الوكيل", "The agent")}</h3><div class="list">
    ${row({ icon: "bot", t: esc(ai.agentName()), s: ai.hasKey() ? L(`${ai.cfg().keys.length} مفتاح · ${({ fast: "سريع", balanced: "متوازن", strong: "قوي" })[ai.cfg().tier] || ""} · الاسم والمفاتيح`, `${ai.cfg().keys.length} key(s) · ${({ fast: "Fast", balanced: "Balanced", strong: "Strong" })[ai.cfg().tier] || ""} · name and keys`) : L("ضيف مفتاح ذكاء اصطناعي ليشتغل، وسمّيه", "Add an AI key to start, and name it"), val: ai.hasKey() ? `<span class="badge ok"><i></i>${L("شغّال", "On")}</span>` : "", act: "agSet" })}
  </div></div>

  <div class="group"><h3>${L("الحساب والمزامنة", "Account & sync")}</h3><div class="list">
    ${row({ icon: "github", t: L("الربط مع GitHub", "GitHub connection"), s: g ? L(`مربوط${g.login ? " كـ " + esc(g.login) : ""}: طلباتك بتوصل للفريق لحالها`, `Connected${g.login ? " as " + esc(g.login) : ""}: requests reach the team by themselves`) : L("اربط لتوصل طلباتك وتقييماتك للفريق مباشرة", "Connect so requests and ratings reach the team directly"), val: g ? `<span class="badge ok"><i></i>${L("مربوط", "On")}</span>` : "", act: "sGh" })}
    ${row({ icon: "sync", t: L("المزامنة", "Sync"), s: S.data?.built ? L(`آخر تحديث من الفريق: ${esc(fmtDate(S.data.built))}`, `Last team update: ${esc(fmtDate(S.data.built))}`) : L("المعلومات بتتحدّث كل ما تفتح التطبيق", "Data refreshes whenever you open the app"), val: L("حدّث", "Refresh"), act: "sSync", chev: false })}
    ${row({ icon: "cloud", t: L("نسخة احتياطية", "Backup"), s: L("صدّر أو رجّع إعداداتك ومفضّلتك ومسوداتك", "Export or restore settings, favorites and drafts"), act: "sBackup" })}
  </div></div>

  <div class="group"><h3>${L("الأمان", "Security")}</h3><div class="list">
    ${row({ icon: "fp", t: L("القفل والبصمة", "Lock & fingerprint"), s: (S.open ? LS("naimi-bio") : unlockRec()) ? L("البصمة مفعّلة على هالجهاز", "Fingerprint is on for this device") : L("افتح بكلمة السر أو فعّل البصمة", "Open with the password or turn on fingerprint"), act: "sLock" })}
    <label><span class="li">${ICON("lock")}</span><span><b>${L("القفل التلقائي", "Auto-lock")}</b><small>${L("بعد قديش بالخلفية بتنقفل", "Lock after this long in the background")}</small></span><select id="sAuto" data-chg="sAuto" style="width:auto;min-height:2.4rem;padding:.3rem .6rem">${[[60, L("دقيقة", "1 min")], [120, L("دقيقتين", "2 min")], [300, L("5 دقايق", "5 min")], [900, L("ربع ساعة", "15 min")]].map(([v, l]) => `<option value="${v}" ${SET.autolock === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
    ${!S.demo && !S.open ? row({ icon: "lock", t: L("اقفل هلّق", "Lock now"), act: "sLockNow", chev: false }) : ""}
    ${row({ icon: "shield", t: L("تغيير كلمة السر", "Change the password"), s: L("الدليل خطوة بخطوة (من إعدادات GitHub)", "Step-by-step guide (from GitHub settings)"), act: "sPass" })}
  </div></div>

  <div class="group"><h3>${L("المظهر", "Appearance")}</h3><div class="list">
    ${row({ icon: "palette", t: L("الثيم", "Theme"), val: esc(themeLabel(SET.theme)), act: "sTheme" })}
    <label><span class="li">${ICON("sparkle")}</span><span><b>${L("حركة الخلفية", "Background motion")}</b><small>${L("طفّيها لتوفّر بطارية", "Turn off to save battery")}</small></span>${swt("sMotion", SET.motion, 'data-chg="sMotion"')}</label>
  </div></div>

  <div class="group"><h3>${L("الخط والكتابة", "Font & text")}</h3><div class="list">
    ${row({ icon: "type", t: L("خط التطبيق", "App font"), val: esc(fontName), act: "sFont" })}
    <div class="item"><span class="li">${ICON("edit")}</span><span><b>${L("خط الخواطر", "Lyrics font")}</b><small>${L("بالمعاينات بس، والفيديو حسب اختيارك لكل واحد", "In previews; each video uses its own choice")}</small></span><span>${seg("sCal", SET.cal, CAL_FONTS.map(f => [f.k, L(f.ar, f.en)]))}</span></div>
    <label><span class="li">${ICON("type")}</span><span><b>${L("حجم الكتابة", "Text size")}</b><input type="range" id="sSize" min="0.9" max="1.25" step="0.05" value="${SET.size}" data-chg="sSize"></span><span class="val">${Math.round(SET.size * 100)}%</span></label>
  </div></div>

  <div class="group"><h3>${L("اللغة", "Language")}</h3><div class="list"><div class="item"><span class="li">${ICON("globe")}</span><span><b>${L("لغة التطبيق", "App language")}</b><small>${L("الفيديوهات والكلام بيضلّوا بالعربي", "Videos and lyrics stay in Arabic")}</small></span><span>${seg("sLang", SET.lang, [["ar", "العربية"], ["en", "English"]])}</span></div></div></div>

  <div class="group"><h3>${L("التذكير", "Reminders")}</h3><div class="list">
    ${row({ icon: "cal", t: L("مواعيد النشر بالتقويم", "Posting times in your calendar"), s: L("تذكير قبل ربع ساعة من كل موعد", "A reminder 15 minutes before each slot"), act: "ics" })}
  </div></div>

  <div class="group"><h3>${L("المساعدة والدعم", "Help & support")}</h3><div class="list">
    ${row({ icon: "help", t: L("أسئلة شائعة", "FAQ"), act: "sFaq" })}
    ${row({ icon: "bug", t: L("بلّغ عن مشكلة", "Report a problem"), act: "sBug" })}
    ${row({ icon: "bulb", t: L("اقترح فكرة", "Suggest an idea"), act: "sIdea" })}
    ${row({ icon: "inbox", t: L("طلباتي وردود الفريق", "My requests & replies"), act: "t-inbox" })}
    ${row({ icon: "star", t: L("شو الجديد", "What's new"), val: `<span class="pill">v${VERSION}</span>`, act: "sNews" })}
  </div></div>

  <div class="group"><h3>${L("حول التطبيق", "About")}</h3><div class="list">
    ${row({ icon: "info", t: L("النسخة", "Version"), val: `<span class="ver">v${VERSION} · ${esc(S.data?.build || "")}</span>`, act: "sUpdate", s: L("اضغط لتدوّر على تحديث", "Tap to check for updates"), chev: false })}
    ${row({ icon: "shield", t: L("الخصوصية", "Privacy"), act: "sPrivacy" })}
    ${row({ icon: "copy", t: L("التراخيص والمصادر", "Licenses & sources"), act: "sLic" })}
    ${row({ icon: "trash", t: L("امسح الكاش", "Clear cache"), s: L("إذا شي ما عم يتحدّث", "If something won't update"), act: "sCache", chev: false })}
    ${row({ icon: "refresh", t: L("إعادة ضبط التطبيق", "Reset the app"), s: L("بترجع كل الإعدادات لأولها على هالجهاز", "Restores all settings on this device"), act: "sReset", chev: false })}
  </div></div>
  <p class="tiny mute" style="text-align:center">NA_IMI · ${L("صُنع للصفحة بحب", "Made for the page with love")} ♡</p>`;
}

/* ---------- اللغة والمظهر والخط ---------- */
on("seg:sLang", v => { setSetting("lang", v); emit("relang"); });
on("seg:sCal", v => { setSetting("cal", v); applyFonts(); });
act("sMotion", b => { setSetting("motion", b.checked); applyTheme(); });
act("sSize", b => { setSetting("size", +b.value); applyFonts(); emit("render"); });
act("sAuto", b => { setSetting("autolock", +b.value); toast(L("انحفظ", "Saved")); });
act("sTheme", () => {
  const all = [{ k: "auto", ar: "تلقائي", en: "Auto", p: "linear-gradient(135deg,#07060d 50%,#eef0fb 50%)", a: "#00e5ff" }, ...THEMES];
  sheet(`<h2>${L("الثيم", "Theme")} <small>${L("الخلفية والحركة والألوان", "Background, motion and colors")}</small></h2><div class="themes">${all.map(t => `<button type="button" data-act="sThemeSet" data-k="${t.k}" aria-pressed="${t.k === SET.theme}"><span class="swatch" style="--p:${t.p};--pa:${t.a}"></span>${esc(L(t.ar, t.en))}</button>`).join("")}</div>`);
});
act("sThemeSet", b => { setSetting("theme", b.dataset.k); applyTheme(); b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); vib(8); emit("render-bg"); });
act("sFont", () => {
  sheet(`<h2>${L("خط التطبيق", "App font")}</h2>${UI_FONTS.map(f => `<button type="button" class="fontopt" data-act="sFontSet" data-k="${f.k}" aria-pressed="${SET.ui === f.k}" style="font-family:${f.n ? `'${f.n}'` : "system-ui"}"><span>${f.n || L("خط الجهاز", "Device font")}</span><span>${L("حالات وخواطر بالليل", "Night statuses")}</span></button>`).join("")}
    <p class="hint">${L("كل الخطوط مجانية (Google Fonts، رخصة OFL). خطوط الفيديو (رقعة وأميري) ثابتة.", "All fonts are free (Google Fonts, OFL). Video fonts (Ruqaa and Amiri) stay the same.")}</p>`);
  UI_FONTS.forEach(f => { if (f.css && !document.querySelector(`link[data-pf="${f.k}"]`)) { const l = document.createElement("link"); l.rel = "stylesheet"; l.dataset.pf = f.k; l.href = `https://fonts.googleapis.com/css2?family=${f.css}&display=swap&text=${encodeURIComponent("حالات وخواطر بالليل" + f.n)}`; document.head.appendChild(l); } });
});
act("sFontSet", b => { setSetting("ui", b.dataset.k); applyFonts(); b.parentElement.querySelectorAll(".fontopt").forEach(x => x.setAttribute("aria-pressed", x === b)); emit("render-bg"); });

/* ---------- الأمان ---------- */
act("sLock", () => lockSheet());
act("sLockNow", () => lockNow(L("انقفلت", "Locked")));
act("sPass", () => {
  panel(L("تغيير كلمة السر", "Change the password"), `<p class="mute small">${L("كلمة السر محفوظة كسر بـ GitHub (APP_PASS)، وما بتنكتب بأي ملف. لتغيّرها:", "The password is a GitHub secret (APP_PASS) and is never written in any file. To change it:")}</p>
    <ol class="steps"><li>${L("افتح إعدادات المستودع على GitHub: Settings → Secrets and variables → Actions.", "Open the repository settings on GitHub: Settings → Secrets and variables → Actions.")}</li><li>${L("اضغط على APP_PASS ← Update، واكتب كلمة جديدة (6 أحرف إنكليزي أو أرقام أو أكتر).", "Tap APP_PASS → Update and enter a new one (6+ English letters or digits).")}</li><li>${L("بعد كم دقيقة بينزل التحديث، وبتفتح بكلمة السر الجديدة. البصمة لازم تتفعّل من جديد.", "In a few minutes the update is out; open with the new password. Set up the fingerprint again.")}</li></ol>
    <a class="plain" href="https://github.com/${esc(gh.repo())}/settings/secrets/actions" target="_blank" rel="noopener"><button type="button" class="pri full">${ICON("github")} ${L("افتح أسرار المستودع", "Open repository secrets")}</button></a>
    <a class="plain" href="${GUIDE}" target="_blank" rel="noopener"><button type="button" class="full">${ICON("help")} ${L("الدليل الكامل بالصور", "Full illustrated guide")}</button></a>
    <p class="hint">${L("لا تبعت كلمة السر بأي محادثة.", "Never send the password in any chat.")}</p>`);
});

/* ---------- GitHub ---------- */
function ghPanel() {
  const g = gh.ghInfo();
  if (g) {
    panel(L("الربط مع GitHub", "GitHub connection"), `<div class="card"><div class="between"><b>${ICON("github")} ${g.login ? esc(g.login) : L("مربوط", "Connected")}</b><span class="badge ok"><i></i>${L("مربوط", "On")}</span></div>
      <p class="mute small">${L(`من ${esc(fmtDate(g.at, { dateStyle: "medium" }))}. المفتاح محفوظ على هالجهاز بس، مشفّر، وما بيطلع لأي مكان غير GitHub.`, `Since ${esc(fmtDate(g.at, { dateStyle: "medium" }))}. The token is stored on this device only, encrypted, and only sent to GitHub.`)}</p></div>
      <div class="card"><h3>${L("شو بيصير لما تبعت شي", "What happens when you send")}</h3><ul class="small" style="margin:0;padding-inline-start:1.2rem;display:grid;gap:.3rem">
        <li>${L("فيديو جديد أو تعديل أو تقييم: بينكتب بقائمة الفيديوهات، والفريق بيجيب اللقطة وبيركّب وبينزّل التحديث لحاله.", "New video, edit or rating: written to the video list; the team gets the clip, edits and publishes by itself.")}</li>
        <li>${L("التوجيه: بينحفظ بملف التوجيه، وكل الوكلاء بيقروه.", "Direction: saved to the direction file that every agent reads.")}</li>
        <li>${L("طلب لقطات: الكشّاف بيشتغل عليه لحاله.", "Clip request: the scout works on it by itself.")}</li>
        <li>${L("طلب أو مشكلة أو فكرة: بيفتح طلب (Issue) والفريق بيرد عليه.", "Request, problem or idea: opens an issue the team replies to.")}</li></ul>
        <p class="hint">${L("النشر على إنستغرام ما بيصير أبداً من هون: بس بموافقتك بالمحادثة.", "Posting to Instagram never happens from here — only with your approval in the chat.")}</p></div>
      <button type="button" data-act="ghTest">${ICON("check")} ${L("جرّب الربط", "Test the connection")}</button>
      <button type="button" class="danger" data-act="ghOff">${ICON("x")} ${L("افصل GitHub", "Disconnect GitHub")}</button>`);
    return;
  }
  panel(L("الربط مع GitHub", "GitHub connection"), `<p class="mute small">${L("لما تربط، كل شي بتعمله بالتطبيق (فيديو جديد، تقييم، تعديل، توجيه، طلب لقطات) بيوصل للفريق مباشرة وبيشتغلوا عليه لحالهم. بدونه، التطبيق بيعطيك رسالة جاهزة تبعتها بالمحادثة.", "Once connected, everything you do here (new video, rating, edit, direction, clip request) goes straight to the team. Without it, the app gives you a ready message to send in the chat.")}</p>
    <ol class="steps">
      <li><span>${L("اضغط الزر تحت: بتفتح صفحة GitHub والصلاحيات معبّاية.", "Tap the button below: a GitHub page opens with the permissions filled in.")}</span></li>
      <li><span>${L("بـ «Repository access» اختار «Only select repositories» وبعدين", "Under Repository access choose Only select repositories, then")} <b class="ltr">NA_IMI_C</b>.</span></li>
      <li><span>${L("تأكد إنو Contents وIssues على «Read and write» وActions على «Read»، واضغط «Generate token».", "Check Contents and Issues are Read and write and Actions is Read, then tap Generate token.")}</span></li>
      <li><span>${L("انسخ المفتاح (بيبلش بـ github_pat_) وارجع الصقه هون. لا تبعته بأي محادثة.", "Copy the token (starts with github_pat_), come back and paste it here. Never send it in a chat.")}</span></li></ol>
    <a class="plain" href="${esc(gh.tokenURL())}" target="_blank" rel="noopener"><button type="button" class="pri full">${ICON("github")} ${L("اعمل مفتاح على GitHub", "Create a token on GitHub")}</button></a>
    <form id="ghf" style="display:grid;gap:.6rem"><label>${L("المفتاح", "Token")}<input type="password" id="ghTok" dir="ltr" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…" required></label><button type="submit" class="pri" id="ghGo">${L("اربط", "Connect")}</button><p class="err small" id="ghErr" role="alert"></p></form>
    <p class="hint">${L("المفتاح بينحفظ على هالجهاز بس ومشفّر، وبيقدر يكتب على هالمستودع بس. فيك تلغيه بأي وقت من GitHub أو من هون.", "The token stays on this device, encrypted, and can only write to this repository. Revoke it anytime on GitHub or here.")}</p>`);
  $("ghf").onsubmit = async e => {
    e.preventDefault(); const t = $("ghTok").value.trim(), b = $("ghGo"); $("ghErr").textContent = "";
    if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(t)) { $("ghErr").textContent = L("هاد مش شكل مفتاح GitHub. لازم يبلش بـ github_pat_", "That doesn't look like a GitHub token. It should start with github_pat_"); return; }
    b.disabled = true; b.textContent = L("عم يتأكد…", "Checking…");
    try { const info = await gh.verify(t); await gh.saveToken(t, info); vib(15); toast(L("انربط GitHub ✅", "GitHub connected ✅")); closeTop(); emit("render"); }
    catch (err) { $("ghErr").textContent = gh.ghErr(err); }
    finally { b.disabled = false; b.textContent = L("اربط", "Connect"); }
  };
}
const openGh = () => { if (S.demo && !S.open) { unlock().then(ok => ok && ghPanel()); return; } ghPanel(); };
act("sGh", openGh); on("open-gh", openGh);
act("ghTest", async () => { try { await gh.verify(); toast(L("الربط شغّال ✅", "Connection works ✅")); } catch (e) { toast(gh.ghErr(e), 4000); } });
act("ghOff", async () => { await gh.disconnect(); closeTop(); toast(L("انفصل GitHub", "GitHub disconnected")); emit("render"); });

/* ---------- المزامنة والنسخة الاحتياطية ---------- */
act("sSync", () => emit("refresh"));
const BK = ["naimi-settings", "posted", "naimi-approved", "naimi-favs", "naimi-hide", "naimi-draft"];
act("sBackup", () => {
  panel(L("نسخة احتياطية", "Backup"), `<p class="mute small">${L("بتحفظ إعداداتك وشو انتشر وموافقاتك ومفضّلتك ومسوداتك بملف. ما فيه كلمة السر ولا مفتاح GitHub.", "Saves your settings, posted marks, approvals, favorites and drafts to a file. No password or GitHub token inside.")}</p>
    <button type="button" class="pri" data-act="bkOut">${ICON("download")} ${L("صدّر نسخة", "Export a backup")}</button>
    <label class="full" style="display:flex;justify-content:center;align-items:center;gap:.5rem;min-height:2.75rem;border:1px solid var(--line);border-radius:.9rem;cursor:pointer">${ICON("upload")} ${L("رجّع من نسخة", "Restore from a backup")}<input type="file" accept="application/json,.json" data-chg="bkIn" hidden></label>
    <p class="hint">${L("كل شي تاني (الفيديوهات، التوجيه، المكتبة) محفوظ عند الفريق بالمشروع نفسه.", "Everything else (videos, direction, library) is kept by the team in the project itself.")}</p>`);
});
act("bkOut", () => {
  const o = { app: "NA_IMI", v: 2, at: new Date().toISOString(), data: Object.fromEntries(BK.map(k => [k, LS(k)])), ch: Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith("naimi-ch-")).map(k => [k, LS(k)])) };
  download(`na_imi-backup-${o.at.slice(0, 10)}.json`, JSON.stringify(o, null, 1)); toast(L("انحفظت النسخة", "Backup saved"));
});
act("bkIn", async b => {
  try {
    const o = JSON.parse(await b.files[0].text()); if (o.app !== "NA_IMI") throw 0;
    for (const k of BK) if (k in (o.data || {})) LS(k, o.data[k]);
    for (const [k, v] of Object.entries(o.ch || {})) if (/^naimi-ch-\d{4}-\d\d-\d\d$/.test(k)) LS(k, v);
    toast(L("رجعت النسخة، عم يعيد التشغيل…", "Restored, restarting…")); setTimeout(() => location.reload(), 900);
  } catch { toast(L("هاد مش ملف نسخة من NA_IMI", "That isn't an NA_IMI backup file")); }
});

/* ---------- المساعدة ---------- */
const FAQ = [
  ["كيف بيشتغل الفريق؟", "How does the team work?", "في وكلاء (كاتب، مونتير، محلّل، كشّاف لقطات) بيشتغلوا على المشروع. لما تطلب شي من التطبيق، بيوصل لهم وبيشتغلوا لحالهم: بيجيبوا اللقطة، بيركّبوا الكلام، وبينزّلوا الفيديو هون لتشوفه.", "Agents (writer, editor, analyst, clip scout) work on the project. Your requests reach them and they work by themselves: find the clip, add the words, and publish the video here for you to see."],
  ["هل بينتشر شي على إنستغرام لحاله؟", "Does anything post to Instagram by itself?", "لا. ولا شي بينتشر إلا بموافقتك الصريحة بالمحادثة. زر «موافقة على النشر» بيعطيك رسالة الموافقة لتبعتها.", "No. Nothing is posted without your explicit approval in the chat. The Approve button gives you the approval message to send."],
  ["من وين اللقطات؟ وهل مسموح ننشرها؟", "Where do clips come from? Can we post them?", "بس من Pixabay وPexels (رخص مجانية بتسمح بالنشر والتعديل بدون ذكر المصدر)، أو من تصويرك. كل لقطة مسجّل مصدرها، وكل وحدة بتنشاف بالعين قبل ما توصلك.", "Only Pixabay and Pexels (free licenses that allow posting and editing without attribution), or your own footage. Every source is logged and every clip is checked by eye."],
  ["ليش ما في كلمات غنيات مشهورة جوّا الفيديو؟", "Why no famous song lyrics in the video?", "لأنها إلها حقوق. منكتب كلامنا الخاص، وإذا بدنا غنية مشهورة منحطها من مكتبة إنستغرام وقت النشر.", "They're copyrighted. We write our own words; a famous song is added from the Instagram library when posting."],
  ["شو الفرق بين «على ذوقي» و«على ذوق الفريق»؟", "My way vs Team's pick?", "«على ذوقي»: إنت بتختار اللقطة والكلام والشكل. «على ذوق الفريق»: بيقترح عليك فكرة جاهزة حسب توجيهك، وفيك تبدّلها أو تعدّل عليها.", "My way: you choose clip, words and look. Team's pick: a ready idea following your direction, which you can swap or tweak."],
  ["نسيت كلمة السر", "I forgot the password", "ما حدا بيقدر يرجّعها، بس فيك تحط وحدة جديدة من إعدادات GitHub (الإعدادات ← تغيير كلمة السر).", "No one can recover it, but you can set a new one on GitHub (Settings → Change the password)."],
  ["الفيديو الجديد ما بيّن", "My new video doesn't show", "بياخد كم دقيقة: الفريق بيجيب اللقطة وبيركّب وبينزّل التحديث. شوف الشارة فوق («عم يجهّز…»). إذا طوّل، امسح الكاش من الإعدادات.", "It takes a few minutes: the team gets the clip, edits and publishes. Watch the badge at the top. If it takes long, clear the cache in Settings."],
];
act("sFaq", () => panel(L("أسئلة شائعة", "FAQ"), `<div class="card faq">${FAQ.map(([qa, qe, aa, ae]) => `<details><summary>${esc(L(qa, qe))}</summary><p>${esc(L(aa, ae))}</p></details>`).join("")}</div>`));
function reportPanel(kind) {
  const bug = kind === "bug";
  panel(bug ? L("بلّغ عن مشكلة", "Report a problem") : L("اقترح فكرة", "Suggest an idea"), `<label>${bug ? L("شو صار؟", "What happened?") : L("شو فكرتك؟", "What's your idea?")}<textarea id="rpT" maxlength="1500" style="min-height:8rem" placeholder="${bug ? L("مثلاً: لما بضغط على فيديو 3 ما بيشتغل", "e.g. video 3 doesn't play when I tap it") : L("مثلاً: بدي قسم للستوري", "e.g. a section for stories")}"></textarea></label>
    ${bug ? `<label class="row" style="display:flex"><input type="checkbox" id="rpDev" checked> ${L("ضيف معلومات الجهاز (نوع المتصفح وحجم الشاشة ونسخة التطبيق، بلا أي شي شخصي)", "Add device info (browser, screen size and app version — nothing personal)")}</label>` : ""}
    <p class="hint">${gh.connected() ? L("بيوصل كطلب بـ GitHub، وبتشوف الرد بـ «طلباتي».", "It arrives as a GitHub issue; see the reply in My requests.") : L("بتنبعت رسالة جاهزة للفريق بالمحادثة.", "A ready message goes to the team in the chat.")}</p>`,
    { foot: `<button type="button" class="pri" data-act="rpGo" data-k="${kind}">${ICON("send")} ${L("ابعت", "Send")}</button>` });
}
act("sBug", () => reportPanel("bug")); act("sIdea", () => reportPanel("idea"));
act("rpGo", async b => {
  const k = b.dataset.k, t = $("rpT").value.trim(); if (t.length < 5) return toast(L("اكتب شوي تفاصيل", "Add a few details"));
  const dev = k === "bug" && $("rpDev")?.checked ? `\n\n---\nv${VERSION} · ${S.data?.build || ""} · ${navigator.userAgent.replace(/\(([^)]*)\)/, (m, x) => "(" + x.split(";").slice(0, 2).join(";") + ")")} · ${innerWidth}×${innerHeight} · ${SET.lang} · ${S.demo ? "demo" : S.open ? "open" : "unlocked"}` : "";
  const title = `${k === "bug" ? L("مشكلة", "Bug") : L("فكرة", "Idea")}: ${t.split("\n")[0].slice(0, 70)}`;
  const ok = await send({ what: k, msg: `${title}\n${t}${dev}`, gh: () => gh.issue(title, t + dev + `\n\n— ${L("من تطبيق NA_IMI", "from the NA_IMI app")}`, [k]) });
  if (ok) closeTop();
});
const NEWS = [
  ["«الوكيل»: قسم جديد، مدير فريقك جوّا التطبيق بالاسم يلي بتختاره. بيشتغل بأي مفتاح ذكاء اصطناعي، مجاني أو مدفوع، والمفتاح بيضل على جهازك.", "The Agent: a new section, your team lead inside the app, with the name you choose. Works with any AI key, free or paid, and the key stays on your device."],
  ["بيكتب خواطر، بيعدّل التوجيه، بيقيّم، وبيبعت الشغل التقيل مهمة للوكيل المناسب. ولا شي بيتنفّذ إلا لما تكبس «نفّذ».", "It writes lines, updates the direction, rates videos and sends heavy work as a task to the right agent. Nothing runs until you tap “Run”."],
  ["بيشوف الصور والفيديو، وبيقرا أرقامك من صور الشاشة.", "It sees photos and videos, and reads your numbers from screenshots."],
  ["طلبات «الفريق» بتروح للوكيل، و«المهام» بتورجيك شو صار بكل وحدة.", "Team requests go to the agent, and Tasks shows where each one stands."],
  ["«التحليلات»: تبويب جوّا «صفحتي» لأرقام الحساب والريلز.", "Analytics: a tab inside My page for account and reel numbers."],
  ["«المونتاج»: محرّر فيديو على الموبايل، 16 قالب جاهز، 15 أداة (كلام، خط، حركة، فلاتر، مؤثرات، انتقالات، سرعة، قص…)، وتصدير MP4 أو غلاف أو كاروسيل.", "The Editor: a phone video editor with 16 ready templates, 15 tools (text, font, motion, filters, effects, transitions, speed, trim…) and MP4, cover or carousel export."],
  ["تصويرك بيضل على جهازك، والمشاريع بتنحفظ لحالها.", "Your footage stays on your device, and projects save by themselves."],
  ["«الترندات»: شو رايج بإنستغرام بالعالم وبالعربي، مع المصدر لكل بند وقالب جاهز للترند.", "Trends: what's hot on Instagram globally and in Arabic, with a source for each and a ready template."],
  ["النشر التلقائي: موافقة وحدة ببصمتك على دفعة الأسبوع، والناشر بيجدول بالمواعيد.", "Autopilot: one fingerprint approves the weekly batch, and the publisher schedules on time."],
  ["كل فيديو إله يوم نشر، وفيك تغيّر موعده من التطبيق.", "Every video has a posting day, and you can change it from the app."],
  ["تبويب «الفريق» بصفحتي: 15 وكيل، شو بيعمل كل واحد، وفيك تطلب منه مباشرة.", "A Team tab in My page: 15 agents, what each does, and you can ask any of them directly."],
  ["6 أقسام: الرئيسية، صفحتي، الوكيل، المونتاج، الترندات، والإعدادات (الاستوديو والمكتبة جوّا المونتاج).", "Six sections: Home, My page, Agent, Editor, Trends and Settings (Studio and Library live inside the Editor)."],
  ["الاستوديو: فيديو «على ذوقي» بمعاينة حيّة، أو «على ذوق الفريق» من التوجيه.", "Studio: a live-preview “My way” maker, or a “Team's pick” from your direction."],
  ["مكتبة لقطات مرخّصة ومراجَعة بالعين، مع كشّاف بيجيب طلباتك لحاله.", "A licensed, eye-checked clip library with a scout that fetches your requests."],
  ["قيّم كل فيديو بـ 👍 و👎، والفريق بيتعلّم ذوقك.", "Rate every video with 👍 and 👎; the team learns your taste."],
  ["عدّل الكلام أو الشكل أو بدّل اللقطة من الفيديو نفسه.", "Edit the words or look, or change the clip, from the video itself."],
  ["«عندي فيديو»: اقتراحات من فيديوك نفسه، بدون ما ينرفع.", "“I have a video”: suggestions from your own footage, without uploading it."],
  ["الربط مع GitHub: طلباتك بتوصل للفريق مباشرة.", "GitHub connection: requests go straight to the team."],
  ["إعدادات كاملة: لغة، خط، ثيم، قفل تلقائي، نسخة احتياطية، وبلاغات.", "Full settings: language, font, theme, auto-lock, backup and reports."],
];
act("sNews", () => panel(L("شو الجديد", "What's new"), `<div class="card"><h3>v${VERSION}</h3><ul class="small" style="margin:0;padding-inline-start:1.2rem;display:grid;gap:.35rem">${NEWS.map(n => `<li>${esc(L(...n))}</li>`).join("")}</ul></div>`));

/* ---------- حول ---------- */
act("sUpdate", async () => {
  toast(L("عم يدوّر على تحديث…", "Checking for updates…"));
  try { const r = await navigator.serviceWorker?.getRegistration(); await r?.update(); emit("refresh"); setTimeout(() => toast(r?.waiting || r?.installing ? L("في تحديث، بيتركّب لما تسكّر التطبيق", "Update found; it installs when you close the app") : L("عندك آخر نسخة ✅", "You're up to date ✅")), 1500); }
  catch { toast(L("ما قدرت إتأكد هلّق", "Couldn't check now")); }
});
act("sPrivacy", () => panel(L("الخصوصية", "Privacy"), `<div class="card faq">
  <details open><summary>${L("شو بينحفظ على الجهاز؟", "What's stored on the device?")}</summary><p>${L("إعداداتك، يلي علّمته منشور، موافقاتك، مفضّلتك ومسوداتك، مشاريع المونتاج مع تصويرك، مفتاح GitHub (مشفّر) إذا ربطت، ومفاتيح الوكيل (مشفّرة) ومحادثته. ما في إعلانات ولا تتبّع.", "Your settings, posted marks, approvals, favorites, drafts, Editor projects with your footage, the GitHub token (encrypted) if connected, and the agent's keys (encrypted) and chat. No ads, no tracking.")}</p></details>
  <details><summary>${L("مين بيشوف المعلومات الحقيقية؟", "Who can see the real data?")}</summary><p>${L("بس يلي معه كلمة السر. الزوار بيشوفوا نسخة تجريبية، والفيديوهات نفسها مشفّرة.", "Only whoever has the password. Visitors see a demo, and the videos themselves are encrypted.")}</p></details>
  <details><summary>${L("لمين بيروح شي من هون؟", "What leaves the app?")}</summary><p>${L("بس طلباتك لـ GitHub إذا ربطت، ورسايلك للوكيل لمزوّده، والخطوط من Google Fonts. الفيديو يلي بتفحصه بـ «عندي فيديو» أو بتعمله بـ «المونتاج» ما بيطلع من الموبايل إلا إذا إنت شاركته.", "Only your requests to GitHub if connected, your agent messages to its provider, and fonts from Google Fonts. Footage checked in “I have a video” or edited in the Editor never leaves the phone unless you share it.")}</p></details>
  <details><summary>${L("الوكيل ومفاتيحه", "The agent and its keys")}</summary><p>${L("مفاتيح الذكاء الاصطناعي بتضل على هالجهاز بس، مشفّرة. لما تحكي مع الوكيل، رسالتك (والصورة أو الفيديو إذا بعتّهم) مع ملخّص صفحتك (التوجيه، الفيديوهات الجاية، الأرقام) بتروح مباشرة للمزوّد يلي حطّيت مفتاحه، وما بتمرق على حدا تاني. المحادثة نفسها محفوظة على هالجهاز.", "AI keys stay on this device only, encrypted. When you talk to the agent, your message (and any photo or video you send) with a summary of your page (direction, upcoming videos, numbers) goes straight to the provider whose key you added, and nowhere else. The chat itself is saved on this device.")}</p></details>
  <details><summary>${L("البصمة", "Fingerprint")}</summary><p>${L("البصمة نفسها ما بتطلع من الموبايل. التطبيق بيطلب من الجهاز يتأكد منها بس.", "Your fingerprint never leaves the phone. The app only asks the device to confirm it.")}</p></details></div>`));
act("sLic", () => panel(L("التراخيص والمصادر", "Licenses & sources"), `<div class="card faq">
  <details open><summary>${L("اللقطات والصور", "Clips and photos")}</summary><p>${L("من Pixabay (Pixabay Content License) وPexels (Pexels License): مجانية للاستعمال والتعديل بدون ذكر المصدر، ومنسجّل المصدر لكل وحدة بـ sources.md ومكتبة اللقطات. ممنوع نبيعها كما هي أو نستعمل وجوه بطريقة مسيئة.", "From Pixabay (Pixabay Content License) and Pexels (Pexels License): free to use and edit without attribution; we log every source in sources.md and the library. They may not be sold as-is or show people in a harmful way.")}</p></details>
  <details><summary>${L("الخطوط", "Fonts")}</summary><p>Aref Ruqaa، Amiri، IBM Plex Sans Arabic، Cairo، Tajawal، Noto Kufi Arabic — SIL Open Font License 1.1.</p></details>
  <details><summary>${L("الأصوات", "Sounds")}</summary><p>${L("ما في صوت جوّا الفيديوهات. الموسيقى بتنضاف من مكتبة إنستغرام وقت النشر.", "No audio inside the videos. Music is added from the Instagram library when posting.")}</p></details>
  <details><summary>${L("المونتاج", "Editor")}</summary><p>${L("تصدير MP4 بمكتبة mp4-muxer (رخصة MIT، js/vendor/mp4-muxer.LICENSE.txt). القوالب والمؤثرات مرسومة بالتطبيق نفسه.", "MP4 export uses mp4-muxer (MIT License, js/vendor/mp4-muxer.LICENSE.txt). Templates and effects are drawn by the app itself.")}</p></details></div>`));
act("sCache", async () => {
  try { for (const k of await caches.keys()) await caches.delete(k); const rs = await navigator.serviceWorker?.getRegistrations(); for (const r of rs || []) await r.unregister(); } catch {}
  toast(L("انمسح الكاش، عم يعيد التحميل…", "Cache cleared, reloading…")); setTimeout(() => location.reload(), 800);
});
act("sReset", () => {
  sheet(`<div class="vault"><span class="bigc">${ICON("refresh")}</span><h2>${L("إعادة ضبط التطبيق؟", "Reset the app?")}</h2><p class="mute small">${L("بترجع الإعدادات لأولها، وبينمسح يلي علّمته منشور والمفضّلة والمسودات والبصمة وربط GitHub ومفاتيح الوكيل ومحادثته على هالجهاز. صدّر نسخة احتياطية أول إذا بدك.", "Settings go back to default, and posted marks, favorites, drafts, fingerprint, GitHub connection, agent keys and chat are removed from this device. Export a backup first if you want.")}</p></div>
    <button type="button" class="danger" data-act="sResetGo">${L("أعد الضبط", "Reset")}</button><button type="button" data-close="1">${L("لا، خلّيه", "Cancel")}</button>`);
});
act("sResetGo", async () => {
  await gh.disconnect().catch(() => {});
  Object.keys(localStorage).filter(k => k.startsWith("naimi") || k === "posted" || k === "theme").forEach(k => localStorage.removeItem(k));
  try { indexedDB.deleteDatabase("naimi"); } catch {}
  location.reload();
});
