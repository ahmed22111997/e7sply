# نسخة أندرويد ونسخة iPhone

التطبيقين بيشتغلوا من نفس كود الموقع (`src/`) جوه Capacitor. اللي بيختلف على الموبايل موجود في `src/native.js`.

- رقم التطبيق (ما يتغيرش بعد أول نشر): `com.e7sply.spendwise`
- كل push على `main` بيبني النسختين ويجرّبهم: GitHub ← Actions ← **Mobile apps** ← Artifacts
  - `SpendWise-test-apk`: للتجربة على موبايلك
  - `SpendWise-stores`: ‏`SpendWise-apkpure.apk` لـAPKPure و`SpendWise-play.aab` لـGoogle Play (بعد إضافة أسرار التوقيع)
  - `screenshots-android` و`screenshots-ios`

## مرة واحدة

1. **Supabase** ← Authentication ← URL Configuration ← Redirect URLs، ضيف: `com.e7sply.spendwise://auth`
   (عشان الدخول بجوجل ولينكات الإيميل ترجع للتطبيق)
2. **GitHub** ← Settings ← Secrets and variables ← Actions: ‏`ANDROID_KEYSTORE_BASE64` و`ANDROID_KEYSTORE_PASSWORD` و`ANDROID_KEY_ALIAS`
3. في Google Play اختار تستخدم نفس مفتاح التوقيع ده، عشان نسخة Play ونسخة APKPure يحدّثوا بعض.

## iPhone

محتاج حساب Apple Developer. البناء الحالي للمحاكي بس؛ التوقيع والرفع على TestFlight يتضافوا بعد ما الحساب يبقى جاهز.
الدخول بجوجل مخفي في نسخة iPhone لحد ما يتضاف Sign in with Apple (قاعدة 4.8 عند أبل).

## على جهازك

`npm ci && npm run build:native && npx cap sync` وبعدها `npx cap open android` أو `npx cap open ios`.
