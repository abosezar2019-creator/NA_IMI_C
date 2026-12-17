#!/usr/bin/env bash
# الفحص الكامل للمشروع. الاستخدام: bash .claude/scripts/check.sh [--render]
#   --render  يرسم فيديو تجريبي قصير بالقالب (يحتاج ffmpeg، ~20 ثانية)
cd "$(dirname "$0")/../.." || exit 1
fail=0; ok(){ echo "✓ $1"; }; bad(){ echo "✗ $1"; fail=1; }

# 1) السكربتات
for f in .claude/scripts/*.sh; do bash -n "$f" && ok "صياغة $f" || bad "صياغة $f"; done
for f in .claude/scripts/*.py app/*.py; do python3 -c "import ast,sys;ast.parse(open(sys.argv[1]).read())" "$f" && ok "صياغة $f" || bad "صياغة $f"; done

# مكتبة اللقطات: كل لقطة إلها مصدر ومصوّر ورخصة، والمحاور والطلبات سليمة
python3 - <<'EOF' || fail=1
import json,re,sys
L=json.load(open("content/library/library.json"));T=json.load(open("content/library/themes.json"));W=json.load(open("content/library/wishes.json"))
err=0;keys=set();nos=set()
for it in L["items"]:
    for k in ("no","key","kind","provider","id","page","license","theme","review"):
        if k not in it: print(f"✗ لقطة {it.get('key')}: ينقصها {k}");err=1
    if not re.match(r"^(pixabay|pexels)-(v|p)-\d+$",it.get("key","")): print(f"✗ مفتاح غلط: {it.get('key')}");err=1
    if it.get("review") not in ("pending","ok"): print(f"✗ لقطة {it.get('key')}: review لازم pending أو ok");err=1
    if not str(it.get("page","")).startswith(("https://pixabay.com/","https://www.pexels.com/")): print(f"✗ لقطة {it.get('key')}: المصدر مش من Pixabay أو Pexels");err=1
    if it.get("key") in keys or it.get("no") in nos: print(f"✗ لقطة مكررة: {it.get('key')}");err=1
    keys.add(it.get("key"));nos.add(it.get("no"))
    if it.get("key") in L.get("rejected",[]): print(f"✗ لقطة مرفوضة ورجعت: {it['key']}");err=1
if any(n>=L.get("next",1) for n in nos): print("✗ next أصغر من أرقام اللقطات");err=1
for t in T["themes"]:
    if not (t.get("k") and t.get("ar") and t.get("en") and t.get("q")): print(f"✗ محور ناقص: {t}");err=1
for w in W["wishes"]:
    if not (w.get("q") and w.get("status") in ("open","done")): print(f"✗ طلب لقطات ناقص: {w}");err=1
ok=sum(it["review"]=="ok" for it in L["items"])
print(("✗" if err else "✓")+f" مكتبة اللقطات: {len(L['items'])} لقطة، {ok} مراجَعة، {len(T['themes'])} محور")
sys.exit(err)
EOF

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
    ly=v.get("lyrics")
    if ly is not None and not (isinstance(ly,list) and 2<=len(ly)<=6 and all(isinstance(x,str) and x.strip() and len(x)<=40 for x in ly)):
        print(f"✗ فيديو {v['n']}: lyrics لازم تكون من 2 لـ6 سطور قصيرة"); err=1
    if v.get("tag") is not None and not (isinstance(v["tag"],str) and 0<len(v["tag"].split())<=4):
        print(f"✗ فيديو {v['n']}: tag لازم يكون من كلمة لـ4 كلمات"); err=1
    if v.get("tag_y") is not None and not (isinstance(v["tag_y"],int) and 35<=v["tag_y"]<=80):
        print(f"✗ فيديو {v['n']}: tag_y لازم يكون بين 35 و80"); err=1
    if v.get("status") in ("ready","posted"):
        if not v.get("source") or v["source"] not in src: print(f"✗ فيديو {v['n']} جاهز بس مصدره مش مسجّل في sources.md"); err=1
ns=sorted(v["n"] for v in d["videos"])
if ns!=list(range(1,len(ns)+1)): print("✗ أرقام الفيديوهات مش متسلسلة"); err=1
r=sum(v["status"]=="ready" for v in d["videos"])
print(("✗" if err else "✓")+f" قائمة الفيديوهات: {len(ns)} فيديو، {r} جاهز")
sys.exit(err)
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
t=$(mktemp -d); APP_PASS= bash app/build.sh "$t/site" check >/dev/null && [[ -s "$t/site/data/demo.json" && -s "$t/site/data/open.json" && ! -e "$t/site/data/vault.json" && -s "$t/site/fonts/ArefRuqaa-Bold.ttf" ]] && grep -q 'na-imi-check' "$t/site/sw.js" && ok "بناء التطبيق (القفل مش مفعّل)" || bad "بناء التطبيق"; rm -rf "$t"
# الفيديوهات جوّا الصفحة (VIDEOS=1)، بـ gh وهمي بيكتب ملف صغير بدل كل فيديو
t=$(mktemp -d); mkdir -p "$t/bin"
printf '%s\n' '#!/usr/bin/env bash' 'd=""; ps=(); while [[ $# -gt 0 ]]; do case "$1" in -D) d="$2"; shift 2;; -p) ps+=("$2"); shift 2;; *) shift;; esac; done' 'for p in "${ps[@]}"; do echo "$p" > "$d/$p"; done' > "$t/bin/gh"; chmod +x "$t/bin/gh"
PATH="$t/bin:$PATH" VIDEOS=1 APP_PASS= bash app/build.sh "$t/site" check >/dev/null 2>&1 && python3 - "$t/site" <<'EOF2' && ok "الفيديوهات بتنزل جوّا الصفحة" || bad "تجميع الفيديوهات جوّا الصفحة"
import json,os,sys
d=json.load(open(sys.argv[1]+"/data/open.json")); o=[v["output"] for v in d["videos"] if v.get("output")]
assert o and all(x.startswith("v/") and os.path.isfile(sys.argv[1]+"/"+x) for x in o), o
EOF2
# ومع القفل: الفيديوهات لازم تنزل مشفّرة بس (v/*.bin)، ومفتاح كل واحد جوّا البيانات المقفولة
PATH="$t/bin:$PATH" VIDEOS=1 APP_PASS=check1 bash app/build.sh "$t/lk" check >/dev/null 2>&1 && ! ls "$t/lk/v/" | grep -q '\.mp4$' && node -e '
const {webcrypto:c}=require("crypto"),fs=require("fs"),s=process.argv[1],v=JSON.parse(fs.readFileSync(s+"/data/vault.json"));const d=x=>Buffer.from(x,"base64");
(async()=>{const b=await c.subtle.importKey("raw",new TextEncoder().encode("check1"),"PBKDF2",false,["deriveBits"]);
 const k=await c.subtle.importKey("raw",await c.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:d(v.salt),iterations:v.iter},b,256),"AES-GCM",false,["decrypt"]);
 const x=JSON.parse(new TextDecoder().decode(await c.subtle.decrypt({name:"AES-GCM",iv:d(v.iv)},k,d(v.ct)))),w=x.videos.find(y=>y.vk);
 const pt=await c.subtle.decrypt({name:"AES-GCM",iv:d(w.vi)},await c.subtle.importKey("raw",d(w.vk),"AES-GCM",false,["decrypt"]),fs.readFileSync(s+"/"+w.output));
 if(!/\.mp4\n$/.test(new TextDecoder().decode(pt)))process.exit(1)})().catch(()=>process.exit(1))' "$t/lk" && ok "الفيديوهات بتتشفّر مع القفل" || bad "تشفير الفيديوهات مع القفل"
rm -rf "$t"
# القفل: البيانات الحقيقية لازم تنزل مشفّرة بس، وتنفك بكلمة السر الصح وما تنفك بالغلط.
t=$(mktemp -d); line=$(python3 -c "import json;print(json.load(open('content/accounts/na_imi_1/videos.json'))['videos'][0]['line1'])")
if APP_PASS=check1 bash app/build.sh "$t/site" check >/dev/null && [[ -s "$t/site/data/vault.json" && ! -e "$t/site/data/open.json" ]] && ! grep -rqF "$line" "$t/site" \
  && node -e '
const {webcrypto:c}=require("crypto"),v=JSON.parse(require("fs").readFileSync(process.argv[1]));const d=s=>Buffer.from(s,"base64");
const open=async p=>{const b=await c.subtle.importKey("raw",new TextEncoder().encode(p),"PBKDF2",false,["deriveBits"]);
 const k=await c.subtle.importKey("raw",await c.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:d(v.salt),iterations:v.iter},b,256),"AES-GCM",false,["decrypt"]);
 return JSON.parse(new TextDecoder().decode(await c.subtle.decrypt({name:"AES-GCM",iv:d(v.iv)},k,d(v.ct))))};
(async()=>{const x=await open("check1");if(!x.videos?.length)process.exit(1);if(await open("wrong-pass-1").then(()=>1,()=>0))process.exit(1)})().catch(()=>process.exit(1))' "$t/site/data/vault.json"
then ok "القفل لما ينفعّل (تشفير وفك)"; else bad "قفل المعلومات الحقيقية"; fi; rm -rf "$t"

# 7) رسم تجريبي
if [[ "${1:-}" == "--render" ]]; then
  t=$(mktemp -d); ffmpeg -v error -f lavfi -i color=c=0x1a1208:s=1080x1920:d=3 -frames:v 1 "$t/bg.png" &&
  bash .claude/scripts/make-status.sh "$t/bg.png" "فحص القالب…" "سطر تاني" --len 2 --out "$t/o.mp4" >/dev/null &&
  [[ "$(ffprobe -v error -show_entries stream=width,height -of csv=p=0 "$t/o.mp4")" == "1080,1920" ]] && ok "القالب بيرسم فيديو 1080×1920" || bad "القالب فشل"
  rm -rf "$t"
fi

[[ $fail == 0 ]] && echo "— كل الفحوصات نجحت" || { echo "— في فحوصات فشلت"; exit 1; }
