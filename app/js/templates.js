// قوالب المونتاج الجاهزة: كل قالب شكل كامل (خط، حركة، فلتر، تأثيرات، انتقال) بيتطبّق بكبسة، والكلام واللقطات بيضلّوا متل ما هني
import { L, S, acct, lib, videos, words } from "./core.js";

export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
export const BASE = { mode: "lyrics", anim: "rise", font: "ruqaa", size: 1, y: 29, color: "#ffffff", glow: 0, box: false, boxColor: "", tag_y: 75, tsize: 1, heart: true, filter: "warm", adj: { b: 0, c: 0, s: 0 }, fx: { vignette: .6 }, trans: "fade", handle: true, hook: true, ratio: "9:16", tagColor: "" };

// k: المفتاح (الترندات بتستعمله)، t: الاسم، d: الوصف، s: الشكل، bg: خلفية بلا لقطة، th: محاور لقطات بتليق، series: سلسلة بنك الكلام، clips: كم مقطع، demo: كلام تجريبي (كلامنا)
export const TPL = [
  { k: "warm", t: ["ليل دافي", "Warm night"], d: ["شكل الحساب: سطر ورا سطر بخط الرقعة.", "The account look: line by line in Ruqaa."], s: {}, bg: "warm", th: ["candles", "city", "coffee"], demo: [["ضحكتك بتدفّي الليل", "وبتنسّيني البرد كلّو"], "إلك وبس"] },
  { k: "bw", t: ["أبيض وأسود", "Black & white"], d: ["هادي وحزين شوي، مع حبيبات فيلم.", "Quiet and a little sad, with film grain."], s: { filter: "bw", anim: "fade", fx: { vignette: .75, grain: .35 } }, bg: "ink", th: ["rain", "alley", "road"], demo: [["بعرف إنك بعيد", "بس صوتك لسا هون"], "على البال"] },
  { k: "poem", t: ["قالوها زمان", "Said long ago"], d: ["بيت شعر قديم وبعده كلامنا، بخط أميري.", "A classical verse, then our words, in Amiri."], s: { font: "amiri", filter: "bw", anim: "fade", fx: { vignette: .75, grain: .4 } }, tag: "قالوها زمان", bg: "ink", th: ["letters", "candles", "sky"], series: "classic", demo: [["والأذنُ تعشقُ قبلَ العينِ أحيانا", "وبلهجتنا…", "حبّيت صوتك قبل ما شوفك"], "قالوها زمان"] },
  { k: "type", t: ["رسالة ما انبعتت", "Unsent message"], d: ["رسالة بتنكتب حرف حرف متل الآلة الكاتبة.", "A message typed letter by letter."], s: { mode: "all", anim: "type", font: "amiri", box: true, filter: "night", y: 27, fx: { vignette: .5 } }, tag: "رسالة ما انبعتت", bg: "night", th: ["letters", "rain", "city"], series: "unsent", demo: [["كتبتلك كتير…", "ومحيت أكتر", "بس هالمرة رح خلّيها"], "رسالة ما انبعتت"] },
  { k: "word", t: ["كلمة كلمة", "Word by word"], d: ["الكلام بيطلع كلمة ورا كلمة.", "Words appear one after another."], s: { anim: "word" }, bg: "warm", th: ["coffee", "flowers", "sunset"], demo: [["بحبّ التفاصيل الصغيرة", "يلي ما حدا بيلاحظها غيري"], "إلك وبس"] },
  { k: "cinema", t: ["سينما", "Cinema"], d: ["أشرطة سودا وكلام متل ترجمة فيلم.", "Black bars and words like film subtitles."], s: { font: "ui", size: .82, y: 66, filter: "film", anim: "fade", tag_y: 78, fx: { vignette: .45, bars: 1, grain: .22 } }, bg: "ink", th: ["road", "city", "sea"], demo: [["وبآخر الطريق…", "كنت إنت"], "على البال"] },
  { k: "dream", t: ["حلم", "Dream"], d: ["أضواء ضبابية وكلام بيطلع من الضباب.", "Soft lights and words rising out of the haze."], s: { anim: "blur", glow: .5, filter: "fade", fx: { vignette: .45, bokeh: .9, leak: .5 } }, bg: "rose", th: ["candles", "sky", "flowers"], demo: [["كأني بحلم", "وإنت جنبي"], "إلك وبس"] },
  { k: "rain", t: ["شتي", "Rain"], d: ["شتي ناعم وألوان باردة.", "Soft rain and cool colors."], s: { filter: "cold", anim: "fade", fx: { vignette: .75, rain: .9 } }, bg: "night", th: ["rain", "city"], series: "winter", demo: [["الشتي عالشباك", "وإنت عالبال"], "على البال"] },
  { k: "snow", t: ["تلج", "Snow"], d: ["تلج نازل ونجوم صغيرة، للشتوية.", "Falling snow and tiny stars, for winter."], s: { filter: "cold", glow: .25, fx: { vignette: .6, snow: .9, sparkle: .25 } }, tag: "شتوية", bg: "night", th: ["snow", "candles"], series: "winter", demo: [["الدني برد", "وإيدك دفا"], "شتوية"] },
  { k: "recap", t: ["ملخّص سنتي", "Year recap"], d: ["كذا مقطع بسرعة مع فلاش بين كل وحدة.", "Several quick clips with a flash between them."], s: { anim: "pop", font: "ui", size: .9, y: 38, trans: "flash", fx: { vignette: .6, grain: .2 } }, clips: 4, bg: "night", th: ["city", "road", "sea", "sunset"], series: "recap", demo: [["أكتر صوت سمعته بـ2026", "صوتك", "أحلى طريق مشيته", "طريقك"], "ملخّص سنتي"] },
  { k: "newyear", t: ["سنة جديدة", "New year"], d: ["دهبي ولمعة، لأول أمنية بالسنة.", "Gold and sparkle, for the year's first wish."], s: { anim: "pop", filter: "gold", glow: .45, color: "#fff4d6", fx: { vignette: .6, sparkle: 1, bokeh: .5 } }, bg: "warm", th: ["sky", "city", "candles"], series: "newyear", demo: [["أول أمنية بـ2027", "تضلّ ضحكتك متل ما هي"], "سنة حلوة"] },
  { k: "finish", t: ["كمّلها", "Finish it"], d: ["جملة ناقصة والمتابعين بيكمّلوها بالتعليقات.", "An unfinished line followers complete in the comments."], s: { mode: "all", anim: "fade", y: 34 }, tag: "كمّلها بالتعليقات", bg: "warm", th: ["coffee", "letters"], series: "finish", demo: [["أحلى شي فيك…", "…"], "كمّلها بالتعليقات"] },
  { k: "pink", t: ["الخط الوردي", "Pink font"], d: ["كلام وردي بيلمع على أبيض وأسود.", "Glowing pink words over black and white."], s: { filter: "bw", color: "#ff9fd0", glow: .7, anim: "fade", font: "amiri", fx: { vignette: .7, grain: .25 } }, bg: "ink", th: ["flowers", "city"], demo: [["قلبي صار يعرف", "صوت خطواتك"], "إلك وبس"] },
  { k: "slides", t: ["شرائح كاروسيل", "Carousel slides"], d: ["كل سطر شريحة، بتتصدّر صور 4:5.", "One line per slide, exported as 4:5 images."], s: { ratio: "4:5", anim: "none", trans: "cut", y: 36, fx: { vignette: .6 } }, bg: "warm", th: ["coffee", "flowers", "letters"], demo: [["5 شغلات بتعني إنو بيحبّك", "بيتذكّر شو بتحبّي بالقهوة", "بيسأل إذا وصلتي", "بيضحك على نكتك البايخة", "ابعتها لحدا"], "ابعتها لحدا"] },
  { k: "story", t: ["ستوري", "Story"], d: ["كرت أبيض بسؤال، للستوري اليومية.", "A white card with a question, for daily stories."], s: { mode: "all", anim: "pop", box: true, boxColor: "rgba(255,255,255,.93)", color: "#1b1424", font: "ui", size: .82, y: 33, fx: { vignette: .4 } }, tag: "جاوبني بالستوري", bg: "rose", th: ["sunset", "sea"], demo: [["شو أول شي", "بيخطر عبالك هلّق؟"], "جاوبني بالستوري"] },
  { k: "blank", t: ["فاضي", "Blank"], d: ["بلا فلتر ولا حركة، إنت بتبني كل شي.", "No filter or motion; build it yourself."], s: { filter: "none", anim: "none", fx: { vignette: 0 } }, bg: "ink", th: [], demo: [["اكتب أول سطر هون", "والتاني هون"], ""] },
];
export const tplOf = k => TPL.find(x => x.k === k) || TPL[0];
const TAGS_T = new Set(TPL.map(t => t.tag).filter(Boolean));

// بيطبّق شكل القالب وبيخلّي الكلام واللقطات
export function applyTpl(P, k) {
  const T = tplOf(k), s = T.s;
  Object.assign(P, { ...BASE, ...s, adj: { ...BASE.adj, ...(s.adj || {}) }, fx: { ...(s.fx || BASE.fx) }, tpl: k, bg: T.bg });
  if (T.tag && (!P.tag || TAGS_T.has(P.tag))) P.tag = T.tag;
  for (const c of P.clips || []) if (c.kind === "color") c.bg = T.bg;
  return P;
}
export const colorClip = (bg = "warm", len = 12) => ({ id: uid(), kind: "color", bg, len, in: 0, speed: 1, zoom: 0 });
export function clipFromLib(it, len = 12) {
  if (!it?.preview) return null;
  const vid = /\.mp4$/.test(it.preview);
  return { id: uid(), kind: vid ? "video" : "img", src: it.preview, key: it.key, thumb: it.thumb || "", len, in: 0, speed: 1, zoom: vid ? 0 : 1, lowres: true, theme: it.theme };
}
// لقطات بتليق عالقالب من المكتبة (المراجَعة)، يلي إلها معاينة بس
function libFor(T, n, skip = new Set()) {
  const items = (lib().items || []).filter(it => it.preview && !skip.has(it.key)), out = [];
  for (const th of T.th.length ? T.th : [""]) { for (const it of items) if ((!th || it.theme === th) && !out.includes(it)) { out.push(it); break; } if (out.length >= n) break; }
  for (const it of items) { if (out.length >= n) break; if (!out.includes(it)) out.push(it); }
  return out.slice(0, n);
}
// كلام من بنك الكلام بيليق عالقالب (سلسلته أو مزاجه)، وإلا الكلام التجريبي
function wordsFor(T) {
  const ideas = acct().ideas || [], used = new Set(videos().map(v => (words(v)[0] || "").trim()));
  const fresh = i => !used.has((i.lyrics?.[0] || "").trim());
  const pick = (T.series && ideas.find(i => i.series === T.series && fresh(i))) || (T.series && ideas.find(i => i.series === T.series)) || (!T.series && ideas.find(i => !i.series && fresh(i)));
  return pick ? { lines: [...pick.lyrics], tag: pick.tag || T.demo[1], mood: pick.mood, to: pick.to } : { lines: [...T.demo[0]], tag: T.demo[1] };
}
export function newProject(k = "warm", init = {}) {
  const T = tplOf(k), w = init.lines ? { lines: init.lines, tag: init.tag ?? T.demo[1] } : wordsFor(T);
  const n = T.clips || 1, lines = w.lines.length, len1 = Math.min(15, Math.max(10, 3 * lines));
  let clips = init.clips;
  if (!clips) {
    const its = libFor(T, n), per = n > 1 ? Math.max(2, Math.round(len1 / n * 2) / 2) : len1;
    clips = its.length >= n ? its.map(it => clipFromLib(it, per)) : Array.from({ length: n }, () => colorClip(T.bg, per));
  }
  const P = { v: 1, id: uid(), name: init.name || L(T.t[0], T.t[1]), at: Date.now(), created: Date.now(), clips, lines: w.lines, tag: w.tag || "", mood: w.mood || init.mood || "دفا", to: w.to || init.to || "للتنين" };
  return applyTpl(P, k);
}
// الترندات الشغّالة هلّق يلي إلها قالب
export function trendsFor(k) {
  const today = new Date().toISOString().slice(0, 10);
  return (S.data?.trends?.items || []).filter(t => t.template === k && (!t.until || t.until >= today));
}
