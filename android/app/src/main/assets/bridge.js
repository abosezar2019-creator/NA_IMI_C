// يوصل المايك والصوت من أندرويد إلى صفحة التطبيق، لأن WebView ما بيدعمهم لحاله.
(() => {
  const N = window.NaimiNative;
  if (!N) return;
  let rec = null, seq = 0, cur = null;
  class Rec {
    start() { rec = this; this.id = ++seq; N.listen(this.lang || "ar", this.id); }
    abort() { if (rec === this) { rec = null; N.stopListening(); } }
    stop() { this.abort(); }
  }
  window.SpeechRecognition = window.webkitSpeechRecognition = Rec;
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
    getVoices: () => [],
    cancel() { cur = null; N.stopSpeaking(); },
    speak(u) { u.id = ++seq; cur = u; N.speak(String(u.text), u.id); }
  } });
  window.__naimi = {
    text(id, t) { if (rec && rec.id === id) rec.onresult?.({ results: [[{ transcript: t }]] }); },
    end(id, err) {
      if (!rec || rec.id !== id) return;
      const r = rec; rec = null;
      if (err) r.onerror?.({ error: err });
      r.onend?.();
    },
    spoken(id) { if (cur && cur.id === id) { const u = cur; cur = null; u.onend?.(); } }
  };
})();
