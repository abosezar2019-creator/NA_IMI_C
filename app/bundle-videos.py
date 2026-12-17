#!/usr/bin/env python3
"""بيحط الوسائط جوّا الصفحة نفسها، لأنو لما المستودع يكون خاص روابط الـ Release ما بتفتح عالموبايل:
  - الفيديوهات الجاهزة من Release "videos" ← v/<بصمة>.mp4، ومعها صورة غلاف v/<بصمة>-p.jpg (بدها ffmpeg)،
  - ومعاينات مكتبة اللقطات المراجَعة من Release "library" ← lib/<المفتاح>.jpg و.mp4 (أو -b.jpg للصور).
اسم الفيديو من بصمة محتواه: ما بينحزر، وبيتغيّر لحاله إذا انعاد تركيبه.

الاستخدام: bundle-videos.py <data.json> <مجلد الصفحة> > data-معدّلة.json
"""
import hashlib, json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path

src, site = Path(sys.argv[1]), Path(sys.argv[2])
data = json.loads(src.read_text())
videos = [v for a in data.get("accounts", []) for v in a.get("videos", [])] if "accounts" in data else data["videos"]
name_of = lambda o: (m.group(1) if (m := re.search(r"/releases/download/videos/([^/?#]+)$", str(o or ""))) else None)
repo = ["-R", os.environ["GITHUB_REPOSITORY"]] if os.environ.get("GITHUB_REPOSITORY") else []
has_ff = shutil.which("ffmpeg") is not None
log = lambda m: print(m, file=sys.stderr)


def download(tag, names, dest):
    if not names:
        return
    cmd = ["gh", "release", "download", tag, "-D", str(dest), "--clobber", *repo]
    for n in names:
        cmd += ["-p", n]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if not r.returncode:
        return
    # احتياط: إذا "gh release download" ما اشتغل (مثلاً بلا GraphQL)، منجيب الروابط من REST ومنزّل كل ملف لحاله
    rp = os.environ.get("GITHUB_REPOSITORY") or "abosezar2019-creator/NA_IMI_C"
    a = subprocess.run(["gh", "api", f"repos/{rp}/releases/tags/{tag}", "--jq", ".assets[] | [.name, .browser_download_url] | @tsv"], capture_output=True, text=True)
    urls = dict(l.split("\t", 1) for l in a.stdout.splitlines() if "\t" in l)
    miss = [n for n in names if n not in urls]
    for n in names:
        if n in urls:
            subprocess.run(["curl", "-sSfL", "--retry", "2", "-o", str(Path(dest) / n), urls[n]], capture_output=True)
    if a.returncode or miss:
        log(f"تنبيه: ما قدرت نزّل كل شي من {tag} ({(r.stderr or a.stderr).strip()[:160]}; ناقص {len(miss)}).")


names = sorted({n for v in videos if (n := name_of(v.get("output")))})
if names:
    (site / "v").mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        download("videos", names, tmp)
        got = {}
        for n in names:
            f = Path(tmp) / n
            if not f.is_file():
                continue
            h = hashlib.sha256(f.read_bytes()).hexdigest()[:20]
            shutil.move(str(f), site / "v" / f"{h}.mp4")
            got[n] = h
            if has_ff:  # الغلاف: بعد ما يبين أول سطر والكلمتين تحت
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", "2.2", "-i", str(site / "v" / f"{h}.mp4"), "-frames:v", "1",
                                "-vf", "scale=360:640", "-q:v", "5", str(site / "v" / f"{h}-p.jpg")])
        for v in videos:
            if (h := got.get(name_of(v.get("output")))):
                v["output"] = f"v/{h}.mp4"
                if (site / "v" / f"{h}-p.jpg").is_file():
                    v["poster"] = f"v/{h}-p.jpg"
        log(f"فيديوهات جوّا الصفحة: {len(got)} من {len(names)}{'' if has_ff else ' (بلا أغلفة: ffmpeg مش موجود)'}")

items = data.get("library", {}).get("items", []) if isinstance(data.get("library"), dict) else []
if items:
    lib = site / "lib"
    lib.mkdir(parents=True, exist_ok=True)
    want = {it["key"]: [f"{it['key']}.jpg", f"{it['key']}{'.mp4' if it['kind'] == 'video' else '-b.jpg'}"] for it in items}
    download("library", [n for ns in want.values() for n in ns], lib)
    n_ok = 0
    for it in items:
        thumb, prev = want[it["key"]]
        if (lib / thumb).is_file():
            it["thumb"] = f"lib/{thumb}"; n_ok += 1
        if (lib / prev).is_file():
            it["preview"] = f"lib/{prev}"
    log(f"مكتبة اللقطات جوّا الصفحة: {n_ok} من {len(items)}")

print(json.dumps(data, ensure_ascii=False))
