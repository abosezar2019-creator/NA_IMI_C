#!/usr/bin/env python3
"""كشّاف اللقطات: بيعبّي مكتبة لقطات وصور مرخّصة لحساب @na_imi_1.

بيدوّر على Pixabay و/أو Pexels (مفاتيح PIXABAY_KEY وPEXELS_KEY) حسب:
  1. طلبات صاحب الحساب المفتوحة بـ content/library/wishes.json (إذا في، بيشتغل عليها بس)،
  2. وإلا المحاور بـ content/library/themes.json.
لكل لقطة جديدة: صورة مصغّرة (‎<key>.jpg‎) ومعاينة قصيرة (‎<key>.mp4‎، أو ‎<key>-b.jpg‎ للصور)،
بترتفع على GitHub Release اسمه "library"، والمعلومات (المصدر، المصوّر، الرخصة) بتنكتب بـ library.json بحالة review: pending.
وبيعمل لوحة مراجعة (review-sheet-N.jpg) فيها كل اللقطات يلي لسا ما انشافت، لأنو كل لقطة لازم تنشاف بالعين
قبل ما توصل لصاحب الحساب. بعد المراجعة:
  python3 .claude/scripts/library.py review --ok 1-12,15 --no 13,14     (أو --ok rest: كل الباقي)

بيشتغل من .github/workflows/library.yml. بدون مفاتيح ما بيعمل شي.
"""
import argparse, datetime, json, os, re, subprocess, sys, tempfile, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LIB = ROOT / "content/library"
THEMES, ITEMS, WISHES = LIB / "themes.json", LIB / "library.json", LIB / "wishes.json"
VJ = ROOT / "content/accounts/na_imi_1/videos.json"
PIXABAY = os.environ.get("PIXABAY_KEY", "").strip()
PEXELS = os.environ.get("PEXELS_KEY", "").strip()
REL = "library"
MAX_NEW = int(os.environ.get("LIB_MAX", "36"))
UA = {"User-Agent": "Mozilla/5.0 (compatible; na-imi-scout/1.0)"}
LICENSE = {"Pixabay": "Pixabay Content License", "Pexels": "Pexels License"}
FONT = ROOT / ".claude/fonts/Amiri-Bold.ttf"
KEY_RE = re.compile(r"^(pixabay|pexels)-(v|p)-(\d+)$")


def get_json(url, headers=None):
    with urllib.request.urlopen(urllib.request.Request(url, headers={**UA, **(headers or {})}), timeout=60) as r:
        return json.load(r)


def today():
    return datetime.date.today().isoformat()


# ---------- البحث: كل نتيجة بترجع بنفس الشكل، و"get" رابط نسخة صغيرة للمعاينة (ما بينحفظ) ----------
def good_video(w, h, dur):
    # عمودي بدقة كويسة، أو أفقي 4K (القالب بيقصّ النص منه وبدنا تضل حادة)
    return (dur or 0) >= 7 and ((h > w and h >= 1280) or (w >= h and h >= 2160))


def pixabay_videos(q):
    res = get_json("https://pixabay.com/api/videos/?" + urllib.parse.urlencode(
        {"key": PIXABAY, "q": q[:100], "per_page": 50, "safesearch": "true", "video_type": "film"}))
    out = []
    for h in res.get("hits", []):
        sizes = [s for s in (h.get("videos") or {}).values() if s.get("url") and s.get("width") and s.get("height")]
        if not sizes:
            continue
        best = max(sizes, key=lambda s: s["height"] * s["width"])
        small = min(sizes, key=lambda s: s["height"] * s["width"])
        if not good_video(best["width"], best["height"], h.get("duration")):
            continue
        out.append({"key": f"pixabay-v-{h['id']}", "kind": "video", "provider": "Pixabay", "id": h["id"], "page": h["pageURL"],
                    "user": h.get("user"), "user_url": f"https://pixabay.com/users/{h.get('user')}-{h.get('user_id')}/",
                    "tags": h.get("tags", ""), "w": best["width"], "h": best["height"], "dur": h.get("duration", 0), "get": small["url"]})
    return sorted(out, key=lambda c: 0 if c["h"] > c["w"] else 1)


def pixabay_photos(q):
    res = get_json("https://pixabay.com/api/?" + urllib.parse.urlencode(
        {"key": PIXABAY, "q": q[:100], "image_type": "photo", "orientation": "vertical", "safesearch": "true",
         "per_page": 40, "min_width": 1080, "min_height": 1600}))
    return [{"key": f"pixabay-p-{h['id']}", "kind": "photo", "provider": "Pixabay", "id": h["id"], "page": h["pageURL"],
             "user": h.get("user"), "user_url": f"https://pixabay.com/users/{h.get('user')}-{h.get('user_id')}/",
             "tags": h.get("tags", ""), "w": h.get("imageWidth", 0), "h": h.get("imageHeight", 0), "dur": 0,
             "get": h.get("largeImageURL") or h.get("webformatURL")} for h in res.get("hits", [])]


def pexels_videos(q):
    res = get_json("https://api.pexels.com/videos/search?" + urllib.parse.urlencode(
        {"query": q, "orientation": "portrait", "per_page": 30}), {"Authorization": PEXELS})
    out = []
    for v in res.get("videos", []):
        files = [f for f in v.get("video_files", []) if f.get("file_type") == "video/mp4" and f.get("width") and f.get("height")]
        if not files or not good_video(v.get("width", 0), v.get("height", 0), v.get("duration")):
            continue
        small = min(files, key=lambda f: abs(min(f["width"], f["height"]) - 540))
        out.append({"key": f"pexels-v-{v['id']}", "kind": "video", "provider": "Pexels", "id": v["id"], "page": v["url"],
                    "user": (v.get("user") or {}).get("name"), "user_url": (v.get("user") or {}).get("url"),
                    "tags": q, "w": v["width"], "h": v["height"], "dur": v.get("duration", 0), "get": small["link"]})
    return out


def pexels_photos(q):
    res = get_json("https://api.pexels.com/v1/search?" + urllib.parse.urlencode(
        {"query": q, "orientation": "portrait", "per_page": 30}), {"Authorization": PEXELS})
    return [{"key": f"pexels-p-{p['id']}", "kind": "photo", "provider": "Pexels", "id": p["id"], "page": p["url"],
             "user": p.get("photographer"), "user_url": p.get("photographer_url"), "tags": p.get("alt") or q,
             "w": p.get("width", 0), "h": p.get("height", 0), "dur": 0, "get": (p.get("src") or {}).get("portrait")}
            for p in res.get("photos", []) if p.get("height", 0) >= 1600]


def search(q, kind, turn):
    """بيدوّر بالمصدر المتاح؛ إذا الاتنين متاحين بيتناوبوا (turn)، وإذا واحد ما لقى بيجرّب التاني."""
    order = [("Pixabay", PIXABAY), ("Pexels", PEXELS)]
    order = [o for o in (order if turn % 2 == 0 else order[::-1]) if o[1]]
    for name, _ in order:
        fn = {("Pixabay", "video"): pixabay_videos, ("Pixabay", "photo"): pixabay_photos,
              ("Pexels", "video"): pexels_videos, ("Pexels", "photo"): pexels_photos}[(name, kind)]
        try:
            res = fn(q)
        except Exception as e:  # مفتاح غلط أو الخدمة واقفة
            print(f"{name} ({q}): ما زبط البحث ({e})")
            continue
        if res:
            return res
    return []


# ---------- المعاينات ----------
def ff(*a):
    return subprocess.run(["ffmpeg", "-v", "error", "-y", *a], capture_output=True).returncode == 0


def make_assets(c, out):
    """بينزّل نسخة صغيرة وبيعمل منها صورة مصغّرة 270×480 ومعاينة (فيديو 4 ثواني 360×640، أو صورة 540×960)."""
    crop = lambda w, h: f"scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h}"
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / ("in.mp4" if c["kind"] == "video" else "in.jpg")
        try:
            with urllib.request.urlopen(urllib.request.Request(c["get"], headers=UA), timeout=180) as r:
                src.write_bytes(r.read())
        except Exception as e:
            print(f"{c['key']}: ما قدرت نزّل ({e})"); return []
        thumb = out / f"{c['key']}.jpg"
        if c["kind"] == "video":
            prev = out / f"{c['key']}.mp4"
            ok = ff("-ss", "1", "-i", str(src), "-frames:v", "1", "-vf", crop(270, 480), "-q:v", "5", str(thumb)) and \
                ff("-ss", "0.5", "-t", "4", "-i", str(src), "-an", "-vf", crop(360, 640) + ",fps=24", "-c:v", "libx264",
                   "-preset", "veryfast", "-crf", "31", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(prev))
            # للمراجعة: 3 لقطات من أول ونص وآخر المقطع (القالب بياخد لحد 15 ثانية منه)
            dur = min(float(c.get("dur") or 10), 15.0)
            parts = [Path(tmp) / f"r{i}.jpg" for i in range(3)]
            strip = out / f"{c['key']}-r.jpg"
            if ok and all(ff("-ss", f"{dur * t:.2f}", "-i", str(src), "-frames:v", "1", "-vf", crop(120, 213), "-q:v", "4", str(f))
                          for f, t in zip(parts, (0.15, 0.5, 0.85))):
                if ff(*sum((["-i", str(f)] for f in parts), []), "-filter_complex", "hstack=inputs=3", "-q:v", "4", str(strip)):
                    return [thumb, prev, strip]
        else:
            prev = out / f"{c['key']}-b.jpg"
            ok = ff("-i", str(src), "-frames:v", "1", "-vf", crop(270, 480), "-q:v", "5", str(thumb)) and \
                ff("-i", str(src), "-frames:v", "1", "-vf", crop(540, 960), "-q:v", "4", str(prev))
        return [thumb, prev] if ok else []


def review_sheets(pending, thumbs_dir, out):
    """لوحة مراجعة: 4 بكل صف. الفيديو 3 لقطات (أول، نص، آخر)، والصورة لحالها. الرقم فوق كل وحدة (P = صورة)."""
    sheets, per = [], 32
    for s in range(0, len(pending), per):
        part = pending[s:s + per]
        with tempfile.TemporaryDirectory() as tmp:
            n = 0
            for it in part:
                strip, thumb = thumbs_dir / f"{it['key']}-r.jpg", thumbs_dir / f"{it['key']}.jpg"
                src = strip if strip.is_file() else thumb
                if not src.is_file():
                    continue
                label = f"{it['no']}{' P' if it['kind'] == 'photo' else ''}"
                ff("-i", str(src), "-vf", "scale=720:426:force_original_aspect_ratio=decrease,pad=720:426:(ow-iw)/2:(oh-ih)/2:color=0x111111,drawtext=fontfile='"
                   f"{FONT}':text='{label}':x=10:y=8:fontsize=44:fontcolor=white:box=1:boxcolor=black@0.7:boxborderw=8",
                   str(Path(tmp) / f"s{n:03d}.jpg"))
                n += 1
            if not n:
                continue
            while n % 4:  # آخر صف بيتعبّى بمربعات فاضية
                ff("-f", "lavfi", "-i", "color=c=0x111111:s=720x426", "-frames:v", "1", str(Path(tmp) / f"s{n:03d}.jpg")); n += 1
            f = out / f"review-sheet-{len(sheets) + 1}.jpg"
            if ff("-framerate", "1", "-i", str(Path(tmp) / "s%03d.jpg"), "-vf", f"tile=4x{n // 4}:padding=6:color=0x333333",
                  "-frames:v", "1", "-q:v", "3", str(f)):
                sheets.append(f)
    return sheets


def gh(*a, check=True):
    return subprocess.run(["gh", *a], cwd=ROOT, capture_output=True, text=True, check=check)


def upload(files):
    if gh("release", "view", REL, check=False).returncode:
        gh("release", "create", REL, "--title", "مكتبة لقطات NA_IMI",
           "--notes", "معاينات مكتبة اللقطات (صور مصغّرة ومقاطع قصيرة). المصدر والرخصة لكل وحدة بـ content/library/library.json.")
    for i in range(0, len(files), 20):
        gh("release", "upload", REL, *map(str, files[i:i + 20]), "--clobber")


def load(p):
    return json.loads(p.read_text())


def save(p, d):
    p.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n")


def scout():
    if not (PIXABAY or PEXELS):
        print("ما في PIXABAY_KEY ولا PEXELS_KEY: ما في شي ينعمل."); return 0
    lib, themes, wishes = load(ITEMS), load(THEMES), load(WISHES)
    vids = load(VJ)["videos"] if VJ.is_file() else []
    used = {f"pixabay-v-{m}" for v in vids for m in re.findall(r"pixabay\.com/videos/id-(\d+)", str(v.get("source") or ""))}
    used |= {f"pexels-v-{m}" for v in vids for m in re.findall(r"pexels\.com/video/.*-(\d+)/?$", str(v.get("source") or ""))}
    seen = {it["key"] for it in lib["items"]} | set(lib.get("rejected", [])) | used
    # الشغل: طلبات صاحب الحساب أول، وإلا المحاور (الأقل لقطات أول)
    jobs = []
    open_w = [w for w in wishes["wishes"] if w.get("status", "open") == "open"]
    for w in open_w:
        jobs.append({"theme": "wish", "label": w.get("label") or w["q"], "q": [w["q"]], "kind": w.get("kind", "video"), "n": int(w.get("n", 4)), "wish": w})
    if not open_w:
        # كل محور إلو حد (cap فيديو وphotos_cap صور)، فالمكتبة ما بتكبر بلا نهاية كل ما انشغّل الكشّاف
        count = lambda k, kind: sum(1 for it in lib["items"] if it.get("theme") == k and it.get("kind") == kind)
        cap, pcap = int(themes.get("cap", 8)), int(themes.get("photos_cap", 3))
        for t in sorted(themes["themes"], key=lambda t: count(t["k"], "video")):
            if (n := min(int(t.get("per", 2)), cap - count(t["k"], "video"))) > 0:
                jobs.append({"theme": t["k"], "label": t["ar"], "q": t["q"], "kind": "video", "n": n})
            if (n := min(int(t.get("photos", 0)), pcap - count(t["k"], "photo"))) > 0:
                jobs.append({"theme": t["k"], "label": t["ar"], "q": t["q"], "kind": "photo", "n": n})
    out = Path(tempfile.mkdtemp())
    new, files = [], []
    for i, j in enumerate(jobs):
        got = 0
        for q in j["q"]:
            if got >= j["n"] or len(new) >= MAX_NEW:
                break
            for c in search(q, j["kind"], i):
                if got >= j["n"] or len(new) >= MAX_NEW:
                    break
                if c["key"] in seen or not c.get("get"):
                    continue
                seen.add(c["key"])
                made = make_assets(c, out)
                if not made:
                    continue
                files += made
                c.pop("get")
                c.update(no=lib.get("next", 1), theme=j["theme"], license=LICENSE[c["provider"]], added=today(), review="pending")
                if j["theme"] == "wish":
                    c["wish"] = j["label"]
                lib["next"] = c["no"] + 1
                new.append(c); got += 1
                print(f"#{c['no']} {c['kind']} {c['key']} ({j['label']}) من {c['user']}")
        if "wish" in j:
            j["wish"].update(status="done", found=got, done=today())
    if new:
        lib["items"] = new[::-1] + lib["items"]
    pending = sorted([it for it in lib["items"] if it.get("review") == "pending"], key=lambda it: it["no"])
    # لوحة المراجعة بتحتاج الصور المصغّرة للقديمة كمان
    old = [it for it in pending if not (out / f"{it['key']}.jpg").is_file()]
    if old:
        gh("release", "download", REL, "-D", str(out), "--clobber",
           *sum((["-p", f"{it['key']}.jpg", "-p", f"{it['key']}-r.jpg"] for it in old), []), check=False)
    sheets = review_sheets(pending, out, out)
    if files or sheets:
        upload(files + sheets)
    lib["updated"] = today()
    save(ITEMS, lib)
    save(WISHES, wishes)
    print(f"لقطات جديدة: {len(new)}. بانتظار المراجعة: {len(pending)} (لوحات: {', '.join(s.name for s in sheets) or 'ما في'}).")
    return 0


def nums(spec, pending):
    if spec == "rest":
        return None
    out = set()
    for part in filter(None, (spec or "").split(",")):
        a, _, b = part.partition("-")
        out |= set(range(int(a), int(b or a) + 1))
    return out


def review(ok_spec, no_spec):
    lib = load(ITEMS)
    pending = {it["no"] for it in lib["items"] if it.get("review") == "pending"}
    no = nums(no_spec, pending) or set()
    ok = nums(ok_spec, pending)
    ok = (pending - no) if ok is None else ok
    keep = []
    for it in lib["items"]:
        if it["no"] in no:
            lib.setdefault("rejected", []).append(it["key"]); continue
        if it["no"] in ok and it.get("review") == "pending":
            it["review"] = "ok"
        keep.append(it)
    lib["items"] = keep
    save(ITEMS, lib)
    left = sum(1 for it in keep if it.get("review") == "pending")
    print(f"تمام: {len(ok & pending)} انقبلت، {len(no & pending)} انرفضت، {left} لسا بانتظار المراجعة.")


def main():
    ap = argparse.ArgumentParser(description="كشّاف اللقطات")
    sub = ap.add_subparsers(dest="cmd")
    r = sub.add_parser("review", help="سجّل نتيجة المراجعة بالأرقام")
    r.add_argument("--ok", default="", help="أرقام مقبولة: 1-5,8 أو rest")
    r.add_argument("--no", default="", help="أرقام مرفوضة")
    a = ap.parse_args()
    if a.cmd == "review":
        review(a.ok, a.no); return 0
    return scout()


if __name__ == "__main__":
    sys.exit(main())
