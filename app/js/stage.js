// معاينة الفيديو متل ما رح يطلع: اللقطة، الكلام سطر ورا سطر، والكلمتين تحت
import { esc } from "./core.js";

const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21l-1.5-1.4C5.4 15 2 12 2 8.4 2 5.4 4.4 3 7.4 3c1.7 0 3.4.8 4.6 2.1C13.2 3.8 14.9 3 16.6 3 19.6 3 22 5.4 22 8.4c0 3.6-3.4 6.6-8.5 11.2z"/></svg>';
export function media(m) {
  if (!m?.src) return '<div class="bgph"></div>';
  return m.kind === "video" ? `<video src="${esc(m.src)}" ${m.poster ? `poster="${esc(m.poster)}"` : ""} muted loop autoplay playsinline preload="metadata"></video>` : `<img src="${esc(m.src)}" alt="" class="kb">`;
}
export function stageHTML(c) {
  const lines = (c.lines || []).filter(x => x.trim()), am = c.font === "amiri" ? " am" : "", all = c.all ? " cl" : "";
  return `<div class="stage ${c.look === "bw" ? "bw" : "warm"}" style="--y:${c.y ?? 29}%;--ty:${c.tag_y ?? 75}%">${media(c.media)}<span class="hd">${esc(c.handle || "@na_imi_1")}</span>
    <div class="ly${am}${all}">${lines.map((l, i) => `<span class="l${i === 0 || c.all ? " on" : ""}">${esc(l)}</span>`).join("")}</div>
    ${c.tag ? `<div class="tg${am}">${HEART}${esc(c.tag)}</div>` : ""}</div>`;
}
// بيقلّب السطور متل كلمات الغنية، وبيوقف لحاله لما تنشال المعاينة
export function animate(root) {
  const st = root.querySelector(".stage"); if (!st || st._t) return;
  let i = 0;
  st._t = setInterval(() => {
    if (!st.isConnected) { clearInterval(st._t); return; }
    const ls = st.querySelectorAll(".ly:not(.cl) .l"); if (ls.length < 2) return;
    ls[i % ls.length].classList.remove("on"); i = (i + 1) % ls.length; ls[i].classList.add("on");
  }, 2400);
}
export function mount(host, c) { host.innerHTML = stageHTML(c); animate(host); }
// تحديث بدون ما ترجع اللقطة تحمّل من أول
export function update(host, c) {
  const st = host.querySelector(".stage"); if (!st) return mount(host, c);
  const cur = st.querySelector("video,img"), want = c.media?.src || "";
  if ((cur?.getAttribute("src") || "") !== want) return mount(host, c);
  st.className = `stage ${c.look === "bw" ? "bw" : "warm"}`; st.style.setProperty("--y", (c.y ?? 29) + "%"); st.style.setProperty("--ty", (c.tag_y ?? 75) + "%");
  const tmp = document.createElement("div"); tmp.innerHTML = stageHTML(c);
  st.querySelector(".ly").replaceWith(tmp.querySelector(".ly"));
  const tg = st.querySelector(".tg"), ntg = tmp.querySelector(".tg");
  if (tg && ntg) tg.replaceWith(ntg); else if (tg) tg.remove(); else if (ntg) st.appendChild(ntg);
}
