#!/usr/bin/env python3
"""يجيب لقطات مرخّصة (Pixabay أو Pexels) للفيديوهات يلي بدها لقطة، ويطلّع الفيديو بالقالب، ويرفعه على GitHub Release،
ويحدّث videos.json وsources.md. بيشتغل من workflow ‏.github/workflows/clips.yml.
المفاتيح (أسرار بالمستودع): PIXABAY_KEY و/أو PEXELS_KEY. إذا الاتنين موجودين، Pexels أول وPixabay احتياط.

حقول اختيارية بكل فيديو بـ videos.json للتحكم:
  "pick": 0        أي نتيجة ياخد من نتائج البحث (بعد الفلترة والترتيب)
  "reject": [id]   لقطات مرفوضة (ما تنعاد)
  "y": 29          مكان النص من فوق بالمئة
  "redo": true     أعد اختيار اللقطة لفيديو جاهز (بيتشال تلقائياً بعد الشغل)
"""
import json, os, re, subprocess, sys, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ACC = ROOT / "content/accounts/na_imi_1"
VJ, SRC = ACC / "videos.json", ACC / "sources.md"
PEXELS = os.environ.get("PEXELS_KEY", "").strip()
PIXABAY = os.environ.get("PIXABAY_KEY", "").strip()
REPO = os.environ.get("GITHUB_REPOSITORY", "")
TAG = "videos"
UA = {"User-Agent": "Mozilla/5.0 (compatible; na-imi-clips/1.1)"}
LICENSE = {
    "Pexels": "Pexels License (استخدام مجاني، تجاري مسموح، الإشارة للمصدر غير مطلوبة)",
    "Pixabay": "Pixabay Content License (استخدام مجاني، تجاري مسموح، الإشارة للمصدر غير مطلوبة)",
}


def get_json(url, headers=None):
    with urllib.request.urlopen(urllib.request.Request(url, headers={**UA, **(headers or {})}), timeout=60) as r:
        return json.load(r)


def clip(provider, id_, url, user, duration, link, w, h):
    return {"provider": provider, "id": int(id_), "url": url, "user": user, "duration": duration or 0, "link": link, "w": w, "h": h}


# ---------- Pexels ----------
def pexels_file(v):
    files = [f for f in v.get("video_files", []) if f.get("file_type") == "video/mp4" and f.get("height") and f["height"] >= f.get("width", 0)]
    if not files:
        return None
    hd = [f for f in files if f["height"] >= 1920]
    return min(hd, key=lambda f: f["height"]) if hd else max(files, key=lambda f: f["height"])


def pexels_search(q):
    res = get_json("https://api.pexels.com/videos/search?" + urllib.parse.urlencode({"query": q, "orientation": "portrait", "per_page": 20}), {"Authorization": PEXELS})
    out = []
    for v in res.get("videos", []):
        f = pexels_file(v)
        if f and v["height"] > v["width"]:
            out.append(clip("Pexels", v["id"], v["url"], v.get("user", {}).get("name"), v.get("duration"), f["link"], f["width"], f["height"]))
    return out


# ---------- Pixabay ----------
def pixabay_search(q):
    # film بس: الرسوم والأنيميشن ما بتشبه ستايل الحساب الواقعي
    res = get_json("https://pixabay.com/api/videos/?" + urllib.parse.urlencode({"key": PIXABAY, "q": q[:100], "per_page": 50, "safesearch": "true", "video_type": "film"}))
    out = []
    for h in res.get("hits", []):
        sizes = [s for s in (h.get("videos") or {}).values() if s.get("url") and s.get("width") and s.get("height")]
        if not sizes:
            continue
        portrait = [s for s in sizes if s["height"] > s["width"]]
        if portrait:
            hd = [s for s in portrait if s["height"] >= 1920]
            s = min(hd, key=lambda s: s["height"]) if hd else max(portrait, key=lambda s: s["height"])
            if s["height"] < 1280:
                continue
        else:
            s = max(sizes, key=lambda s: s["height"])  # أفقي: القالب بيقصّ النص، فبدنا دقة عالية
            if s["height"] < 1080:
                continue
        out.append(clip("Pixabay", h["id"], h["pageURL"], h.get("user"), h.get("duration"), s["url"], s["width"], s["height"]))
    # عمودي أول، بعدين أفقي 4K، بعدين الباقي
    return sorted(out, key=lambda c: (0 if c["h"] > c["w"] else 1 if c["h"] >= 2160 else 2))


def candidates(q, reject, used):
    out = []
    for name, key, fn in (("Pexels", PEXELS, pexels_search), ("Pixabay", PIXABAY, pixabay_search)):
        if not key or out:
            continue
        try:
            out = [c for c in fn(q) if c["id"] not in reject and c["id"] not in used and c["duration"] >= 7]
        except Exception as e:  # مفتاح غلط أو الخدمة واقفة: جرّب التانية
            print(f"{name}: ما زبط البحث ({e})")
    return out


def dump(d):
    """نفس شكل الملف: كل فيديو بسطر واحد."""
    j = lambda x: json.dumps(x, ensure_ascii=False)
    prof = lambda p: "{\n" + ",\n".join(f"    {j(k)}: {j(v)}" for k, v in p.items()) + "\n  }"
    head = ",\n".join(f"  {j(k)}: {prof(v) if k == 'profile' else j(v)}" for k, v in d.items() if k != "videos")
    vids = ",\n".join("    " + j(v) for v in d["videos"])
    return "{\n" + head + ",\n  \"videos\": [\n" + vids + "\n  ]\n}\n"


def sh(*a):
    subprocess.run(a, check=True, cwd=ROOT)


def main():
    if not (PEXELS or PIXABAY):
        print("ما في PIXABAY_KEY ولا PEXELS_KEY: ما في شي ينعمل. حط المفتاح بإعدادات المستودع (Secrets → Actions).")
        return 0
    data = json.loads(VJ.read_text())
    used = {int(m) for m in re.findall(r"-(\d+)/?$", " ".join(str(v.get("source") or "") for v in data["videos"]))}
    done, dropped = [], set()
    if subprocess.run(["gh", "release", "view", TAG], cwd=ROOT, capture_output=True).returncode:
        sh("gh", "release", "create", TAG, "--title", "فيديوهات NA_IMI", "--notes", "فيديوهات جاهزة للنشر على @na_imi_1. مصدر كل لقطة بـ content/accounts/na_imi_1/sources.md.")
    for v in sorted(data["videos"], key=lambda x: -x["n"]):
        src = str(v.get("source") or "")
        has_url = str(v.get("output") or "").startswith("https://")
        keep_render = False
        if v["status"] == "needs-clip" or v.get("redo"):
            if v.get("redo") and (m := re.search(r"-(\d+)/?$", src)):
                v.setdefault("reject", []).append(int(m.group(1)))
                used.discard(int(m.group(1)))
            c = candidates(v.get("search") or "night", set(v.get("reject", [])), used)
            if not c:
                print(f"فيديو {v['n']}: ما لقيت لقطة مناسبة لـ «{v.get('search')}». جرّب كلمات بحث تانية."); continue
            pv = c[min(int(v.get("pick", 0)), len(c) - 1)]
        elif v["status"] == "ready" and not has_url and (m := re.search(r"pexels\.com/video/.*-(\d+)/?$", src)):
            # فيديو جاهز بس ما إله رابط: منجيب نفس اللقطة ومنعيد تطليعه بنفس الإعدادات
            pv = clip("Pexels", m.group(1), src, v.get("credit"), 99, f"https://www.pexels.com/download/video/{m.group(1)}/", 0, 0)
            keep_render = True
        else:
            continue
        tag = f"{pv['provider'].lower()}-{pv['id']}"
        raw = ROOT / f"media/raw/{tag}.mp4"
        out = ROOT / f"media/output/{v['n']:02d}-{tag}.mp4"
        raw.parent.mkdir(parents=True, exist_ok=True); out.parent.mkdir(parents=True, exist_ok=True)
        try:
            with urllib.request.urlopen(urllib.request.Request(pv["link"], headers=UA), timeout=300) as r:
                raw.write_bytes(r.read())
        except Exception as e:
            print(f"فيديو {v['n']}: ما قدرت نزّل اللقطة ({e})"); continue
        flags = v["render"] if keep_render and v.get("render") else \
            f"--look {v.get('look', 'warm')} --len {max(8, min(12, int(pv['duration'])))} --y {int(v.get('y', 29))}"
        sh("bash", ".claude/scripts/make-status.sh", str(raw), v["line1"], v["line2"], *flags.split(), "--out", str(out))
        sh("gh", "release", "upload", TAG, str(out), "--clobber")
        if src and src != pv["url"]:
            dropped.add(src)  # اللقطة القديمة ما عاد رح تنزل، فبتنشال من المصادر
        v.update(status="ready", clip=str(raw.relative_to(ROOT)), source=pv["url"], provider=pv["provider"],
                 output=f"https://github.com/{REPO}/releases/download/{TAG}/{out.name}", render=flags, review="pending")
        if pv["user"]:
            v["credit"] = pv["user"]
        v.pop("redo", None)
        used.add(pv["id"])
        done.append((v, pv))
        print(f"فيديو {v['n']}: جاهز من {pv['provider']} {pv['id']} ({pv['user']})")
    if not done:
        print("ما في فيديوهات بدها شغل."); return 0
    VJ.write_text(dump(data))
    s = "".join(l for l in SRC.read_text().splitlines(keepends=True) if not any(u in l for u in dropped))
    for v, pv in done:
        if pv["url"] not in s:
            s = s.rstrip("\n") + f"\n| {v['n']:02d} — {v['line1']} {v['line2']} | {v.get('shot', '')} | {pv['user']} على {pv['provider']}: {pv['url']} | {LICENSE[pv['provider']]} |\n"
    SRC.write_text(s)
    return 0


if __name__ == "__main__":
    sys.exit(main())
