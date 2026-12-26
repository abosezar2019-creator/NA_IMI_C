# NA_IMI لأندرويد
مشروع أندرويد كامل (Java، بلا مكتبات خارجية). بيعرض التطبيق وبيوصل المايك والصوت من الجهاز.

البناء (Android Studio أو أي خدمة بناء Gradle؛ بدها JDK 17 وAndroid SDK 35 وGradle 8.9 أو أحدث):
1. من المستودع: `bash app/build.sh android/app/src/main/assets/site` (بالملف المضغوط هالخطوة جاهزة).
2. `cd android && gradle assembleDebug`
3. الملف الناتج: `android/app/build/outputs/apk/debug/app-debug.apk`

للنسخة الموقّعة: `NAIMI_KEYSTORE=... NAIMI_KEYSTORE_PASS=... gradle assembleRelease`. ملف التوقيع ما بينحط بالمستودع.
التحديثات: تعديلات صفحات `app/` بتوصل للتطبيق لحالها من الموقع. بس تعديل كود `android/` بدو APK جديد (زيد `versionCode`).
