#!/usr/bin/env python3
"""يجيب لقطات مرخّصة (Pixabay أو Pexels) للفيديوهات يلي بدها لقطة، ويطلّع الفيديو بالقالب، ويرفعه على GitHub Release،
ويحدّث videos.json وsources.md. بيشتغل من workflow ‏.github/workflows/clips.yml.
المفاتيح (أسرار بالمستودع): PIXABAY_KEY و/أو PEXELS_KEY. إذا الاتنين موجودين، Pexels أول وPixabay احتياط.

حقول اختيارية بكل فيديو بـ videos.json للتحكم:
  "pick": 0        أي نتيجة ياخد من نتائج البحث (بعد الفلترة والترتيب)
  "reject": [id]   لقطات مرفوضة (ما تنعاد)
  "y": 29          مكان النص من فوق بالمئة
  "redo": true     أعد اختيار اللقطة لفيديو جاهز (بيتشال تلقائياً بعد الشغل)
  "rerender": true أعد تركيب نفس اللقطة بالكلام الحالي (بعد ما يتغيّر النص أو اللون)، وبيتشال بعد الشغل
  "lyrics": [..]   سطور بتطلع وحدة ورا التانية متل كلمات الغنية (بدل line1 وline2 عالشاشة)
  "tag": "إلك وبس" كلمتين أو تلاتة ثابتين تحت الشاشة مع قلب صغير
  "tag_y": 75      مكان الكلمتين من فوق بالمئة (إذا وقعوا على شي مضوي باللقطة)
  "len": 12        مدة الفيديو بالثواني (افتراضياً من مدة اللقطة، ومع lyrics حوالي 3 ثواني لكل سطر)
  "clip_id": "pixabay-v-140897"  لقطة بعينها من مكتبة التطبيق (pixabay|pexels)-(v فيديو|p صورة)-رقم، أو رابط صفحتها.
                   بتنستعمل بدل البحث (مع needs-clip أو redo)، وبتنشال بعد الشغل لأنو المصدر بينسجّل بـ source.
  "font": "amiri"  خط الكلام (ruqaa افتراضياً)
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
def pixabay_clip(h, strict=True):
    sizes = [s for s in (h.get("videos") or {}).values() if s.get("url") and s.get("width") and s.get("height")]
    if not sizes:
        return None
    portrait = [s for s in sizes if s["height"] > s["width"]]
    if portrait:
        hd = [s for s in portrait if s["height"] >= 1920]
        s = min(hd, key=lambda s: s["height"]) if hd else max(portrait, key=lambda s: s["height"])
        if strict and s["height"] < 1280:
            return None
    else:
        s = max(sizes, key=lambda s: s["height"])  # أفقي: القالب بيقصّ النص، فبدنا دقة عالية
        if strict and s["height"] < 1080:
            return None
    return clip("Pixabay", h["id"], h["pageURL"], h.get("user"), h.get("duration"), s["url"], s["width"], s["height"])


def pixabay_search(q):
    # film بس: الرسوم والأنيميشن ما بتشبه ستايل الحساب الواقعي
    res = get_json("https://pixabay.com/api/videos/?" + urllib.parse.urlencode({"key": PIXABAY, "q": q[:100], "per_page": 50, "safesearch": "true", "video_type": "film"}))
    out = [c for c in map(pixabay_clip, res.get("hits", [])) if c]
    # عمودي أول، بعدين أفقي 4K، بعدين الباقي
    return sorted(out, key=lambda c: (0 if c["h"] > c["w"] else 1 if c["h"] >= 2160 else 2))


def same_clip(v):
    """نفس اللقطة يلي مسجّلة بالفيديو (لإعادة التركيب بكلام جديد)."""
    src = str(v.get("source") or "")
    if m := re.search(r"pixabay\.com/videos/id-(\d+)/?$", src):
        if not PIXABAY:
            return None
        hits = get_json("https://pixabay.com/api/videos/?" + urllib.parse.urlencode({"key": PIXABAY, "id": m.group(1)})).get("hits", [])
        return pixabay_clip(hits[0], strict=False) if hits else None
    if m := re.search(r"pexels\.com/video/.*-(\d+)/?$", src):
        return clip("Pexels", m.group(1), src, v.get("credit"), 99, f"https://www.pexels.com/download/video/{m.group(1)}/", 0, 0)
    return by_key(src)  # صورة من المكتبة


def clip_key(s):
    """مفتاح لقطة من المكتبة (pixabay-v-123) أو من رابط صفحتها على Pixabay أو Pexels."""
    s = str(s or "").strip()
    if m := re.match(r"^(pixabay|pexels)-(v|p)-(\d+)$", s):
        return m.groups()
    if m := re.search(r"pixabay\.com/(?:[a-z]{2}/)?(videos|photos)/(?:[^/]*-)?(?:id-)?(\d+)/?", s):
        return "pixabay", "v" if m.group(1) == "videos" else "p", m.group(2)
    if m := re.search(r"pexels\.com/(?:[a-z-]+/)?(video|photo)/(?:[^/]*-)?(\d+)/?", s):
        return "pexels", "v" if m.group(1) == "video" else "p", m.group(2)
    return None


def by_key(s):
    """نفس اللقطة يلي اختارها صاحب الحساب من المكتبة."""
    k = clip_key(s)
    if not k:
        return None
    prov, kind, id_ = k
    if prov == "pixabay":
        if not PIXABAY:
            return None
        if kind == "v":
            hits = get_json("https://pixabay.com/api/videos/?" + urllib.parse.urlencode({"key": PIXABAY, "id": id_})).get("hits", [])
            return pixabay_clip(hits[0], strict=False) if hits else None
        hits = get_json("https://pixabay.com/api/?" + urllib.parse.urlencode({"key": PIXABAY, "id": id_})).get("hits", [])
        if not hits:
            return None
        h = hits[0]
        return {**clip("Pixabay", id_, h["pageURL"], h.get("user"), 99, h.get("largeImageURL") or h["webformatURL"],
                       h.get("imageWidth", 0), h.get("imageHeight", 0)), "photo": True}
    if kind == "v":
        if PEXELS:
            v = get_json(f"https://api.pexels.com/videos/videos/{id_}", {"Authorization": PEXELS})
            f = pexels_file(v)
            if f:
                return clip("Pexels", id_, v["url"], (v.get("user") or {}).get("name"), v.get("duration"), f["link"], f["width"], f["height"])
        return clip("Pexels", id_, f"https://www.pexels.com/video/{id_}/", None, 99, f"https://www.pexels.com/download/video/{id_}/", 0, 0)
    if not PEXELS:
        return None
    p = get_json(f"https://api.pexels.com/v1/photos/{id_}", {"Authorization": PEXELS})
    return {**clip("Pexels", id_, p["url"], p.get("photographer"), 99, p["src"]["original"], p.get("width", 0), p.get("height", 0)), "photo": True}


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
            if v.get("clip_id"):
                try:
                    pv = by_key(v["clip_id"])
                except Exception as e:
                    pv = None; print(f"فيديو {v['n']}: ما قدرت جيب اللقطة {v['clip_id']} ({e})")
                if not pv:
                    print(f"فيديو {v['n']}: اللقطة {v['clip_id']} مش متاحة (أو مفتاحها ناقص)."); continue
            else:
                c = candidates(v.get("search") or "night", set(v.get("reject", [])), used)
                if not c:
                    print(f"فيديو {v['n']}: ما لقيت لقطة مناسبة لـ «{v.get('search')}». جرّب كلمات بحث تانية."); continue
                pv = c[min(int(v.get("pick", 0)), len(c) - 1)]
        elif v.get("rerender") or (v["status"] == "ready" and not has_url and "pexels.com/video/" in src):
            # نفس اللقطة: إما الكلام تغيّر، أو فيديو جاهز ما إله رابط فمنعيد تطليعه بنفس الإعدادات
            try:
                pv = same_clip(v)
            except Exception as e:
                pv = None; print(f"فيديو {v['n']}: ما قدرت لاقي اللقطة ({e})")
            if not pv:
                print(f"فيديو {v['n']}: ما في مصدر بعرف رجّع منه نفس اللقطة."); continue
            keep_render = not v.get("rerender")
        else:
            continue
        tag = f"{pv['provider'].lower()}-{'photo-' if pv.get('photo') else ''}{pv['id']}"
        raw = ROOT / f"media/raw/{tag}.{'jpg' if pv.get('photo') else 'mp4'}"
        out = ROOT / f"media/output/{v['n']:02d}-{tag}.mp4"
        raw.parent.mkdir(parents=True, exist_ok=True); out.parent.mkdir(parents=True, exist_ok=True)
        try:
            with urllib.request.urlopen(urllib.request.Request(pv["link"], headers=UA), timeout=300) as r:
                raw.write_bytes(r.read())
        except Exception as e:
            print(f"فيديو {v['n']}: ما قدرت نزّل اللقطة ({e})"); continue
        lyrics = [l for l in v.get("lyrics") or [] if l.strip()]
        if lyrics:
            v["line1"], v["line2"] = lyrics[0], (lyrics[1] if len(lyrics) > 1 else "")
        n_len = v.get("len") or (min(15, max(10, 3 * len(lyrics))) if lyrics else max(8, min(12, int(pv["duration"]))))
        flags = v["render"] if keep_render and v.get("render") else \
            f"--look {v.get('look', 'warm')} --len {int(n_len)} --y {int(v.get('y', 29))}" + \
            (f" --font {v['font']}" if v.get("font") in ("amiri",) else "")
        text = [*lyrics, "--lyrics"] if lyrics else [v["line1"], v["line2"]]
        if v.get("tag"):
            text += ["--tag", v["tag"], "--tagy", str(int(v.get("tag_y", 75)))]
        sh("bash", ".claude/scripts/make-status.sh", str(raw), *text, *flags.split(), "--out", str(out))
        sh("gh", "release", "upload", TAG, str(out), "--clobber")
        if src:
            dropped.add(src)  # سطر المصدر القديم بينشال وبينكتب من جديد باللقطة والكلام الحاليين
        v.update(status="ready", clip=str(raw.relative_to(ROOT)), source=pv["url"], provider=pv["provider"],
                 output=f"https://github.com/{REPO}/releases/download/{TAG}/{out.name}", render=flags, review="pending")
        if pv["user"]:
            v["credit"] = pv["user"]
        v.pop("redo", None); v.pop("rerender", None); v.pop("clip_id", None)
        used.add(pv["id"])
        done.append((v, pv))
        print(f"فيديو {v['n']}: جاهز من {pv['provider']} {pv['id']} ({pv['user']})")
    if not done:
        print("ما في فيديوهات بدها شغل."); return 0
    VJ.write_text(dump(data))
    s = "".join(l for l in SRC.read_text().splitlines(keepends=True) if not any(u in l for u in dropped))
    for v, pv in done:
        if pv["url"] not in s:
            words = " / ".join(v.get("lyrics") or []) or f"{v['line1']} {v['line2']}"
            s = s.rstrip("\n") + f"\n| {v['n']:02d} — {words} | {v.get('shot', '')} | {pv['user'] or v.get('credit', '')} على {pv['provider']}: {pv['url']} | {LICENSE[pv['provider']]} |\n"
    SRC.write_text(s)
    return 0


if __name__ == "__main__":
    sys.exit(main())
