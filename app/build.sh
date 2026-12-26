#!/usr/bin/env bash
# يجمّع تطبيق NA_IMI في مجلد جاهز للاستضافة. الاستخدام: bash app/build.sh <مجلد-الإخراج> [رقم-النسخة]
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"; out="${1:?مجلد الإخراج}"; build="${2:-$(git -C "$root" rev-parse --short HEAD 2>/dev/null || date +%s)}"
rm -rf "$out"; mkdir -p "$out/data" "$out/fonts"
cp -r "$root/app/index.html" "$root/app/manifest.webmanifest" "$root/app/icons" "$out/"
sed "s/__BUILD__/$build/" "$root/app/sw.js" > "$out/sw.js"
cp "$root/.claude/fonts/ArefRuqaa-Bold.ttf" "$root/.claude/fonts/Amiri-Bold.ttf" "$root"/.claude/fonts/OFL-*.txt "$out/fonts/"
cp "$root/content/accounts/na_imi_1/videos.json" "$root/content/news/topics.json" "$out/data/"
touch "$out/.nojekyll"
echo "$out (build $build)"
