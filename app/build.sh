#!/usr/bin/env bash
# يجمّع تطبيق NA_IMI في مجلد جاهز للاستضافة. الاستخدام: bash app/build.sh <مجلد-الإخراج> [رقم-النسخة]
# بدون APP_PASS: القفل مش مفعّل، والمعلومات بتنزل بـ data/open.json.
# مع APP_PASS (6 أرقام أو أحرف إنكليزي أو أكتر): الزوار بيشوفوا data/demo.json، والحقيقي مقفول بـ data/vault.json.
# مع VIDEOS=1 (بـ GitHub Actions): الفيديوهات وأغلفتها (v/) ومعاينات المكتبة (lib/) بتنزل جوّا الصفحة بدل روابط الـ Release، لأنو المستودع الخاص ما بيعطي روابط عامة.
# المعلومات كلها (الحسابات، التوجيه، بنك الكلام، المكتبة) بتتجمّع بـ app/bundle.py.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"; out="${1:?مجلد الإخراج}"; build="${2:-$(git -C "$root" rev-parse --short HEAD 2>/dev/null || date +%s)}"
rm -rf "$out"; mkdir -p "$out/data" "$out/fonts"
cp -r "$root/app/index.html" "$root/app/manifest.webmanifest" "$root/app/icons" "$root/app/css" "$root/app/js" "$out/"
sed "s/__BUILD__/$build/" "$root/app/sw.js" > "$out/sw.js"
cp "$root/.claude/fonts/ArefRuqaa-Bold.ttf" "$root/.claude/fonts/Amiri-Bold.ttf" "$root"/.claude/fonts/OFL-*.txt "$out/fonts/"
cp "$root/app/demo.json" "$out/data/demo.json"
# النسخة التجريبية كمان بتشوف الترندات والفريق (معلومات عامة، ما فيها شي خاص)
python3 - "$root" "$out/data/demo.json" <<'PY'
import json, sys
from pathlib import Path
r, p = Path(sys.argv[1]), Path(sys.argv[2]); d = json.loads(p.read_text())
for k, f in (("trends", "content/trends/trends.json"), ("team", "content/team.json")):
    if (r / f).is_file(): d[k] = {a: b for a, b in json.loads((r / f).read_text()).items() if a != "note"}
p.write_text(json.dumps(d, ensure_ascii=False))
PY
tmpj="$(mktemp)"; tmpv="$(mktemp)"; trap 'rm -f "$tmpj" "$tmpv"' EXIT
python3 "$root/app/bundle.py" "$root" "$build" > "$tmpj"; src="$tmpj"
if [[ "${VIDEOS:-}" == 1 ]]; then
  python3 "$root/app/bundle-videos.py" "$src" "$out" > "$tmpv"; src="$tmpv"
fi
if [[ -n "${APP_PASS:-}" ]]; then
  node "$root/app/seal.mjs" "$src" "$out" > "$out/data/vault.json"
  lock="مقفولة"
else
  cp "$src" "$out/data/open.json"
  lock="مفتوحة (القفل مش مفعّل)"
fi
touch "$out/.nojekyll"
echo "$out (build $build, $lock)"
