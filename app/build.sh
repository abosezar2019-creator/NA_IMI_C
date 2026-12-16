#!/usr/bin/env bash
# يجمّع تطبيق NA_IMI في مجلد جاهز للاستضافة. الاستخدام: bash app/build.sh <مجلد-الإخراج> [رقم-النسخة]
# بدون APP_PASS: القفل مش مفعّل، والمعلومات بتنزل بـ data/open.json.
# مع APP_PASS (6 أرقام أو أحرف إنكليزي أو أكتر): الزوار بيشوفوا data/demo.json، والحقيقي مقفول بـ data/vault.json.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"; out="${1:?مجلد الإخراج}"; build="${2:-$(git -C "$root" rev-parse --short HEAD 2>/dev/null || date +%s)}"
rm -rf "$out"; mkdir -p "$out/data" "$out/fonts"
cp -r "$root/app/index.html" "$root/app/manifest.webmanifest" "$root/app/icons" "$out/"
sed "s/__BUILD__/$build/" "$root/app/sw.js" > "$out/sw.js"
cp "$root/.claude/fonts/ArefRuqaa-Bold.ttf" "$root/.claude/fonts/Amiri-Bold.ttf" "$root"/.claude/fonts/OFL-*.txt "$out/fonts/"
cp "$root/app/demo.json" "$out/data/demo.json"
if [[ -n "${APP_PASS:-}" ]]; then
  node "$root/app/seal.mjs" "$root/content/accounts/na_imi_1/videos.json" > "$out/data/vault.json"
  lock="مقفولة"
else
  cp "$root/content/accounts/na_imi_1/videos.json" "$out/data/open.json"
  lock="مفتوحة (القفل مش مفعّل)"
fi
touch "$out/.nojekyll"
echo "$out (build $build, $lock)"
