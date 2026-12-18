#!/usr/bin/env python3
"""بيجمّع كل معلومات التطبيق بملف واحد (نسخة 2): الحسابات (الفيديوهات، التوجيه، بنك الكلام)، ومكتبة اللقطات،
ورادار الترندات (content/trends/trends.json) وفريق الوكلاء (content/team.json).
الاستخدام: bundle.py <جذر المشروع> [رقم النسخة] > data.json
بس اللقطات يلي انراجعت (review: ok) بتوصل للتطبيق.
"""
import datetime, json, os, subprocess, sys
from pathlib import Path

root = Path(sys.argv[1]).resolve()
build = sys.argv[2] if len(sys.argv) > 2 else "dev"
load = lambda p, d=None: json.loads(p.read_text()) if p.is_file() else d


def branch():
    if os.environ.get("GITHUB_REF_NAME"):
        return os.environ["GITHUB_REF_NAME"]
    r = subprocess.run(["git", "-C", str(root), "rev-parse", "--abbrev-ref", "HEAD"], capture_output=True, text=True)
    return r.stdout.strip() or "main"


accounts = []
for d in sorted((root / "content/accounts").iterdir()):
    vj = load(d / "videos.json")
    if not vj:
        continue
    handle = vj.get("account") or "@" + d.name
    ideas = load(d / "ideas.json", {})
    acc = {"id": d.name, "handle": handle, "name": "NA_IMI" if d.name == "na_imi_1" else d.name, "platform": "instagram",
           "url": f"https://www.instagram.com/{handle.lstrip('@')}/",
           "hashtags": vj.get("hashtags", []), "profile": vj.get("profile", {}), "videos": vj.get("videos", []),
           "prefs": {k: v for k, v in load(d / "prefs.json", {}).items() if k != "note"},
           "ideas": ideas.get("ideas", []), "sounds": ideas.get("sounds", {}),
           "stats": {k: v for k, v in load(d / "stats.json", {}).items() if k != "note"}}
    accounts.append(acc)

lib = load(root / "content/library/library.json", {"items": []})
themes = load(root / "content/library/themes.json", {"themes": []})["themes"]
wishes = load(root / "content/library/wishes.json", {"wishes": []})["wishes"]
items = [it for it in lib.get("items", []) if it.get("review") == "ok"]

data = {
    "v": 2, "build": build, "built": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    "repo": os.environ.get("GITHUB_REPOSITORY") or "abosezar2019-creator/NA_IMI_C", "branch": branch(),
    "accounts": accounts,
    "library": {"updated": lib.get("updated", ""), "items": items,
                "pending": sum(1 for it in lib.get("items", []) if it.get("review") == "pending"),
                "themes": [{k: t[k] for k in ("k", "ar", "en", "q")} for t in themes],
                "wishes": wishes[-20:]},
    "trends": {k: v for k, v in load(root / "content/trends/trends.json", {}).items() if k != "note"},
    "team": {k: v for k, v in load(root / "content/team.json", {}).items() if k != "note"},
}
print(json.dumps(data, ensure_ascii=False))
