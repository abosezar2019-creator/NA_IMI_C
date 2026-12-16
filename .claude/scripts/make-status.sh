#!/usr/bin/env bash
# قالب فيديوهات الحالات والخواطر لحساب @na_imi_1
# يحوّل لقطة خام (فيديو أو صورة) إلى فيديو 9:16 جاهز: لون ثابت، سطر أو سطرين بخط عربي، واسم الحساب صغير.
# الصوت يُحذف: الأغنية تُضاف من مكتبة إنستغرام وقت النشر.
#
# الاستخدام:
#   make-status.sh <input> "السطر الأول" ["السطر الثاني"] [--look warm|bw] [--len 12] [--font ruqaa|amiri] [--y 29] [--out out.mp4]
#   --y: بُعد النص عن أعلى الشاشة بالمئة (افتراضي 29). خفّضه إذا كانت الأضواء أو التفاصيل في الثلث الأعلى.
# أمثلة:
#   make-status.sh media/raw/coffee.mp4 "في ناس بيجوا متل القهوة…" "مُرّة، بس ما منقدر نستغنى عنهم" --look warm
#   make-status.sh media/raw/chairs.jpg "الكرسي اللي جنبي…" "لسا محجوزلك" --look bw --len 10
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
in="${1:?اكتب مسار اللقطة}"; shift
l1="${1:?اكتب السطر الأول}"; shift
l2=""; [[ $# -gt 0 && "$1" != --* ]] && { l2="$1"; shift; }
look=warm len=12 font=ruqaa out="" handle="@na_imi_1" ypct=29
while [[ $# -gt 0 ]]; do case "$1" in
  --look) look="$2"; shift 2;; --len) len="$2"; shift 2;; --font) font="$2"; shift 2;;
  --out) out="$2"; shift 2;; --y) ypct="$2"; shift 2;; --handle) handle="$2"; shift 2;;
  *) echo "خيار غير معروف: $1" >&2; exit 1;; esac; done
[[ -f "$in" ]] || { echo "الملف غير موجود: $in" >&2; exit 1; }
# أميري مقاييسه الرأسية كبيرة فيحتاج رقم حجم أكبر ليطلع بنفس حجم رقعة
case "$font" in ruqaa) fname="Aref Ruqaa"; fs=84;; amiri) fname="Amiri"; fs=150;; *) echo "الخط: ruqaa أو amiri" >&2; exit 1;; esac
[[ -n "$out" ]] || { mkdir -p media/output; out="media/output/$(basename "${in%.*}")-$look.mp4"; }
mkdir -p "$(dirname "$out")"

tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
# النص يُرسم بـ libass (يشبك الحروف العربية صح بكل الخطوط)
line="$l1"; [[ -n "$l2" ]] && line="$l1\\N$l2"
cat > "$tmp/t.ass" <<ASS
[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: L,$fname,$fs,&H00FFFFFF,&H00FFFFFF,&H00000000,&H78000000,1,0,0,0,100,100,0,0,1,0,3,8,90,90,$((1920*ypct/100)),1
Style: H,Amiri,56,&H70FFFFFF,&H70FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,54,54,150,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:00.00,9:00:00.00,L,,0,0,0,,{\\fad(700,0)\\blur0.6}$line
Dialogue: 0,0:00:00.00,9:00:00.00,H,,0,0,0,,$handle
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
