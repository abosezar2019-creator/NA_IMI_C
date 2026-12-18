// محرّك المونتاج: بيرسم أي لحظة من المشروع على canvas، للمعاينة وللتصدير.
// كل شي (الكلام، الحركة، التأثيرات) بيتحسب من الوقت بس، لحتى الفيديو المصدَّر يطلع متل المعاينة بالضبط.
export const FPS = 30;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = p => 1 - Math.pow(1 - p, 3);
const back = p => { const c = 1.6; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
const mod = (a, n) => ((a % n) + n) % n;
export const AR = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
const SEG = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter("ar", { granularity: "grapheme" }) : null;
export const graphemes = s => SEG ? [...SEG.segment(s)].map(x => x.segment) : [...s];
const wordsOf = s => s.split(/\s+/).filter(Boolean);

/* ---------- الفلاتر والخطوط والخلفيات ---------- */
export const FILTERS = {
  none: "", warm: "sepia(.22) saturate(1.12) contrast(1.06)", bw: "grayscale(1) contrast(1.15) brightness(.95)",
  night: "brightness(.8) contrast(1.12) saturate(.85)", cold: "sepia(.3) hue-rotate(175deg) saturate(.95) brightness(.95)",
  gold: "sepia(.45) saturate(1.4) contrast(1.05)", pink: "sepia(.25) hue-rotate(-30deg) saturate(1.3)",
  fade: "contrast(.86) brightness(1.08) saturate(.8)", film: "sepia(.1) contrast(1.2) saturate(.9)",
};
export const filterOf = P => {
  const a = P.adj || {}, f = [FILTERS[P.filter] || ""];
  if (a.b) f.push(`brightness(${1 + a.b / 100})`); if (a.c) f.push(`contrast(${1 + a.c / 100})`); if (a.s) f.push(`saturate(${1 + a.s / 100})`);
  return f.join(" ").trim();
};
let UIF = "";
const uiFont = () => UIF ||= (getComputedStyle(document.documentElement).getPropertyValue("--ui").trim() || "system-ui");
export const resetFonts = () => { UIF = ""; };
export const FONTS = { ruqaa: { fam: () => "Ruqaa", k: .09, w: "" }, amiri: { fam: () => "Amiri", k: .08, w: "" }, ui: { fam: uiFont, k: .066, w: "700 " } };
const fontOf = P => { const f = FONTS[P.font] || FONTS.ruqaa; return { k: f.k, css: fs => `${f.w}${fs}px ${f.fam()}, Amiri, serif` }; };
export async function fontsReady() {
  try { await Promise.all(["Ruqaa", "Amiri"].map(f => document.fonts.load(`40px ${f}`, "حب"))); await document.fonts.load(`700 40px ${uiFont()}`, "حب").catch(() => {}); } catch {}
}
// خلفيات جاهزة (للفيديو بلا لقطة: رسالة، شرائح، ستوري)
export const BGS = {
  warm: ["#2a1a0b", "#0c0805", "rgba(232,154,60,.33)"], night: ["#141a3a", "#05060d", "rgba(120,140,255,.22)"], rose: ["#3a1424", "#0d0508", "rgba(255,110,160,.25)"],
  ink: ["#1a1a1a", "#000000", "rgba(255,255,255,.08)"], sea: ["#0b2a3a", "#030a10", "rgba(90,200,255,.2)"], paper: ["#f4ecdf", "#ddd0bb", "rgba(255,255,255,.5)"],
};

/* ---------- الوقت ---------- */
export const total = P => Math.max(1, (P.clips || []).reduce((s, c) => s + (+c.len || 0), 0) || 10);
export function at(P, t) {
  const cs = P.clips || []; let s = 0;
  for (let i = 0; i < cs.length; i++) { const l = +cs[i].len || 1; if (t < s + l || i === cs.length - 1) return { i, c: cs[i], local: Math.max(0, t - s), start: s }; s += l; }
  return null;
}
const TR = { fade: .5, zoom: .45, slide: .4, blur: .5, flash: .3 };
function transOf(P, a) {
  const k = P.trans || "fade", d = TR[k]; if (!a || !a.i || !d || a.local >= d) return null;
  const prev = P.clips[a.i - 1]; return { kind: k, p: a.local / d, prev, prevLocal: (+prev.len || 1) + a.local };
}
// متى بيبيّن كل سطر: سطر ورا سطر (متل كلمات الغنية) أو كلهم سوا
export function timing(P) {
  const T = total(P), ls = P.lines || [], n = Math.max(1, ls.length), hook = P.hook !== false;
  const dur = l => P.anim === "type" ? graphemes(l).length * .055 + .35 : P.anim === "word" ? wordsOf(l).length * .3 + .3 : .55;
  if (P.mode === "all") {
    let s = 0; const out = ls.map((l, i) => { const h = i === 0 && hook, a = h ? 0 : s, d = dur(l); s = h ? .5 : a + d; return { a, b: T, d }; });
    const end = out.length ? out[out.length - 1].a + out[out.length - 1].d : 0;
    if (end > T * .8) { const f = T * .8 / end; out.forEach(o => { o.a *= f; o.d *= f; }); }
    return out;
  }
  const slot = T / n;
  return ls.map((l, i) => ({ a: i * slot, b: i === n - 1 ? T : (i + 1) * slot, d: Math.min(slot * .6, dur(l)) }));
}
function lineState(P, i, t, tm) {
  const { a, b, d } = tm[i], lyr = P.mode !== "all", last = i === tm.length - 1;
  if (t < a - 1e-6 || (lyr && !last && t >= b)) return null;
  const an = i === 0 && P.hook !== false ? "none" : P.anim, e = t - a, st = { alpha: 1, dy: 0, scale: 1, blur: 0, kf: 1, we: 1e9, wd: 1, caret: false };
  if (an === "rise") { st.dy = (1 - ease(clamp(e / .45))) * .022; st.alpha = clamp(e / .38); }
  else if (an === "fade") st.alpha = ease(clamp(e / .6));
  else if (an === "blur") { st.blur = 1 - ease(clamp(e / .55)); st.alpha = clamp(e / .45); }
  else if (an === "pop") { st.scale = .8 + .2 * back(clamp(e / .5)); st.alpha = clamp(e / .22); }
  else if (an === "type") { st.kf = clamp(e / Math.max(.05, d - .3)); st.caret = e < d + .9; }
  else if (an === "word") { st.we = e; st.wd = Math.max(.05, d - .3); }
  if (lyr && !last && t > b - .3) st.alpha *= clamp((b - t) / .3);
  return st;
}

/* ---------- الرسم ---------- */
function wrap(ctx, text, maxW) {
  const ws = wordsOf(text), out = []; let cur = "";
  for (const w of ws) { const t = cur ? cur + " " + w : w; if (cur && ctx.measureText(t).width > maxW) { out.push(cur); cur = w; } else cur = t; }
  if (cur) out.push(cur); return out.length ? out : [""];
}
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function heart(ctx, x, y, s) { ctx.beginPath(); ctx.moveTo(x, y + s * .9); ctx.bezierCurveTo(x - s * 1.6, y - s * .1, x - s * .7, y - s * 1.25, x, y - s * .45); ctx.bezierCurveTo(x + s * .7, y - s * 1.25, x + s * 1.6, y - s * .1, x, y + s * .9); ctx.fill(); }
function star(ctx, x, y, s) { ctx.beginPath(); ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s); ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s); ctx.fill(); }
function drawBg(ctx, c, W, H) {
  const [a, b, glow] = BGS[c?.bg] || BGS.warm, g = ctx.createLinearGradient(0, 0, W * .35, H);
  g.addColorStop(0, a); g.addColorStop(1, b); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = ctx.createRadialGradient(W * .7, H * .75, 0, W * .7, H * .75, W * .9); r.addColorStop(0, glow); r.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = r; ctx.fillRect(0, 0, W, H);
}
function drawClip(ctx, c, o, local, W, H, filt, tr) {
  ctx.save();
  if (tr.alpha != null) ctx.globalAlpha = clamp(tr.alpha);
  if (tr.dx) ctx.translate(tr.dx, 0);
  const el = o?.ok ? o.el : null, sw = el ? (el.videoWidth || el.naturalWidth || 0) : 0, sh = el ? (el.videoHeight || el.naturalHeight || 0) : 0;
  if (!el || !sw || !sh || (el.tagName === "VIDEO" && el.readyState < 2)) { drawBg(ctx, c, W, H); ctx.restore(); return; }
  let f = filt; if (tr.blur) f += ` blur(${tr.blur.toFixed(1)}px)`; ctx.filter = f || "none";
  const r = W / H; let cw = sw, ch = sw / r; if (ch > sh) { ch = sh; cw = sh * r; }
  const z = (c.zoom ? 1 + .14 * ease(clamp(local / Math.max(1, +c.len || 1))) : 1) * (tr.scale || 1); cw /= z; ch /= z;
  const sx = (sw - cw) / 2 * (1 + clamp(+c.px || 0, -1, 1)), sy = (sh - ch) / 2 * (1 + clamp(+c.py || 0, -1, 1));
  if (c.flip) { ctx.translate(W, 0); ctx.scale(-1, 1); }
  ctx.drawImage(el, sx, sy, cw, ch, 0, 0, W, H);
  ctx.restore();
}
// نقاط ثابتة لكل تأثير (نفس الأماكن بكل مرة، لحتى التصدير يطابق المعاينة)
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const PTS = {};
function pts(k, n) { if (!PTS[k]) { const r = rng(k.length * 977 + n * 31); PTS[k] = Array.from({ length: n }, () => ({ x: r(), y: r(), s: r(), v: r(), p: r() * 6.283 })); } return PTS[k]; }
let NOISE = null; const PAT = new WeakMap();
function grain(ctx, t, W, H, s) {
  if (!NOISE) { NOISE = document.createElement("canvas"); NOISE.width = NOISE.height = 192; const c = NOISE.getContext("2d"), d = c.createImageData(192, 192), r = rng(7); for (let i = 0; i < d.data.length; i += 4) { const v = r() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); }
  let p = PAT.get(ctx); if (!p) { p = ctx.createPattern(NOISE, "repeat"); PAT.set(ctx, p); }
  const r = rng(Math.floor(t * 24) + 1), ox = r() * 192, oy = r() * 192;
  ctx.save(); ctx.globalCompositeOperation = "overlay"; ctx.globalAlpha = .55 * s; ctx.translate(-ox, -oy); ctx.fillStyle = p; ctx.fillRect(0, 0, W + 192, H + 192); ctx.restore();
}
function fxUnder(ctx, P, t, W, H) {
  const F = P.fx || {}, u = W / 1080;
  if (F.leak) {
    const x = W * (.25 + .5 * (.5 + .5 * Math.sin(t * .45))), y = H * (.25 + .1 * Math.sin(t * .3)), g = ctx.createRadialGradient(x, y, 0, x, y, W * .95);
    g.addColorStop(0, `rgba(255,150,80,${.42 * F.leak})`); g.addColorStop(.5, `rgba(255,80,120,${.16 * F.leak})`); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.save(); ctx.globalCompositeOperation = "screen"; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
  }
  if (F.bokeh) {
    ctx.save(); ctx.globalCompositeOperation = "screen";
    for (const q of pts("bokeh", 16)) {
      const r = (40 + q.s * 110) * u, span = H + 2 * r, x = q.x * W + Math.sin(t * .25 + q.p) * 40 * u, y = mod(q.y * span - t * (10 + q.v * 26) * u, span) - r;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,210,140,${(.12 + .16 * q.v) * F.bokeh})`); g.addColorStop(.7, `rgba(255,190,120,${(.05 + .06 * q.v) * F.bokeh})`); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    ctx.restore();
  }
  if (F.rain) {
    ctx.save(); ctx.strokeStyle = "rgb(205,228,255)"; ctx.lineWidth = 1.7 * u; ctx.lineCap = "round";
    for (const q of pts("rain", 140)) {
      const len = (22 + q.s * 40) * u, sp = (900 + q.v * 700) * u, x = mod(q.x * W * 1.3 - t * 90 * u, W * 1.3) - W * .15, y = mod(q.y * (H + len) + t * sp, H + len) - len;
      ctx.globalAlpha = (.12 + q.s * .28) * F.rain; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - len * .12, y + len); ctx.stroke();
    }
    ctx.restore();
  }
  if (F.snow) {
    ctx.save(); ctx.fillStyle = "#fff";
    for (const q of pts("snow", 110)) {
      const r = (2 + q.s * 5.5) * u, span = H + 24 * u, y = mod(q.y * span + t * (35 + q.v * 75) * u, span) - 12 * u, x = mod(q.x * W + Math.sin(t * (.6 + q.v * .8) + q.p) * 26 * u, W);
      ctx.globalAlpha = (.45 + q.s * .5) * F.snow; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }
  if (F.sparkle) {
    ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = "#ffe6a8";
    for (const q of pts("spark", 30)) { const a = Math.pow(Math.max(0, Math.sin(t * (1.6 + q.v * 2) + q.p)), 6); if (a < .02) continue; ctx.globalAlpha = a * F.sparkle; star(ctx, q.x * W, q.y * H * .85, (6 + q.s * 16) * u); }
    ctx.restore();
  }
  const vg = F.vignette ?? .6;
  if (vg > 0) {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.hypot(W, H) * .58);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, `rgba(0,0,0,${.7 * vg})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
}
function fxOver(ctx, P, t, W, H, a) {
  const F = P.fx || {};
  if (F.grain) grain(ctx, t, W, H, F.grain);
  if (F.bars) { const h = H * .105 * F.bars; ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, h); ctx.fillRect(0, H - h, W, h); }
  if (P.trans === "flash" && a?.i && a.local < TR.flash) { ctx.save(); ctx.globalAlpha = (1 - a.local / TR.flash) * .9; ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H); ctx.restore(); }
}
// سطر واحد (ممكن ينقسم لأكتر من سطر إذا طويل)
function drawLine(ctx, P, W, H, text, top, st, t) {
  const f = fontOf(P), fs = Math.round(W * f.k * (P.size || 1) * (P.mode === "all" ? .86 : 1)), lh = fs * 1.45;
  ctx.font = f.css(fs); const rtl = AR.test(text); ctx.direction = rtl ? "rtl" : "ltr"; ctx.textBaseline = "top";
  const rows = wrap(ctx, text, W * .84), hgt = rows.length * lh + (P.box ? fs * .6 : 0);
  if (!st || st.alpha <= 0) return hgt;
  ctx.save(); ctx.globalAlpha = st.alpha;
  const cx = W / 2, y0 = top + st.dy * H;
  if (st.scale !== 1) { const cy = y0 + hgt / 2; ctx.translate(cx, cy); ctx.scale(st.scale, st.scale); ctx.translate(-cx, -cy); }
  const widths = rows.map(r => ctx.measureText(r).width);
  if (P.box) { const bw = Math.max(...widths) + fs * 1.1; ctx.fillStyle = P.boxColor || "rgba(12,10,20,.58)"; rrect(ctx, cx - bw / 2, y0 - fs * .05, bw, hgt, fs * .38); ctx.fill(); }
  if (st.blur) ctx.filter = `blur(${(st.blur * W * .012).toFixed(1)}px)`;
  const ink = P.color || "#fff", soft = P.box ? .35 : .78;
  const paint = (s, x, y) => {
    if (P.glow > 0) { ctx.shadowColor = P.glowColor || ink; ctx.shadowBlur = fs * (.35 + .8 * P.glow); ctx.shadowOffsetY = 0; ctx.fillText(s, x, y); }
    ctx.shadowColor = `rgba(0,0,0,${soft})`; ctx.shadowBlur = fs * .2; ctx.shadowOffsetY = fs * .05; ctx.fillText(s, x, y);
  };
  ctx.fillStyle = ink;
  const yy = r => y0 + (P.box ? fs * .3 : 0) + r * lh, edge = r => rtl ? cx + widths[r] / 2 : cx - widths[r] / 2;
  if (st.we < 1e9) {   // كلمة كلمة
    const n = Math.max(1, wordsOf(text).length), sp = ctx.measureText(" ").width; let wi = 0;
    ctx.textAlign = rtl ? "right" : "left";
    rows.forEach((row, r) => {
      let x = edge(r);
      for (const wd of wordsOf(row)) {
        const a = clamp((st.we - wi++ * (st.wd / n)) / .22);
        if (a > 0) { ctx.globalAlpha = st.alpha * a; paint(wd, x, yy(r) + (1 - a) * fs * .25); }
        const ww = ctx.measureText(wd).width; x += rtl ? -(ww + sp) : ww + sp;
      }
    });
  } else if (P.anim === "type" && (st.kf < 1 || st.caret)) {   // آلة كاتبة: حرف حرف ومؤشّر بيرمش
    const all = rows.map(graphemes); let k = Math.round(st.kf * all.reduce((s, g) => s + g.length, 0)), cr = 0, cxp = edge(0);
    ctx.textAlign = rtl ? "right" : "left";
    rows.forEach((row, r) => {
      const g = all[r], n = clamp(k, 0, g.length); k -= g.length; if (n <= 0) return;
      const x = edge(r), part = g.slice(0, n).join(""); paint(part, x, yy(r));
      const pw = ctx.measureText(part).width; cr = r; cxp = rtl ? x - pw : x + pw;
    });
    if (st.caret && (st.kf < 1 || Math.floor(t * 2.2) % 2 === 0)) { ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; const cw = Math.max(2, fs * .07); ctx.fillRect(rtl ? cxp - fs * .1 - cw : cxp + fs * .06, yy(cr) + fs * .12, cw, fs * 1.05); }
  } else { ctx.textAlign = "center"; rows.forEach((row, r) => paint(row, cx, yy(r))); }
  ctx.restore();
  return hgt;
}
function drawText(ctx, P, t, W, H) {
  const ls = P.lines || []; if (!ls.length) return;
  const tm = timing(P), top = H * (P.y ?? 29) / 100;
  if (P.mode === "all") { let y = top; ls.forEach((l, i) => { y += drawLine(ctx, P, W, H, l, y, lineState(P, i, t, tm), t) + W * .018; }); }
  else ls.forEach((l, i) => { const st = lineState(P, i, t, tm); if (st) drawLine(ctx, P, W, H, l, top, st, t); });
}
function drawTag(ctx, P, W, H) {
  if (!P.tag) return;
  const f = fontOf(P), fs = Math.round(W * (P.font === "amiri" ? .06 : P.font === "ui" ? .052 : .068) * (P.tsize || 1)), y = H * (P.tag_y ?? 75) / 100;
  ctx.save(); ctx.font = f.css(fs); ctx.direction = AR.test(P.tag) ? "rtl" : "ltr"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0,0,0,.7)"; ctx.shadowBlur = fs * .2; ctx.shadowOffsetY = fs * .05; ctx.fillStyle = P.tagColor || "rgba(255,255,255,.92)";
  ctx.fillText(P.tag, W / 2, y);
  if (P.heart !== false) heart(ctx, W / 2, y - fs * 1.05, fs * .4);
  ctx.restore();
}
function drawHandle(ctx, P, W, H) {
  ctx.save(); const fs = Math.round(W * .052); ctx.font = `${fs}px Amiri, serif`; ctx.direction = "ltr"; ctx.textAlign = "left"; ctx.textBaseline = "top";
  ctx.fillStyle = "rgba(255,255,255,.63)"; ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = fs * .2; ctx.fillText(P.handleText || "@na_imi_1", W * .05, H * .078); ctx.restore();
}
// حدود إنستغرام: وين بتغطّي الأزرار والكابشن (بالمعاينة بس)
function drawGuides(ctx, W, H) {
  ctx.save(); ctx.fillStyle = "rgba(255,70,110,.16)"; ctx.strokeStyle = "rgba(255,120,150,.8)"; ctx.setLineDash([W * .015, W * .012]); ctx.lineWidth = Math.max(1, W * .003);
  const zones = [[0, H * .8, W, H * .2], [W * .86, H * .42, W * .14, H * .38], [0, H * .42, W * .14, H * .38], [0, 0, W, H * .065]];
  for (const [x, y, w, h] of zones) { ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h); }
  ctx.restore();
}
// بيرسم لحظة وحدة من المشروع
export function render(ctx, P, t, W, H, get, opt = {}) {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.filter = "none";
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
  const a = at(P, t), filt = filterOf(P);
  if (!a) drawBg(ctx, { bg: P.bg }, W, H);
  else {
    const tr = transOf(P, a);
    if (tr && tr.kind !== "flash") {
      drawClip(ctx, tr.prev, get(tr.prev), tr.prevLocal, W, H, filt, {});
      const p = ease(tr.p), k = tr.kind;
      drawClip(ctx, a.c, get(a.c), a.local, W, H, filt, k === "fade" ? { alpha: p } : k === "zoom" ? { alpha: p, scale: 1.25 - .25 * p } : k === "slide" ? { dx: (1 - p) * W * (opt.rtl ? -1 : 1) } : k === "blur" ? { alpha: p, blur: (1 - p) * W * .03 } : {});
    } else drawClip(ctx, a.c, get(a.c), a.local, W, H, filt, {});
  }
  fxUnder(ctx, P, t, W, H);
  drawText(ctx, P, t, W, H);
  drawTag(ctx, P, W, H);
  fxOver(ctx, P, t, W, H, a);
  if (P.handle !== false) drawHandle(ctx, P, W, H);
  if (opt.guides) drawGuides(ctx, W, H);
  ctx.restore();
}

/* ---------- المحرّك: اللقطات، التشغيل، والانتقال لأي لحظة ---------- */
function seekTo(v, t, exact, eng) {
  if (!v.duration || !isFinite(v.duration)) return Promise.resolve();
  t = clamp(t, 0, Math.max(0, v.duration - .05));
  if (Math.abs(v.currentTime - t) < (exact ? .004 : .03) && v.readyState >= 2) return Promise.resolve();
  return new Promise(res => {
    let done = false; const fin = () => { if (done) return; done = true; clearTimeout(to); v.removeEventListener("seeked", onS); res(); };
    // بعد الانتقال منستنى الإطار يبيّن فعلاً (إذا المتصفح بيدعمها)، وإذا ما إجا بنعرف ومنكمّل بدونها
    const onS = () => {
      if (!exact || !v.requestVideoFrameCallback || eng.rvfc === false) return fin();
      let got = false;
      v.requestVideoFrameCallback(() => { got = true; eng.rvfc = true; fin(); });
      setTimeout(() => { if (!got && eng.rvfc === undefined) eng.rvfc = false; fin(); }, eng.rvfc ? 400 : 160);
    };
    const to = setTimeout(fin, exact ? 4000 : 1500);
    v.addEventListener("seeked", onS); v.currentTime = t;
  });
}
export class Engine {
  constructor(cv, opt = {}) { this.cv = cv; this.ctx = cv.getContext("2d"); this.P = null; this.els = new Map(); this.t = 0; this.playing = false; this.guides = false; this.onTime = null; this.raf = 0; this.rvfc = undefined; this.rtl = !!opt.rtl; this.quiet = !!opt.quiet; }
  key(c) { return c.id + "|" + (c.src || "") }
  get(c) { return this.els.get(this.key(c)) || null; }
  setProject(P) {
    this.P = P; const want = new Set();
    for (const c of P.clips || []) { const k = this.key(c); want.add(k); if (!this.els.has(k)) this.els.set(k, this.make(c)); }
    for (const [k, o] of this.els) if (!want.has(k)) { this.drop(o); this.els.delete(k); }
  }
  make(c) {
    if (c.kind === "color" || !c.src) return { el: null, ok: false, dur: 0, p: Promise.resolve(false) };
    const vid = c.kind === "video", el = vid ? document.createElement("video") : new Image(), o = { el, ok: false, dur: 0, w: 0, h: 0 };
    o.p = new Promise(res => {
      const done = ok => { o.ok = ok; if (ok) { o.w = el.videoWidth || el.naturalWidth; o.h = el.videoHeight || el.naturalHeight; o.dur = vid ? el.duration || 0 : 0; } res(ok); if (!this.playing && !this.quiet) this.draw(); };
      if (vid) { el.muted = true; el.defaultMuted = true; el.playsInline = true; el.setAttribute("playsinline", ""); el.preload = "auto"; el.crossOrigin = "anonymous"; el.onloadeddata = () => done(true); el.onerror = () => done(false); }
      else { el.decoding = "async"; el.crossOrigin = "anonymous"; el.onload = () => done(true); el.onerror = () => done(false); }
      el.src = c.src; setTimeout(() => { if (!o.ok) res(false); }, 20000);
    });
    return o;
  }
  drop(o) { try { if (o.el?.tagName === "VIDEO") { o.el.pause(); o.el.removeAttribute("src"); o.el.load(); } } catch {} }
  ready() { return Promise.all([...this.els.values()].map(o => o.p)); }
  srcTime(o, c, local) { const d = o?.dur || 0, st = d && (+c.in || 0) >= d - .2 ? 0 : (+c.in || 0), span = Math.max(.1, (d || 1e9) - st); return st + (local * (+c.speed || 1)) % span; }
  draw(t = this.t) { if (this.P) render(this.ctx, this.P, t, this.cv.width, this.cv.height, c => this.get(c), { guides: this.guides, rtl: this.rtl }); }
  async prepare(t, exact) {
    const a = at(this.P, t); if (!a) return; const need = [[a.c, a.local]], tr = transOf(this.P, a); if (tr && tr.kind !== "flash") need.push([tr.prev, tr.prevLocal]);
    await Promise.all(need.map(async ([c, local]) => { const o = this.get(c); if (!o?.el || o.el.tagName !== "VIDEO") return o?.p; await o.p; if (o.ok) await seekTo(o.el, this.srcTime(o, c, local), exact, this); }));
  }
  async seek(t) { this.t = clamp(t, 0, total(this.P) - 1e-3); const my = ++this._sq; await this.prepare(this.t); if (my === this._sq && !this.playing) this.draw(); this.onTime?.(this.t); }
  play() { if (this.playing || !this.P) return; this.playing = true; this.t0 = performance.now() - this.t * 1000; const loop = () => { if (!this.playing) return; const T = total(this.P); let t = (performance.now() - this.t0) / 1000; if (t >= T) { if (this.once) { this.pause(); this.onEnd?.(); return; } t = 0; this.t0 = performance.now(); } this.t = t; this.drive(t); this.draw(t); this.onTime?.(t); this.raf = requestAnimationFrame(loop); }; this.raf = requestAnimationFrame(loop); }
  pause() { this.playing = false; cancelAnimationFrame(this.raf); for (const o of this.els.values()) if (o.el?.tagName === "VIDEO" && !o.el.paused) o.el.pause(); }
  drive(t) {
    const a = at(this.P, t); if (!a) return; const mine = this.key(a.c);
    for (const [k, o] of this.els) {
      if (o.el?.tagName !== "VIDEO" || !o.ok) continue;
      if (k !== mine) { if (!o.el.paused) o.el.pause(); continue; }
      const want = this.srcTime(o, a.c, a.local); o.el.playbackRate = +a.c.speed || 1;
      if (Math.abs(o.el.currentTime - want) > .35) o.el.currentTime = want;
      if (o.el.paused) o.el.play().catch(() => {});
    }
  }
  destroy() { this.pause(); for (const o of this.els.values()) this.drop(o); this.els.clear(); }
}
Engine.prototype._sq = 0;

// لقطة شاشة صغيرة من الضو والألوان بمكان الكلام (للمساعد)
export function sampleLuma(cv, y0, y1) {
  try {
    const c = document.createElement("canvas"); c.width = 27; c.height = 48; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(cv, 0, 0, 27, 48);
    const d = x.getImageData(0, Math.floor(48 * y0), 27, Math.max(1, Math.ceil(48 * (y1 - y0)))).data; let s = 0;
    for (let i = 0; i < d.length; i += 4) s += .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2];
    return s / (d.length / 4);
  } catch { return -1; }
}
