#!/usr/bin/env bash
# إرسال إشعار لصاحب الشغل على تيليجرام.
# الاستخدام:
#   notify.sh "نص الرسالة"              رسالة نصية
#   notify.sh "وصف" path/to/video.mp4   فيديو (حتى 50MB) أو أي ملف
#   notify.sh --chat-id                 يطبع رقم المحادثة من آخر رسالة أُرسلت للبوت
# يحتاج: TELEGRAM_BOT_TOKEN و TELEGRAM_CHAT_ID (من إعدادات البيئة، لا يُكتبان في المستودع).
set -euo pipefail
: "${TELEGRAM_BOT_TOKEN:?TELEGRAM_BOT_TOKEN غير موجود في البيئة}"
API="https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}"

if [[ "${1:-}" == "--chat-id" ]]; then
  curl -sS "$API/getUpdates" | python3 -c 'import sys,json;r=json.load(sys.stdin).get("result",[]);print(r[-1]["message"]["chat"]["id"] if r else "أرسل أي رسالة للبوت أولاً")'
  exit 0
fi

: "${TELEGRAM_CHAT_ID:?TELEGRAM_CHAT_ID غير موجود في البيئة}"
text="${1:?اكتب نص الرسالة}"; file="${2:-}"

if [[ -z "$file" ]]; then
  curl -sS -o /dev/null -w '%{http_code}\n' "$API/sendMessage" \
    --form-string "chat_id=$TELEGRAM_CHAT_ID" --form-string "text=$text"
else
  [[ -f "$file" ]] || { echo "الملف غير موجود: $file" >&2; exit 1; }
  size=$(stat -c %s "$file")
  if (( size > 50*1024*1024 )); then
    curl -sS -o /dev/null "$API/sendMessage" --form-string "chat_id=$TELEGRAM_CHAT_ID" \
      --form-string "text=$text — الملف أكبر من 50MB، موجود في: $file"; exit 0
  fi
  case "${file,,}" in *.mp4|*.mov) m=sendVideo; f=video;; *) m=sendDocument; f=document;; esac
  curl -sS -o /dev/null -w '%{http_code}\n' "$API/$m" \
    --form-string "chat_id=$TELEGRAM_CHAT_ID" --form-string "caption=$text" -F "$f=@$file"
fi
