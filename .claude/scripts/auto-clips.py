#!/usr/bin/env python3
"""يجيب لقطات Pexels مرخّصة للفيديوهات يلي بدها لقطة، ويطلّع الفيديو بالقالب، ويرفعه على GitHub Release،
ويحدّث videos.json وsources.md. بيشتغل من workflow ‏.github/workflows/clips.yml (بدو سر PEXELS_KEY).

حقول اختيارية بكل فيديو بـ videos.json للتحكم:
  "pick": 0        أي نتيجة ياخد من نتائج البحث (بعد الفلترة)
  "reject": [id]   لقطات Pexels مرفوضة (ما تنعاد)
  "y": 29          مكان النص من فوق بالمئة
  "redo": true     أعد اختيار اللقطة لفيديو جاهز (بيتشال تلقائياً بعد الشغل)
"""
import json, os, re, subprocess, sys, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ACC = ROOT / "content/accounts/na_imi_1"
VJ, SRC = ACC / "videos.json", ACC / "sources.md"
KEY = os.environ.get("PEXELS_KEY", "").strip()
REPO = os.environ.get("GITHUB_REPOSITORY", "")
TAG = "videos"
UA = {"User-Agent": "na-imi-clips/1.0"}


def api(url):
    req = urllib.request.Request(url, headers={**UA, "Authorization": KEY})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def best_file(v):
    files = [f for f in v.get("video_files", []) if f.get("file_type") == "video/mp4" and f.get("height") and f["height"] >= f.get("width", 0)]
    if not files:
        return None
    hd = [f for f in files if f["height"] >= 1920]
    return min(hd, key=lambda f: f["height"]) if hd else max(files, key=lambda f: f["height"])


def candidates(q, reject, used):
    res = api("https://api.pexels.com/videos/search?" + urllib.parse.urlencode({"query": q, "orientation": "portrait", "per_page": 20}))
    out = []
    for v in res.get("videos", []):
        if v["id"] in reject or v["id"] in used or v["height"] <= v["width"] or v.get("duration", 0) < 7:
            continue
        if best_file(v):
            out.append(v)
    return out


def dump(d):
    """نفس شكل الملف: كل فيديو بسطر واحد."""
    j = lambda x: json.dumps(x, ensure_ascii=False)
    prof = lambda p: "{\n" + ",\n".join(f"    {j(k)}: {j(v)}" for k, v in p.items()) + "\n  }"
    head = ",\n".join(f"  {j(k)}: {prof(v) if k == 'profile' else j(v)}" for k, v in d.items() if k != "videos")
    vids = ",\n".join("    " + j(v).replace('", "', '", "') for v in d["videos"])
    return "{\n" + head + ",\n  \"videos\": [\n" + vids + "\n  ]\n}\n"


def sh(*a):
    subprocess.run(a, check=True, cwd=ROOT)


def main():
    if not KEY:
        print("ما في PEXELS_KEY: ما في شي ينعمل. حطّه بإعدادات المستودع (Secrets → Actions).")
        return 0
    data = json.loads(VJ.read_text())
    used = {int(m) for m in re.findall(r"-(\d+)/?$", " ".join(str(v.get("source") or "") for v in data["videos"]))}
    done = []
    if subprocess.run(["gh", "release", "view", TAG], cwd=ROOT, capture_output=True).returncode:
        sh("gh", "release", "create", TAG, "--title", "فيديوهات NA_IMI", "--notes", "فيديوهات جاهزة للنشر على @na_imi_1. مصدر كل لقطة بـ content/accounts/na_imi_1/sources.md.")
    for v in sorted(data["videos"], key=lambda x: -x["n"]):
        src = str(v.get("source") or "")
        has_url = str(v.get("output") or "").startswith("https://")
        if v["status"] == "needs-clip" or v.get("redo"):
            if v.get("redo") and (m := re.search(r"-(\d+)/?$", src)):
                v.setdefault("reject", []).append(int(m.group(1)))
                used.discard(int(m.group(1)))
            c = candidates(v.get("search") or "night", set(v.get("reject", [])), used)
            if not c:
                print(f"فيديو {v['n']}: ما لقيت لقطة عمودية مناسبة لـ «{v.get('search')}»"); continue
            pv = c[min(int(v.get("pick", 0)), len(c) - 1)]
        elif v["status"] == "ready" and not has_url and (m := re.search(r"pexels\.com/video/.*-(\d+)/?$", src)):
            pv = api(f"https://api.pexels.com/videos/videos/{m.group(1)}")  # فيديو جاهز بس ما إله رابط: نعيد تطليعه
        else:
            continue
        f = best_file(pv)
        raw = ROOT / f"media/raw/pexels-{pv['id']}.mp4"
        out = ROOT / f"media/output/{v['n']:02d}-pexels-{pv['id']}.mp4"
        raw.parent.mkdir(parents=True, exist_ok=True); out.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(urllib.request.Request(f["link"], headers=UA), timeout=300) as r:
            raw.write_bytes(r.read())
        flags = v.get("render") if v["status"] == "ready" and not v.get("redo") and v.get("render") else \
            f"--look {v.get('look', 'warm')} --len {max(8, min(12, int(pv.get('duration', 10))))} --y {int(v.get('y', 29))}"
        sh("bash", ".claude/scripts/make-status.sh", str(raw), v["line1"], v["line2"], *flags.split(), "--out", str(out))
        sh("gh", "release", "upload", TAG, str(out), "--clobber")
        v.update(status="ready", clip=str(raw.relative_to(ROOT)), source=pv["url"], credit=pv.get("user", {}).get("name"),
                 output=f"https://github.com/{REPO}/releases/download/{TAG}/{out.name}", render=flags, review="pending")
        v.pop("redo", None)
        used.add(pv["id"])
        done.append((v, pv))
        print(f"فيديو {v['n']}: جاهز من Pexels {pv['id']} ({pv.get('user', {}).get('name')})")
    if not done:
        print("ما في فيديوهات بدها شغل."); return 0
    VJ.write_text(dump(data))
    s = SRC.read_text()
    for v, pv in done:
        row = f"| {v['n']:02d} — {v['line1']} {v['line2']} | {v.get('shot', '')} | {pv.get('user', {}).get('name')} على Pexels: {pv['url']} | Pexels License (استخدام مجاني، تجاري مسموح، الإشارة للمصدر غير مطلوبة) |"
        if pv["url"] not in s:
            s = s.rstrip("\n") + "\n" + row + "\n"
    SRC.write_text(s)
    return 0


if __name__ == "__main__":
    sys.exit(main())
