// الثيمات والخلفية المتحركة
import { $, SET, L } from "./core.js";

export const THEMES = [
  { k: "neon", ar: "نيون الليل", en: "Neon night", p: "radial-gradient(circle at 30% 30%,#2a1a7a,#07060d)", a: "#00e5ff", tc: "#07060d" },
  { k: "lantern", ar: "فانوس", en: "Lantern", p: "radial-gradient(circle at 70% 70%,#7a3e10,#0f0905)", a: "#ffbf5e", tc: "#0f0905" },
  { k: "film", ar: "فيلم", en: "Film", p: "linear-gradient(160deg,#444,#0b0b0b)", a: "#ffffff", tc: "#0b0b0b" },
  { k: "rain", ar: "مطر", en: "Rain", p: "linear-gradient(170deg,#1b3a66,#050a13)", a: "#8fd0ff", tc: "#050a13" },
  { k: "dawn", ar: "فجر", en: "Dawn", p: "linear-gradient(160deg,#ffffff,#d9defa)", a: "#2f6bff", tc: "#eef0fb" },
];
export const themeLabel = k => k === "auto" ? L("تلقائي (حسب الجهاز)", "Auto (device)") : (t => t ? L(t.ar, t.en) : k)(THEMES.find(x => x.k === k));
const light = matchMedia("(prefers-color-scheme: light)");
const sysStill = matchMedia("(prefers-reduced-motion: reduce)");
const resolve = () => SET.theme === "auto" ? (light.matches ? "dawn" : "neon") : SET.theme;

const cv = $("fx"), cx = cv.getContext("2d");
let parts = [], raf = 0;
const still = () => sysStill.matches || !SET.motion;
function size() { const d = Math.min(devicePixelRatio || 1, 2); cv.width = innerWidth * d; cv.height = innerHeight * d; cx.setTransform(d, 0, 0, d, 0, 0); }
function seed(t) {
  const W = innerWidth, H = innerHeight, r = Math.random; parts = [];
  const n = { neon: 46, lantern: 26, film: 1, rain: 110, dawn: 18 }[t] || 0;
  for (let i = 0; i < n; i++) parts.push({ x: r() * W, y: r() * H, s: r(), v: r(), p: r() * 6.3 });
}
function draw(t, time) {
  const W = innerWidth, H = innerHeight; cx.clearRect(0, 0, W, H);
  const A = getComputedStyle(document.documentElement).getPropertyValue("--a").trim();
  if (t === "neon") {
    for (const q of parts) {
      q.y -= .25 + q.v * .6; q.x += Math.sin(time / 1400 + q.p) * .15; if (q.y < -10) { q.y = H + 10; q.x = Math.random() * W; }
      const sz = 3 + q.s * 7; cx.globalAlpha = .12 + .35 * Math.abs(Math.sin(time / 900 + q.p)); cx.fillStyle = q.s > .6 ? A : "#6a3cff"; cx.shadowColor = A; cx.shadowBlur = 12; cx.fillRect(q.x, q.y, sz, sz);
    }
    cx.shadowBlur = 0;
  } else if (t === "lantern") {
    for (const q of parts) {
      q.y -= .08 + q.v * .18; if (q.y < -60) { q.y = H + 60; q.x = Math.random() * W; }
      const r = 18 + q.s * 46, a = .05 + .09 * Math.abs(Math.sin(time / 2200 + q.p));
      const g = cx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r); g.addColorStop(0, `rgba(255,190,100,${a * 2})`); g.addColorStop(1, "rgba(255,160,60,0)");
      cx.globalAlpha = 1; cx.fillStyle = g; cx.beginPath(); cx.arc(q.x, q.y, r, 0, 7); cx.fill();
    }
  } else if (t === "rain") {
    cx.strokeStyle = A; cx.lineWidth = 1;
    for (const q of parts) { q.y += 7 + q.v * 9; q.x -= 1.2; if (q.y > H) { q.y = -20; q.x = Math.random() * W * 1.2; } cx.globalAlpha = .08 + q.s * .22; cx.beginPath(); cx.moveTo(q.x, q.y); cx.lineTo(q.x + 2.4, q.y - 14 - q.s * 16); cx.stroke(); }
  } else if (t === "film") {
    cx.globalAlpha = .07;
    for (let i = 0; i < 1400; i++) { cx.fillStyle = Math.random() > .5 ? "#fff" : "#000"; cx.fillRect(Math.random() * W, Math.random() * H, 1.2, 1.2); }
    if (Math.random() > .94) { cx.globalAlpha = .12; cx.fillStyle = "#fff"; cx.fillRect(Math.random() * W, 0, 1, H); }
  } else if (t === "dawn") {
    for (const q of parts) {
      q.x += .12 + q.v * .2; if (q.x > W + 120) q.x = -120; const r = 60 + q.s * 120;
      const g = cx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r); g.addColorStop(0, q.s > .5 ? "rgba(122,76,255,.10)" : "rgba(47,107,255,.10)"); g.addColorStop(1, "rgba(255,255,255,0)");
      cx.globalAlpha = 1; cx.fillStyle = g; cx.beginPath(); cx.arc(q.x, q.y, r, 0, 7); cx.fill();
    }
  }
  cx.globalAlpha = 1;
}
function loop(time) { draw(document.documentElement.dataset.t, time); if (!still()) raf = requestAnimationFrame(loop); }
export function applyTheme() {
  const t = THEMES.find(x => x.k === resolve()) || THEMES[0];
  document.documentElement.dataset.t = t.k; $("tc").content = t.tc;
  document.documentElement.classList.toggle("reduce", !SET.motion);
  cancelAnimationFrame(raf); seed(t.k);
  if (still()) draw(t.k, 0); else raf = requestAnimationFrame(loop);
}
light.addEventListener?.("change", () => { if (SET.theme === "auto") applyTheme(); });
addEventListener("resize", () => { size(); seed(document.documentElement.dataset.t); if (still()) draw(document.documentElement.dataset.t, 0); });
document.addEventListener("visibilitychange", () => { cancelAnimationFrame(raf); if (!document.hidden && !still()) raf = requestAnimationFrame(loop); });
size();

/* الخطوط */
export const UI_FONTS = [
  { k: "plex", n: "IBM Plex Sans Arabic", css: "IBM+Plex+Sans+Arabic:wght@400;500;700" },
  { k: "cairo", n: "Cairo", css: "Cairo:wght@400;500;700" },
  { k: "tajawal", n: "Tajawal", css: "Tajawal:wght@400;500;700" },
  { k: "kufi", n: "Noto Kufi Arabic", css: "Noto+Kufi+Arabic:wght@400;500;700" },
  { k: "system", n: "", css: "" },
];
export const CAL_FONTS = [{ k: "ruqaa", n: "Ruqaa", ar: "رقعة", en: "Ruqaa" }, { k: "amiri", n: "Amiri", ar: "أميري", en: "Amiri" }];
export function applyFonts() {
  const f = UI_FONTS.find(x => x.k === SET.ui) || UI_FONTS[0];
  let link = $("uifont");
  if (f.css) {
    const href = `https://fonts.googleapis.com/css2?family=${f.css}&display=swap`;
    if (!link) { link = document.createElement("link"); link.id = "uifont"; link.rel = "stylesheet"; document.head.appendChild(link); }
    if (link.href !== href) link.href = href;
  }
  const r = document.documentElement.style;
  r.setProperty("--ui", f.css ? `"${f.n}"` : "system-ui");
  if (SET.cal === "amiri") r.setProperty("--cal", "Amiri"); else r.removeProperty("--cal");
  r.setProperty("--s", String(SET.size || 1));
}
