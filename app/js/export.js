// التصدير: فيديو MP4 (إطار إطار بـ WebCodecs، أو تسجيل مباشر إذا الجهاز ما بيدعمها)، صورة الغلاف، وشرائح الكاروسيل
import { Engine, total, FPS, fontsReady, render } from "./engine.js";

export const sizeOf = (P, h) => { const r = P.ratio === "4:5" ? 4 / 5 : 9 / 16; return [Math.round(h * r / 2) * 2, h]; };
export const canEncode = () => typeof VideoEncoder !== "undefined" && typeof VideoFrame !== "undefined";
export const canRecord = () => typeof MediaRecorder !== "undefined" && !!HTMLCanvasElement.prototype.captureStream;
const AVC = ["avc1.640028", "avc1.4d0028", "avc1.42e028", "avc1.640032", "avc1.4d0032"];

async function pickCodec(w, h, fps) {
  for (const codec of AVC) {
    const cfg = { codec, width: w, height: h, bitrate: Math.round(w * h * fps * .16), framerate: fps, avc: { format: "avc" }, latencyMode: "quality" };
    try { const s = await VideoEncoder.isConfigSupported(cfg); if (s.supported) return s.config || cfg; } catch {}
  }
  return null;
}
async function engineFor(P, w, h) {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const eng = new Engine(cv, { quiet: true, rtl: document.dir === "rtl" }); eng.setProject(P); await eng.ready(); await fontsReady();
  return { cv, eng };
}
const abort = () => new DOMException("cancelled", "AbortError");

// إطار إطار: بطيء شوي بس دقيق ومتل المعاينة بالضبط
export async function toMP4(P, { h = 1920, fps = FPS, onProgress, signal } = {}) {
  if (!canEncode()) return record(P, { h: Math.min(h, 1280), onProgress, signal });
  let [w, hh] = sizeOf(P, h), cfg = await pickCodec(w, hh, fps);
  if (!cfg && h > 1280) { [w, hh] = sizeOf(P, 1280); cfg = await pickCodec(w, hh, fps); }
  if (!cfg) return record(P, { h: 1280, onProgress, signal });
  const [{ Muxer, ArrayBufferTarget }, { cv, eng }] = await Promise.all([import("./vendor/mp4-muxer.js"), engineFor(P, w, hh)]);
  const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: "avc", width: w, height: hh, frameRate: fps }, fastStart: "in-memory", firstTimestampBehavior: "offset" });
  let err = null;
  const enc = new VideoEncoder({ output: (ch, meta) => muxer.addVideoChunk(ch, meta), error: e => { err = e; } });
  enc.configure(cfg);
  const N = Math.max(1, Math.round(total(P) * fps)), dt = 1e6 / fps;
  try {
    for (let f = 0; f < N; f++) {
      if (signal?.aborted) throw abort(); if (err) throw err;
      const t = f / fps; await eng.prepare(t, true); eng.draw(t);
      const fr = new VideoFrame(cv, { timestamp: Math.round(f * dt), duration: Math.round(dt) });
      enc.encode(fr, { keyFrame: f % (fps * 2) === 0 }); fr.close();
      while (enc.encodeQueueSize > 4) await new Promise(r => setTimeout(r, 6));
      onProgress?.((f + 1) / N);
    }
    await enc.flush(); if (err) throw err;
    muxer.finalize();
    return { blob: new Blob([muxer.target.buffer], { type: "video/mp4" }), ext: "mp4", w, h: hh, how: "webcodecs" };
  } finally { try { enc.close(); } catch {} eng.destroy(); }
}

// تسجيل مباشر من الشاشة (بياخد نفس مدة الفيديو)، للأجهزة يلي ما فيها WebCodecs
export async function record(P, { h = 1280, onProgress, signal } = {}) {
  if (!canRecord()) throw new Error("no-encoder");
  const type = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find(t => MediaRecorder.isTypeSupported?.(t));
  if (!type) throw new Error("no-encoder");
  const [w, hh] = sizeOf(P, h), { cv, eng } = await engineFor(P, w, hh), T = total(P);
  await eng.prepare(0, true); eng.draw(0);
  const stream = cv.captureStream(30), rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8e6 }), parts = [];
  rec.ondataavailable = e => { if (e.data?.size) parts.push(e.data); };
  const done = new Promise(res => { rec.onstop = res; });
  rec.start(250); eng.once = true; eng.t = 0;
  await new Promise((res, rej) => {
    eng.onTime = t => { onProgress?.(Math.min(1, t / T)); if (signal?.aborted) { eng.pause(); rej(abort()); } };
    eng.onEnd = res; eng.play();
  }).finally(() => { try { rec.stop(); } catch {} stream.getTracks().forEach(x => x.stop()); });
  await done; eng.destroy();
  const mp4 = type.startsWith("video/mp4");
  return { blob: new Blob(parts, { type: mp4 ? "video/mp4" : "video/webm" }), ext: mp4 ? "mp4" : "webm", w, h: hh, how: "record" };
}

// صورة وحدة (الغلاف = أول إطار، فيه أول سطر والكلمتين تحت)
export async function toPNG(P, t = 0, h = 1920) {
  const [w, hh] = sizeOf(P, h), { cv, eng } = await engineFor(P, w, hh);
  await eng.prepare(t, true); eng.draw(t); eng.destroy();
  return new Promise(res => cv.toBlob(b => res(b), "image/png"));
}
// شرائح الكاروسيل: كل سطر بشريحة 4:5، والكلمتين تحت عآخر شريحة
export async function toSlides(P) {
  const S = { ...P, ratio: "4:5", mode: "all", anim: "none", hook: true }, n = Math.max(1, P.lines.length), out = [];
  const w = 1080, h = 1350, { cv, eng } = await engineFor(S, w, h), ctx = cv.getContext("2d");
  for (let i = 0; i < n; i++) {
    const one = { ...S, lines: [P.lines[i]], tag: i === n - 1 ? P.tag : "", y: Math.max(P.y ?? 36, 30) }, t = Math.min(total(P) - .05, i * total(P) / n + .2);
    eng.P = one; await eng.prepare(t, true); render(ctx, one, t, w, h, c => eng.get(c), {});
    out.push(await new Promise(res => cv.toBlob(b => res(b), "image/png")));
  }
  eng.destroy(); return out;
}
