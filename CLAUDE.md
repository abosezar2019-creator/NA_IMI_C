# NA_IMI_C

فريق وكلاء سوشل ميديا (`.claude/agents/`) وصفحة مكتب (`office/`) لحساب إنستغرام **@na_imi_1**: حالات وخواطر بالليل بلهجة شامية لجمهور سوريا ولبنان والشرق الأوسط. ردّ على المستخدم بالعربية الشامية.

## أين كل شيء
- `content/accounts/na_imi_1/videos.json`: الفيديوهات المطلوبة وحالة كل واحد. **اقرأه أولاً** عند أي طلب عن المحتوى.
- `content/accounts/na_imi_1/launch-kit.md`: الأسلوب، البايو، القالب، المحاور، جدول النشر.
- `content/accounts/na_imi_1/sources.md`: مصدر وترخيص كل لقطة.
- `.claude/skills/status-video/`: من لقطة إلى فيديو جاهز (`/status-video`).
- `.claude/skills/viral-video/`: خط الإنتاج الكامل وطلبات صفحة المكتب (`/viral-video`).
- `.claude/scripts/make-status.sh`: قالب الفيديو (ffmpeg + libass، خطوط OFL في `.claude/fonts/`).
- `.claude/scripts/notify.sh`: إشعارات تيليجرام. `.claude/scripts/check.sh`: الفحص الكامل.
- `app/`: تطبيق أندرويد (PWA) على https://abosezar2019-creator.github.io/NA_IMI_C/ . شكله أسود بسيط متل X بطلب المستخدم: بلا خواطر ولا تأثيرات. بيقرأ `content/news/topics.json` (الصفحات والفريق والحسابات والمصادر)، وبيبنى وينتشر تلقائياً بـ `.github/workflows/app.yml`. لازم يضل يشتغل بدون Claude.
- صفحة المكتب على Claude: artifact `69725d7f-0efe-405a-ab59-bcc5bcda73ab`. انشر تعديلات `office/` بـ publish_files.

## قواعد ثابتة
- **حقوق النشر:** لا لقطات أو مقاطع من حسابات أخرى أو حفلات أو صور Google. فقط تصوير صاحب الحساب أو Pexels/Pixabay/Mixkit مع تسجيل الرابط في `sources.md`. الأغاني من مكتبة إنستغرام وقت النشر فقط.
- **لا نشر** على إنستغرام إلا بموافقة صريحة في المحادثة نفسها. الحساب مربوط بـ vidIQ ويستطيع النشر، لذلك انتبه.
- **الكريديت:** أي أداة vidIQ أو توليد مدفوع: قل السعر وانتظر الموافقة.
- لا تخترع أرقاماً أو آراء عملاء أو نتائج.
- `media/raw/` و`media/output/` خارج git عمداً (ملفات كبيرة). الإعدادات (`render` في `videos.json`) تكفي لإعادة أي فيديو.
- **المستودع عام:** أي شي فيه بينشاف. لا أسرار ولا معلومات شخصية.
- قبل أي commit مهم شغّل `bash .claude/scripts/check.sh`.
