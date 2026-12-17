#!/usr/bin/env python3
"""بيجيب الفيديوهات الجاهزة من GitHub Release "videos" وبيحطها جوّا الصفحة نفسها (مجلد v/).
لما المستودع يكون خاص، روابط الـ Release ما بتفتح عالموبايل، فالصفحة لازم تحمل فيديوهاتها معها.
اسم كل فيديو من بصمة محتواه: ما بينحزر، وبيتغيّر لحاله إذا انعاد تركيب الفيديو (فالموبايل ما بيعرض نسخة قديمة).

الاستخدام: bundle-videos.py <videos.json> <مجلد v> > videos-معدّل.json
"""
import hashlib, json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path

src, dest = Path(sys.argv[1]), Path(sys.argv[2])
data = json.loads(src.read_text())
name_of = lambda o: (m.group(1) if (m := re.search(r"/releases/download/videos/([^/?#]+)$", str(o or ""))) else None)
names = sorted({n for v in data["videos"] if (n := name_of(v.get("output")))})

if names:
    dest.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        cmd = ["gh", "release", "download", "videos", "-D", tmp, "--clobber"]
        if os.environ.get("GITHUB_REPOSITORY"):
            cmd += ["-R", os.environ["GITHUB_REPOSITORY"]]
        for n in names:
            cmd += ["-p", n]
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode:
            print(f"تنبيه: ما قدرت نزّل الفيديوهات ({r.stderr.strip()[:200]}). الروابط بتضل متل ما هي.", file=sys.stderr)
        got = {}
        for n in names:
            f = Path(tmp) / n
            if f.is_file():
                h = hashlib.sha256(f.read_bytes()).hexdigest()[:20]
                shutil.move(str(f), dest / f"{h}.mp4")
                got[n] = f"v/{h}.mp4"
        for v in data["videos"]:
            if (n := name_of(v.get("output"))) in got:
                v["output"] = got[n]
        print(f"فيديوهات جوّا الصفحة: {len(got)} من {len(names)}", file=sys.stderr)

print(json.dumps(data, ensure_ascii=False))
