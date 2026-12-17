#!/usr/bin/env bash
# بينشر مجلد التطبيق الجاهز على فرع gh-pages. منه بيقرا Cloudflare Pages (وGitHub Pages طول ما المستودع عام).
# الاستخدام (من GitHub Actions): GH_TOKEN=... GITHUB_REPOSITORY=owner/repo bash app/deploy.sh <مجلد> "<رسالة>"
set -euo pipefail
cd "${1:?مجلد التطبيق الجاهز}"; msg="${2:-Deploy}"
url="${DEPLOY_URL:-https://x-access-token:${GH_TOKEN:?}@github.com/${GITHUB_REPOSITORY:?}.git}"  # DEPLOY_URL للفحص بس
git init -q -b gh-pages
# منجيب آخر نسخة منشورة (بلا تاريخ) لحتى git يعرف شو موجود هونيك، فما بيرجع يرفع الفيديوهات يلي ما تغيّرت
git fetch -q --depth 1 "$url" gh-pages 2>/dev/null || true
git add -A
git -c user.name="github-actions[bot]" -c user.email="41898282+github-actions[bot]@users.noreply.github.com" commit -qm "$msg"
git push -qf "$url" HEAD:gh-pages
