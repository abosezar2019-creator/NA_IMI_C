#!/usr/bin/env bash
# قالب فيديوهات الحالات والخواطر لحساب @na_imi_1
# يحوّل لقطة خام (فيديو أو صورة) إلى فيديو 9:16 جاهز: لون ثابت، سطر أو سطرين بخط عربي، واسم الحساب صغير.
# الصوت يُحذف: الأغنية تُضاف من مكتبة إنستغرام وقت النشر.
#
# الاستخدام:
#   make-status.sh <input> "السطر الأول" ["السطر الثاني"] [--look warm|bw] [--len 12] [--font ruqaa|amiri] [--y 29] [--out out.mp4]
#   make-status.sh <input> "سطر 1" "سطر 2" "سطر 3" ... --lyrics [--tag "إلك وبس"] [باقي الخيارات]
#   --y: بُعد النص عن أعلى الشاشة بالمئة (افتراضي 29). خفّضه إذا كانت الأضواء أو التفاصيل في الثلث الأعلى.
#   --lyrics: السطور بتطلع وحدة ورا التانية متل كلمات الغنية (كل سطر بوقت متساوي، والأخير بيضل لآخر الفيديو).
#   --tag: كلمتين أو تلاتة ثابتين تحت الشاشة طول الفيديو، مع قلب صغير.
#   --tagy: مكان الكلمتين من فوق بالمئة (افتراضي 75). غيّره إذا وقعوا على شي مضوي باللقطة.
# أمثلة:
#   make-status.sh media/raw/coffee.mp4 "في ناس بيجوا متل القهوة…" "مُرّة، بس ما منقدر نستغنى عنهم" --look warm
#   make-status.sh media/raw/chairs.jpg "الكرسي اللي جنبي…" "لسا محجوزلك" --look bw --len 10
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
in="${1:?اكتب مسار اللقطة}"; shift
lines=(); while [[ $# -gt 0 && "$1" != --* ]]; do [[ -n "$1" ]] && lines+=("$1"); shift; done
(( ${#lines[@]} )) || { echo "اكتب السطر الأول" >&2; exit 1; }
look=warm len=12 font=ruqaa out="" handle="@na_imi_1" ypct=29 lyrics=0 tag="" tagy=75
while [[ $# -gt 0 ]]; do case "$1" in
  --look) look="$2"; shift 2;; --len) len="$2"; shift 2;; --font) font="$2"; shift 2;;
  --out) out="$2"; shift 2;; --y) ypct="$2"; shift 2;; --handle) handle="$2"; shift 2;;
  --lyrics) lyrics=1; shift;; --tag) tag="$2"; shift 2;; --tagy) tagy="$2"; shift 2;;
  *) echo "خيار غير معروف: $1" >&2; exit 1;; esac; done
(( lyrics || ${#lines[@]} <= 2 )) || { echo "أكتر من سطرين بدها --lyrics" >&2; exit 1; }
[[ -f "$in" ]] || { echo "الملف غير موجود: $in" >&2; exit 1; }
# أميري مقاييسه الرأسية كبيرة فيحتاج رقم حجم أكبر ليطلع بنفس حجم رقعة
case "$font" in ruqaa) fname="Aref Ruqaa"; fs=84;; amiri) fname="Amiri"; fs=150;; *) echo "الخط: ruqaa أو amiri" >&2; exit 1;; esac
[[ -n "$out" ]] || { mkdir -p media/output; out="media/output/$(basename "${in%.*}")-$look.mp4"; }
mkdir -p "$(dirname "$out")"

tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
# النص يُرسم بـ libass (يشبك الحروف العربية صح بكل الخطوط)
ty=$((1920*ypct/100)) tfs=$((fs*7/8))
# وقت ASS من أجزاء الثانية: H:MM:SS.cc
ts(){ printf '%d:%02d:%02d.%02d' $(($1/360000)) $(($1/6000%60)) $(($1/100%60)) $(($1%100)); }
total=$(awk -v l="$len" 'BEGIN{printf "%d", l*100}')
if (( lyrics )); then
  # أول سطر بيبين من أول إطار (هو الخطّاف، وهو الغلاف بالشبكة). كل سطر بعده بيطلع بهدوء من تحت لفوق شوي،
  # وبيختفي قبل ما يجي يلي بعده. الأخير بيضل.
  n=${#lines[@]} lead=0; slot=$(( (total-lead)/n ))
  events=""
  for i in "${!lines[@]}"; do
    a=$((lead+i*slot)) b=$((lead+(i+1)*slot)); out_fade=250
    (( i == n-1 )) && { b=$((total+100)); out_fade=0; }
    if (( i == 0 )); then anim="\\pos(540,$ty)\\fad(0,$out_fade)"; else anim="\\move(540,$((ty+22)),540,$ty,0,450)\\fad(380,$out_fade)"; fi
    events+="Dialogue: 0,$(ts $a),$(ts $b),L,,0,0,0,,{\\an8$anim\\blur7}${lines[$i]}"$'\n'
  done
  wrap=0 fs=$((fs*6/5))  # سطر واحد عالشاشة، فمنكبّره شوي
else
  line="${lines[0]}"; (( ${#lines[@]} > 1 )) && line="${lines[0]}\\N${lines[1]}"
  events="Dialogue: 0,0:00:00.00,9:00:00.00,L,,0,0,0,,{\\fad(700,0)\\blur7}$line"$'\n'
  wrap=2
fi
if [[ -n "$tag" ]]; then
  # الافتراضي فوق منطقة الكابشن والأزرار تبع إنستغرام (آخر ربع الشاشة)
  cy=$((1920*tagy/100))
  # من أول إطار كمان، لحتى الغلاف يطلع كامل
  events+="Dialogue: 0,0:00:00.00,9:00:00.00,T,,0,0,0,,{\\an5\\pos(540,$cy)\\blur5}$tag"$'\n'
  events+="Dialogue: 0,0:00:00.00,9:00:00.00,T,,0,0,0,,{\\an5\\pos(540,$((cy-72)))\\bord0\\shad2\\p1}m 0 10 b -5 -2 -20 -2 -20 10 b -20 20 -8 26 0 34 b 8 26 20 20 20 10 b 20 -2 5 -2 0 10{\\p0}"$'\n'
fi
# Encoding -1 = اتجاه السطر من أول حرف (عربي = من اليمين)، لحتى «…» و«:» والأرقام يطلعوا بمحلّهم بآخر السطر.
# الإطار 7 مع blur هو ظل ناعم ورا الحروف بيخلّي الكلام ينقرا فوق الخلفيات المضوية، والحروف نفسها بتضل حادّة.
cat > "$tmp/t.ass" <<ASS
[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: $wrap

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: L,$fname,$fs,&H00FFFFFF,&H00FFFFFF,&H50000000,&H78000000,1,0,0,0,100,100,0,0,1,7,3,8,90,90,$ty,-1
Style: H,Amiri,56,&H70FFFFFF,&H70FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,54,54,150,1
Style: T,$fname,$tfs,&H18FFFFFF,&H18FFFFFF,&H50000000,&H80000000,1,0,0,0,100,100,0,0,1,5,2,2,90,90,440,-1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${events}Dialogue: 0,0:00:00.00,9:00:00.00,H,,0,0,0,,$handle
ASS

case "$look" in
  warm) grade="eq=contrast=1.06:saturation=1.08:brightness=0,colorbalance=rs=.06:gs=.02:bs=-.06:rm=.04:bm=-.04,vignette=PI/5";;
  bw)   grade="hue=s=0,eq=contrast=1.15:brightness=-0.02,vignette=PI/5";;
  *) echo "اللون: warm أو bw" >&2; exit 1;;
esac

# صورة ثابتة: زوم بطيء. فيديو: يُقص ويُعاد إن كان أقصر من المدة.
if [[ "${in,,}" =~ \.(jpe?g|png|webp)$ ]]; then
  src=(-loop 1 -framerate 30 -t "$len" -i "$in")
  base="scale=1296:2304:force_original_aspect_ratio=increase,crop=1296:2304,zoompan=z='min(1+0.0006*on,1.2)':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=1080x1920:fps=30"
else
  src=(-stream_loop -1 -t "$len" -i "$in")
  base="scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30"
fi

vf="$base,$grade,ass='$tmp/t.ass':fontsdir='$here/fonts',format=yuv420p"

ffmpeg -v error -y "${src[@]}" -vf "$vf" -an -c:v libx264 -preset medium -crf 20 -movflags +faststart -t "$len" "$out"
echo "$out"
