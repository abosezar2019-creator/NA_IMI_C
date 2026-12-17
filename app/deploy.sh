#!/usr/bin/env bash
# بينشر مجلد التطبيق الجاهز على فرع gh-pages.
#   - دايماً بنفس المستودع (منه بيقرا GitHub Pages طول ما المستودع عام، وCloudflare Pages إذا انربط).
#   - وإذا في سر SITE_TOKEN: كمان على المستودع العام SITE_REPO (افتراضياً <صاحب الحساب>/naimi)،
#     فالصفحة بتضل شغّالة على github.io/naimi حتى لو صار مستودع الشغل خاص. مع القفل كل شي فيها مشفّر.
# الاستخدام (من GitHub Actions): GH_TOKEN=... [SITE_TOKEN=...] bash app/deploy.sh <مجلد> "<رسالة>"
set -euo pipefail
cd "${1:?مجلد التطبيق الجاهز}"; msg="${2:-Deploy}"
git init -q -b gh-pages
git add -A
git -c user.name="github-actions[bot]" -c user.email="41898282+github-actions[bot]@users.noreply.github.com" commit -qm "$msg"

push() {  # push <url> <اسم للسجل>
  # منجيب آخر نسخة منشورة (بلا تاريخ) لحتى git يعرف شو موجود هونيك، فما بيرجع يرفع الفيديوهات يلي ما تغيّرت
  git fetch -q --depth 1 "$1" gh-pages 2>/dev/null || true
  git push -qf "$1" HEAD:gh-pages && echo "انتشرت على $2"
}

if [[ -n "${DEPLOY_URL:-}" ]]; then push "$DEPLOY_URL" "$DEPLOY_URL"; exit; fi  # للفحص بس
push "https://x-access-token:${GH_TOKEN:?}@github.com/${GITHUB_REPOSITORY:?}.git" "$GITHUB_REPOSITORY"
if [[ -n "${SITE_TOKEN:-}" ]]; then
  site="${SITE_REPO:-${GITHUB_REPOSITORY%%/*}/naimi}"
  push "https://x-access-token:${SITE_TOKEN}@github.com/${site}.git" "$site"
fi
