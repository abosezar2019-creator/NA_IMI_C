#!/usr/bin/env bash
# الفحص الكامل للمشروع. الاستخدام: bash .claude/scripts/check.sh [--render]
#   --render  يرسم فيديو تجريبي قصير بالقالب (يحتاج ffmpeg، ~20 ثانية)
cd "$(dirname "$0")/../.." || exit 1
fail=0; ok(){ echo "✓ $1"; }; bad(){ echo "✗ $1"; fail=1; }

# 1) السكربتات
for f in .claude/scripts/*.sh; do bash -n "$f" && ok "صياغة $f" || bad "صياغة $f"; done

# 2) الوكلاء والمهارات: لكل ملف name و description
for f in .claude/agents/*.md .claude/skills/*/SKILL.md; do
  head -12 "$f" | grep -q '^name: ' && head -12 "$f" | grep -q '^description: ' && ok "ترويسة $f" || bad "ترويسة $f ناقصة name أو description"
done

# 3) قائمة الفيديوهات: JSON صالح، وكل فيديو جاهز له مصدر مسجّل
python3 - <<'EOF' || fail=1
import json,sys
d=json.load(open("content/accounts/na_imi_1/videos.json"))
src=open("content/accounts/na_imi_1/sources.md").read()
err=0
for v in d["videos"]:
    for k in ("n","line1","line2","shot","look","status"):
        if k not in v: print(f"✗ فيديو {v.get('n')}: ينقصه {k}"); err=1
    if v.get("look") not in ("warm","bw"): print(f"✗ فيديو {v['n']}: look غير معروف"); err=1
    if v.get("status") in ("ready","posted"):
        if not v.get("source") or v["source"] not in src: print(f"✗ فيديو {v['n']} جاهز بس مصدره مش مسجّل في sources.md"); err=1
ns=sorted(v["n"] for v in d["videos"])
if ns!=list(range(1,len(ns)+1)): print("✗ أرقام الفيديوهات مش متسلسلة"); err=1
r=sum(v["status"]=="ready" for v in d["videos"])
print(("✗" if err else "✓")+f" قائمة الفيديوهات: {len(ns)} فيديو، {r} جاهز")
sys.exit(err)
EOF

# 3ب) مواضيع الأخبار: كل موضوع مصادره موجودة وروابطها https
python3 - <<'EOF' && ok "مواضيع الأخبار" || bad "مواضيع الأخبار (content/news/topics.json)"
import json
d=json.load(open("content/news/topics.json")); ids={s["id"] for s in d["sources"]}
assert all(a["handle"] for a in d["accounts"])
assert all(s["url"].startswith("https://") for s in d["sources"])
assert len({c["id"] for c in d["channels"]})==len(d["channels"])>0
for c in d["channels"]:
    assert c["name"] and c["worker"] and c["brief"] and c["platforms"] and set(c["platforms"])<={"youtube","instagram","tiktok","facebook","x","threads","snapchat","telegram"} and c["settings"]["perDay"] in (1,2), c["id"]
    assert len({t["id"] for t in c["topics"]})==len(c["topics"]), c["id"]
    for t in c["topics"]: assert t["name"] and set(t["sources"])<=ids, t["id"]
EOF

# 4) الخطوط ورخصها
for f in ArefRuqaa-Bold Amiri-Bold; do [[ -s .claude/fonts/$f.ttf ]] && ok "خط $f" || bad "خط $f مفقود"; done
ls .claude/fonts/OFL-*.txt >/dev/null 2>&1 && ok "رخص الخطوط" || bad "رخص الخطوط مفقودة"

# 5) ما في أسرار أو ملفات كبيرة بالمستودع
if git grep -nE '[0-9]{8,10}:[A-Za-z0-9_-]{30,}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{30,}' -- ':!*.ttf' >/dev/null; then bad "في شي شكله توكن داخل الملفات"; else ok "ما في توكنات بالملفات"; fi
big=$(git ls-files -z | xargs -0 du -k 2>/dev/null | awk '$1>2048{print $2}')
[[ -z "$big" ]] && ok "ما في ملفات أكبر من 2MB بالمستودع" || bad "ملفات كبيرة: $big"

# 6) صفحة المكتب
grep -q 'claude:search' office/index.html && grep -qF 'claude?.hot' office/index.html && ok "صفحة المكتب فيها الوسوم الأساسية" || bad "صفحة المكتب ناقصة"
if command -v node >/dev/null && node -e "require('playwright')" 2>/dev/null; then
  node - <<'EOF' && ok "الصفحة بتشتغل بالمتصفح بدون أخطاء" || bad "أخطاء JavaScript بالصفحة"
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844}});const e=[];
p.on('pageerror',x=>e.push(x.message));await p.goto('file://'+process.cwd()+'/office/index.html');
await p.fill('#client','فحص');await p.fill('#topic','فحص');await p.click('#send');await p.waitForTimeout(300);
await p.locator('.tk').first().click();await p.click('[data-act=fwd]');await p.click('[data-act=close]');
await p.click('#t-audit');await p.click('label:has(#bio-1)');await p.click('#g9 button[data-p="3"]');
await b.close();if(e.length){console.error(e);process.exit(1)}})().catch(x=>{console.error(x);process.exit(1)});
EOF
else echo "· تخطّي فحص المتصفح (playwright غير موجود)"; fi

# 6ب) تطبيق الموبايل
python3 -c "import json;m=json.load(open('app/manifest.webmanifest'));assert m['display']=='standalone' and any(i.get('purpose')=='maskable' for i in m['icons'])" && ok "manifest التطبيق سليم" || bad "manifest التطبيق"
t=$(mktemp -d); bash app/build.sh "$t/site" check >/dev/null && [[ -s "$t/site/data/topics.json" ]] && grep -q 'na-imi-check' "$t/site/sw.js" && ok "بناء التطبيق" || bad "بناء التطبيق"; rm -rf "$t"

# 7) رسم تجريبي
if [[ "${1:-}" == "--render" ]]; then
  t=$(mktemp -d); ffmpeg -v error -f lavfi -i color=c=0x1a1208:s=1080x1920:d=3 -frames:v 1 "$t/bg.png" &&
  bash .claude/scripts/make-status.sh "$t/bg.png" "فحص القالب…" "سطر تاني" --len 2 --out "$t/o.mp4" >/dev/null &&
  [[ "$(ffprobe -v error -show_entries stream=width,height -of csv=p=0 "$t/o.mp4")" == "1080,1920" ]] && ok "القالب بيرسم فيديو 1080×1920" || bad "القالب فشل"
  rm -rf "$t"
fi

[[ $fail == 0 ]] && echo "— كل الفحوصات نجحت" || { echo "— في فحوصات فشلت"; exit 1; }
