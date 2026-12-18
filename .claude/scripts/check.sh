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
# الفريق بالتطبيق (team.json) متل ملفات الوكلاء، ورادار الترندات كل بند فيه مصدر
python3 - <<'EOF' || fail=1
import json,os,re,sys
T=json.load(open("content/team.json")); err=0
ids=[m["id"] for m in T["members"]]
files={f[:-3] for f in os.listdir(".claude/agents") if f.endswith(".md")}
if set(ids)!=files or len(ids)!=len(set(ids)): print("✗ الفريق: team.json مش متل ملفات الوكلاء", sorted(set(ids)^files)); err=1
if len(ids)>15: print("✗ الفريق أكبر من 15 وكيل"); err=1
if T.get("lead") not in ids: print("✗ مدير الفريق مش بالفريق"); err=1
G={g["k"] for g in T["groups"]}
for m in T["members"]:
    if m.get("g") not in G or len(m.get("t",[]))!=2 or len(m.get("role",[]))!=2 or not m.get("icon"): print(f"✗ عضو ناقص: {m.get('id')}"); err=1
    for h in m.get("hands",[]):
        if h not in ids: print(f"✗ {m['id']} بيسلّم لحدا مش بالفريق: {h}"); err=1
for f in T["flow"]:
    for w in f["who"]:
        if w not in ids: print(f"✗ خطوة لحدا مش بالفريق: {w}"); err=1
R=json.load(open("content/trends/trends.json"))
K={"season","format","platform","growth","tool"}; E={"official","study","report","team"}; seen=set()
for it in R["items"]:
    if it.get("id") in seen: print(f"✗ ترند مكرر: {it.get('id')}"); err=1
    seen.add(it.get("id"))
    if it.get("kind") not in K or it.get("heat") not in (1,2,3) or it.get("ev") not in E: print(f"✗ ترند ناقص: {it.get('id')}"); err=1
    for k in ("t","why","how"):
        if not (isinstance(it.get(k),list) and len(it[k])==2 and all(it[k])): print(f"✗ ترند {it.get('id')}: {k} لازم [عربي، إنكليزي]"); err=1
    if it.get("ev")!="team" and not it.get("src"): print(f"✗ ترند {it.get('id')} بلا مصدر"); err=1
    if any(not s.startswith("https://") for s in it.get("src",[])): print(f"✗ ترند {it.get('id')}: مصدر مش https"); err=1
for c in R.get("calendar",[]):
    if not re.match(r"^\d{4}-\d\d-\d\d$",c.get("day","")) or len(c.get("t",[]))!=2: print(f"✗ روزنامة الترندات: {c}"); err=1
print(("✗" if err else "✓")+f" الفريق ({len(ids)} وكيل) ورادار الترندات ({len(R['items'])} بند)")
sys.exit(err)
EOF

# 2ج) أرقام التحليلات: ولا رقم بلا مصدر، وكل الأرقام صحيحة
python3 - <<'EOF' || fail=1
import json,re,sys
err=0; S=json.load(open("content/accounts/na_imi_1/stats.json")); SRC={"screenshot","manual","vidiq"}
num=lambda x: x is None or (isinstance(x,(int,float)) and x>=0)
for f in S.get("followers",[]):
    if not re.match(r"^\d{4}-\d\d-\d\d$",f.get("day","")) or not isinstance(f.get("n"),int) or f["n"]<0 or f.get("src") not in SRC: print(f"✗ متابعين ناقص: {f}"); err=1
for r in S.get("reels",[]):
    if not isinstance(r.get("n"),int) or r.get("src") not in SRC or not all(num(r.get(k)) for k in ("views","reach","sends","saves","likes","comments","watch")): print(f"✗ أرقام ريل ناقصة: {r}"); err=1
for k in ("best_time","team_note"):
    if S.get(k) is not None and not (isinstance(S[k],list) and len(S[k])==2): print(f"✗ {k} لازم [عربي، إنكليزي]"); err=1
print(("✗" if err else "✓")+f" أرقام التحليلات ({len(S.get('followers',[]))} قياس متابعين، {len(S.get('reels',[]))} ريل)")
sys.exit(err)
EOF

# 3) قائمة الفيديوهات: JSON صالح، وكل فيديو جاهز له مصدر مسجّل
python3 - <<'EOF' || fail=1
import json,re,sys
SERIES={"season","unsent","classic","recap","newyear","winter","finish","details","ramadan"}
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
    if v.get("status") not in ("needs-clip","ready","scheduled","posted"): print(f"✗ فيديو {v['n']}: status غير معروف"); err=1
    if v.get("status")=="scheduled" and not re.match(r"^\d{4}-\d\d-\d\dT\d\d:\d\d",str(v.get("at",""))): print(f"✗ فيديو {v['n']}: scheduled بدو at (الموعد)"); err=1
    if v.get("day") is not None and not re.match(r"^\d{4}-\d\d-\d\d$",str(v["day"])): print(f"✗ فيديو {v['n']}: day لازم يكون تاريخ YYYY-MM-DD"); err=1
    if v.get("series") is not None and v["series"] not in SERIES: print(f"✗ فيديو {v['n']}: series غير معروف ({v['series']})"); err=1
ns=sorted(v["n"] for v in d["videos"])
if ns!=list(range(1,len(ns)+1)): print("✗ أرقام الفيديوهات مش متسلسلة"); err=1
days=[v["day"] for v in d["videos"] if v.get("day") and v.get("status")!="posted"]
if len(days)!=len(set(days)): print("✗ في فيديوهين بنفس اليوم بالروزنامة"); err=1
# بنك الكلام
I=json.load(open("content/accounts/na_imi_1/ideas.json"))
ids=[i.get("id") for i in I["ideas"]]
if len(ids)!=len(set(ids)): print("✗ أفكار مكررة ببنك الكلام"); err=1
for i in I["ideas"]:
    ly=i.get("lyrics")
    if not (isinstance(ly,list) and 2<=len(ly)<=6 and all(isinstance(x,str) and x.strip() and len(x)<=40 for x in ly)): print(f"✗ فكرة {i.get('id')}: lyrics من 2 لـ6 سطور، كل سطر لحد 40"); err=1
    if i.get("series")=="classic" and not i.get("poet"): print(f"✗ فكرة {i.get('id')}: بيت شعر بلا اسم الشاعر (poet)"); err=1
r=sum(v["status"]=="ready" for v in d["videos"])
print(("✗" if err else "✓")+f" قائمة الفيديوهات: {len(ns)} فيديو، {r} جاهز")
sys.exit(err)
EOF

# 3ب) القالب: الكلام العربي اتجاهه من اليمين (Encoding -1)، وإلا «…» و«:» بيطلعوا بأول السطر بدل آخره
grep -qE '^Style: L,.*,-1$' .claude/scripts/make-status.sh && grep -qE '^Style: T,.*,-1$' .claude/scripts/make-status.sh \
  && ok "القالب: الكلام العربي من اليمين («…» بآخر السطر)" || bad "القالب: Encoding لازم يكون -1 بستايل L وT بـ make-status.sh"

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
# كل ملف js لازم يكون بقائمة sw.js (وإلا التطبيق ما بيفتح بلا نت)، وكل أيقونة بالـ manifest موجودة
python3 - <<'EOF3' && ok "التطبيق بيشتغل بلا نت (كل ملفات js بـ sw.js) وأيقونات الاختصارات موجودة" || bad "ملف ناقص من SHELL بـ app/sw.js أو أيقونة ناقصة بالـ manifest"
import re,glob,os,json
s=open('app/sw.js',encoding='utf-8').read(); i=s.index('const SHELL')
sh=set(re.findall(r'"([^"]+)"',s[i:s.index('];',i)]))
miss={os.path.relpath(f,'app') for f in glob.glob('app/js/**/*.js',recursive=True)}-sh
m=json.load(open('app/manifest.webmanifest',encoding='utf-8'))
icons=[x['src'] for x in m['icons']]+[x['src'] for sc in m.get('shortcuts',[]) for x in sc.get('icons',[])]
miss|={x for x in icons if not os.path.isfile('app/'+x)}
miss|={x for x in sh if x not in ('./',) and not x.startswith(('data/','fonts/')) and not os.path.isfile('app/'+x)}
assert not miss, miss
EOF3
t=$(mktemp -d); APP_PASS= bash app/build.sh "$t/site" check >/dev/null && [[ -s "$t/site/data/demo.json" && -s "$t/site/data/open.json" && ! -e "$t/site/data/vault.json" && -s "$t/site/fonts/ArefRuqaa-Bold.ttf" && -s "$t/site/js/main.js" && -s "$t/site/css/app.css" ]] && grep -q 'na-imi-check' "$t/site/sw.js" \
  && python3 -c "import json,sys;d=json.load(open(sys.argv[1]));assert d['v']==2 and d['accounts'][0]['videos'] and 'library' in d and all(i['review']=='ok' for i in d['library']['items'])" "$t/site/data/open.json" \
  && ( for f in "$t"/site/js/*.js; do node --check "$f" || exit 1; done ) && ok "بناء التطبيق (القفل مش مفعّل)" || bad "بناء التطبيق"; rm -rf "$t"
# الفيديوهات جوّا الصفحة (VIDEOS=1)، بـ gh وهمي بيكتب ملف صغير بدل كل فيديو
t=$(mktemp -d); mkdir -p "$t/bin"
printf '%s\n' '#!/usr/bin/env bash' 'd=""; ps=(); while [[ $# -gt 0 ]]; do case "$1" in -D) d="$2"; shift 2;; -p) ps+=("$2"); shift 2;; *) shift;; esac; done' 'for p in "${ps[@]}"; do echo "$p" > "$d/$p"; done' > "$t/bin/gh"; chmod +x "$t/bin/gh"
PATH="$t/bin:$PATH" VIDEOS=1 APP_PASS= bash app/build.sh "$t/site" check >/dev/null 2>&1 && python3 - "$t/site" <<'EOF2' && ok "الفيديوهات بتنزل جوّا الصفحة" || bad "تجميع الفيديوهات جوّا الصفحة"
import json,os,sys
d=json.load(open(sys.argv[1]+"/data/open.json")); o=[v["output"] for v in d["accounts"][0]["videos"] if v.get("output")]
assert o and all(x.startswith("v/") and os.path.isfile(sys.argv[1]+"/"+x) for x in o), o
EOF2
# ومع القفل: الفيديوهات لازم تنزل مشفّرة بس (v/*.bin)، ومفتاح كل واحد جوّا البيانات المقفولة
PATH="$t/bin:$PATH" VIDEOS=1 APP_PASS=check1 bash app/build.sh "$t/lk" check >/dev/null 2>&1 && ! ls "$t/lk/v/" | grep -q '\.mp4$' && node -e '
const {webcrypto:c}=require("crypto"),fs=require("fs"),s=process.argv[1],v=JSON.parse(fs.readFileSync(s+"/data/vault.json"));const d=x=>Buffer.from(x,"base64");
(async()=>{const b=await c.subtle.importKey("raw",new TextEncoder().encode("check1"),"PBKDF2",false,["deriveBits"]);
 const k=await c.subtle.importKey("raw",await c.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:d(v.salt),iterations:v.iter},b,256),"AES-GCM",false,["decrypt"]);
 const x=JSON.parse(new TextDecoder().decode(await c.subtle.decrypt({name:"AES-GCM",iv:d(v.iv)},k,d(v.ct)))),w=x.accounts[0].videos.find(y=>y.vk);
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
(async()=>{const x=await open("check1");if(!x.accounts?.[0]?.videos?.length)process.exit(1);if(await open("wrong-pass-1").then(()=>1,()=>0))process.exit(1)})().catch(()=>process.exit(1))' "$t/site/data/vault.json"
then ok "القفل لما ينفعّل (تشفير وفك)"; else bad "قفل المعلومات الحقيقية"; fi; rm -rf "$t"

# التطبيق بيكتب الملفات بنفس شكلها: videos.json سطر لكل فيديو (متل auto-clips.py)
node --input-type=module -e '
globalThis.localStorage={getItem:()=>null,setItem(){},removeItem(){}};globalThis.document={getElementById:()=>null,addEventListener(){},querySelectorAll:()=>[]};
globalThis.addEventListener=()=>{};globalThis.history={pushState(){},back(){}};
const fs=await import("node:fs"),{dumpVideos}=await import(process.cwd()+"/app/js/gh.js");
const t=fs.readFileSync("content/accounts/na_imi_1/videos.json","utf8");if(dumpVideos(JSON.parse(t))!==t)process.exit(1);
for(const f of ["content/accounts/na_imi_1/prefs.json","content/library/wishes.json"]){const x=fs.readFileSync(f,"utf8");if(JSON.stringify(JSON.parse(x),null,2)+"\n"!==x)process.exit(1)}' \
  && ok "التطبيق بيكتب الملفات بنفس شكلها" || bad "شكل الملفات يلي بيكتبها التطبيق (videos.json/prefs.json/wishes.json)"
# التطبيق نفسه بالمتصفح: كل الأقسام، فتح فيديو، النشر، الفريق، المونتاج بكل أدواته، الترندات، والإنكليزي بدون أخطاء
if command -v node >/dev/null && node -e "require('playwright')" 2>/dev/null; then
  t=$(mktemp -d); APP_PASS= bash app/build.sh "$t/site" check >/dev/null; port=$((20000 + RANDOM % 20000))
  (cd "$t/site" && exec python3 -m http.server "$port" >/dev/null 2>&1) & srv=$!; sleep 1
  node - "$port" <<'EOF' && ok "التطبيق بيشتغل بالمتصفح (6 أقسام، فيديو بلا تشغيل لحاله، النشر، التحليلات، الفريق، الوكيل ودردشته، المونتاج وأدواته، صورة الغلاف، الترندات، إنكليزي)" || bad "أخطاء بالتطبيق بالمتصفح"
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});const e=[];
p.on('pageerror',x=>e.push(x.message));await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
const back=async()=>{await p.goBack();await p.waitForTimeout(400)};
await p.goto(`http://localhost:${process.argv[2]}/#home`);await p.waitForSelector('#home .big-title');
await p.waitForTimeout(800);if(await p.$$eval('#home video',v=>v.filter(x=>!x.paused).length))e.push('a video on home plays by itself');
for(const t of ['page','agent','edit','trends','settings']){await p.click(`#tabs a[data-t=${t}]`);await p.waitForSelector(`#${t} .big-title`)}
// صفحتي: فيديو، النشر (الطيار الآلي ودفعة الأسبوع)، الفريق
await p.click('#tabs a[data-t=page]');await p.click('.vgrid button >> nth=0');await p.waitForSelector('#sheet.on');await back();
if(await p.$('#sheet.on'))e.push('back did not close the sheet');
await p.click('#page [data-k=psub][data-v=plan]');await p.waitForSelector('#psub .pubm');
await p.click('#psub [data-act=batch]');await p.waitForSelector('.panel.on #bList');await back();
await p.click('#page [data-k=psub][data-v=team]');await p.waitForSelector('#psub .mem');
await p.click('#psub .mem >> nth=1');await p.waitForSelector('#sheet.on #tmT');await back();
await p.click('#page [data-k=psub][data-v=stats]');await p.waitForSelector('#psub .stat-hero');
// الوكيل: مفتاح (Gemini مزيّف)، اسم، دردشة، أمر بينفّذ، الإعدادات
const sse=(...a)=>a.map(t=>'data: '+JSON.stringify({candidates:[{content:{parts:[{text:t}]}}]})+'\n\n').join('');
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS'};
const ACT='```action\n'+JSON.stringify({type:'idea',lyrics:['بردانة الدنيا…','وإيدك دفا قلبي'],tag:'إلك وبس',mood:'دفا',to:'إلها'})+'\n```';
await p.route(/generativelanguage\.googleapis\.com/,r=>{const q=r.request();if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:CORS});
 if(/:streamGenerateContent/.test(q.url()))return r.fulfill({status:200,headers:{...CORS,'content-type':'text/event-stream'},body:sse('أهلين!\n\n','> بردانة الدنيا…\n> وإيدك دفا قلبي\n\n',ACT)});
 return r.fulfill({status:200,headers:{...CORS,'content-type':'application/json'},body:JSON.stringify({models:[{name:'models/gemini-flash-latest',supportedGenerationMethods:['generateContent']}]})})});
await p.click('#tabs a[data-t=agent]');await p.waitForSelector('#agent .agkey .rbt');
await p.fill('#agK','AIza'+'x'.repeat(35));await p.waitForFunction(()=>/Gemini/.test(document.getElementById('agDet').textContent));
await p.click('#agent [data-act=agSave]');await p.waitForSelector('#agent #agN');await p.fill('#agN','أيمن');await p.click('#agent [data-act=agName]');await p.waitForSelector('#agent #agIn');
if(!/أيمن/.test(await p.textContent('#tabs')))e.push('the agent name is not on the tab bar');
await p.fill('#agIn','اكتبلي خاطرة');await p.click('#agent [data-act=agSend]');await p.waitForSelector('#agent .msg.a blockquote');await p.waitForSelector('#agent .acard [data-act=agDo]');
await p.click('#agent .acard [data-act=agDo]');await p.waitForSelector('#agent .acard.done');
await p.click('#agent [data-act=agSet]');await p.waitForSelector('.panel.on #asN');await back();if(await p.$('.panel.on'))e.push('back did not close the agent settings');
// المونتاج: قالب جديد، كل الأدوات، تشغيل، صورة الغلاف
await p.click('#tabs a[data-t=edit]');await p.waitForSelector('#esub .tplgrid canvas');
await p.click('#esub [data-act=pjNew][data-k=type]');await p.waitForSelector('.panel.ed.on #edCv');
for(const k of ['tpl','clips','text','tag','font','anim','filter','adj','fx','trans','speed','trim','pos','sound','ai']){await p.click(`#edBar [data-t=${k}]`);await p.waitForSelector(`#edTool:not([hidden]) .edth`)}
await p.click('#edPlay');await p.waitForTimeout(700);await p.click('#edPlay');
if(!await p.$eval('#edCv',c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let s=0;for(let i=0;i<d.length;i+=4000)s+=d[i]+d[i+1]+d[i+2];return s>0}))e.push('editor canvas is blank');
await p.click('.panel.ed .exp');await p.click('#sheet.on [data-act=e-png]');await p.waitForSelector('#sheet.on .shots img',{timeout:30000});await back();
await back();if(await p.$('.panel.ed.on'))e.push('back did not close the editor');
await p.waitForSelector('#pjList .pj');
await p.click('#edit [data-k=esub][data-v=team]');await p.click('#esub [data-act=maker]');await p.waitForSelector('.panel.on .stage');await back();
await p.click('#edit [data-k=esub][data-v=clips]');await p.waitForSelector('#lgrid');
await p.click('#tabs a[data-t=trends]');await p.waitForSelector('#trList .trend');
await p.click('#tabs a[data-t=settings]');await p.click('#settings [data-k=sLang][data-v=en]');await p.waitForTimeout(300);
if(await p.$eval('html',h=>h.dir)!=='ltr'||!/Settings/.test(await p.textContent('#tabs')))e.push('english switch');
await b.close();if(e.length){console.error(e);process.exit(1)}})().catch(x=>{console.error(x);process.exit(1)});
EOF
  kill $srv 2>/dev/null; rm -rf "$t"
else echo "· تخطّي فحص التطبيق بالمتصفح (playwright غير موجود)"; fi

# 7) رسم تجريبي
if [[ "${1:-}" == "--render" ]]; then
  t=$(mktemp -d); ffmpeg -v error -f lavfi -i color=c=0x1a1208:s=1080x1920:d=3 -frames:v 1 "$t/bg.png" &&
  bash .claude/scripts/make-status.sh "$t/bg.png" "فحص القالب…" "سطر تاني" --len 2 --out "$t/o.mp4" >/dev/null &&
  [[ "$(ffprobe -v error -show_entries stream=width,height -of csv=p=0 "$t/o.mp4")" == "1080,1920" ]] && ok "القالب بيرسم فيديو 1080×1920" || bad "القالب فشل"
  rm -rf "$t"
fi

[[ $fail == 0 ]] && echo "— كل الفحوصات نجحت" || { echo "— في فحوصات فشلت"; exit 1; }
