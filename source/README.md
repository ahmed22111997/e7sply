# SpendWise – الكود المصدري

- `files/` = الفولدر اللي Netlify بينشره، وفيه الموقع الجاهز و`netlify/functions` و`Code.gs`.
- `source/` = الكود اللي بتعدّل فيه.

## التعديل
1. `cd source`
2. `npm install` (مرة واحدة بس)
3. عدّل في:
   - `src/app.jsx` و`src/styles.css`: التطبيق.
   - `src/core.js`: حسابات التواريخ وفترة الراتب وأقساط تابي.
   - `src/merge.js`: دمج الإعدادات بين الأجهزة عنصر بعنصر (الديون، المحافظ، الأهداف...).
   - `src/saveplan.js`: حسابات خطة التوفير.
   - `src/reminders.js`: قواعد التنبيهات.
   - `src/insights.js`: ملاحظات الشهر في لوحة التحكم.
   - `src/parse.js`: قراءة الإدخال السريع ونص الفواتير.
   - `src/sw.js`: الـ service worker.
   - `functions/`: الـ Netlify functions (`api.mjs` للمزامنة، و`invoice.mjs` لقراءة الفواتير، و`auth.mjs` للدخول).
4. `npm run build`: بيكتب كل حاجة جاهزة في `../files` (`index.html` و`assets/` و`icons/` و`sw.js` و`netlify/functions/*.js`). `Code.gs` مش بيتلمس.
5. اعمل commit لـ `source/` و`files/` مع بعض.

## الاختبارات
`npm test` بيجرّب قراءة الفواتير (عربي وإنجليزي)، والإدخال السريع، وأيام المصروفات المتكررة، والتنبيهات، وملاحظات الشهر. شغّله قبل أي commit.

## إعدادات Netlify (Environment variables)
| المتغير | لازم؟ | فايدته |
|---|---|---|
| `APPS_SCRIPT_URL` | أيوه | رابط Apps Script (موجود من قبل) |
| `API_KEY` | أيوه | مفتاح Apps Script (موجود من قبل) |
| `APP_PASSWORD` | أيوه | باسورد الدخول (موجود من قبل) |
| `ANTHROPIC_API_KEY` | اختياري | لقراءة الفواتير بالذكاء الاصطناعي. من غيره التطبيق بيقرا الفاتورة على الموبايل زي الأول |
| `TOKEN_SECRET` | اختياري | لو اتغير، كل الأجهزة بتخرج. من غيره بيتحسب من `APP_PASSWORD` و`API_KEY` |

| `SUPABASE_SERVICE_ROLE_KEY` | للإيميل الشهري | من Supabase ← Project Settings ← API Keys (المفتاح السري). ما يتحطش في الكود ولا يتبعت لحد |
| `BREVO_API_KEY` | للإيميل الشهري | من Brevo ← SMTP & API ← API Keys (مش الـ SMTP key) |
| `REPORT_FROM` | للإيميل الشهري | الإيميل المتأكد في Brevo كـ Sender |

الإيميل الشهري بيتبعت لوحده الساعة 9 الصبح بتوقيت الإمارات من يوم 1 لـ 7 في الشهر (`monthly-email` في `netlify.toml`)، 200 إيميل في المرة بحد أقصى. لو المتغيرات التلاتة مش موجودة مش بيعمل حاجة. تقدر تجربه من لوحة المالك ← "ابعتلي نسخة تجربة".

| `VAPID_PRIVATE_KEY` | لتنبيهات Push | المفتاح السري للتنبيهات (النص العام في `src/push-key.js`). محتاج معاه `SUPABASE_SERVICE_ROLE_KEY` |

## تنبيهات Push
`push-reminders` بيشتغل كل ساعة، وبيبعت للناس اللي الساعة عندهم بين 9 و11 الصبح، مرة واحدة في اليوم، نفس تذكيرات التطبيق (`src/reminders.js`). من غير المتغيرات مش بيعمل حاجة.

## كشف حساب البنك
`src/bank.js` بيقرا CSV وExcel، و`src/bank-pdf.js` بيحوّل كلام الـ PDF لنفس الجدول حسب مكانه في الصفحة، وبيراجع كل مبلغ على الرصيد الجاري لو مكتوب. الباسورد والملف مش بيخرجوا من الجهاز. الـ PDF المصوّر (سكان) مش مدعوم. لو كشف بنك معيّن ما اتقراش، ضيف شكله في `test/bank-pdf.test.mjs`.

## قاعدة البيانات
`supabase/test-rules.sh` بيجرّب الصلاحيات كلها على Postgres محلي (مين يشوف إيه). شغّله بعد أي تعديل في `schema.sql`. صور الفواتير في Storage (bucket اسمه `receipts`) ومش داخلة في الباك أب الأسبوعي.

## تغيير الدومين
غيّر العنوان في `site.mjs` وشغّل `npm run build`. وبعدها ضيف الدومين الجديد في Supabase ← Authentication ← URL Configuration، وفي Cloudflare Turnstile ← Hostnames.

## صفحات جوجل
`pages.mjs` بيكتب `/ar/` و`/en/` وصفحات المميزات و`sitemap.xml`. بعد النشر ضيف الموقع في Google Search Console وابعت `sitemap.xml`.

## لوحة المالك
- شغّل `supabase/schema.sql` كله في Supabase ← SQL Editor بعد أي تحديث (آمن تشغّله أكتر من مرة).
- خلي حسابك أدمن مرة واحدة:
  `update public.profiles set is_admin = true where id = (select id from auth.users where email = 'YOUR-EMAIL');`
- اللوحة بتعرض إيميلات وأرقام بس، ومش بتعرض معاملات أي حد.

## الدخول بجوجل
1. في Google Cloud Console اعمل OAuth client من نوع Web application، وحط في Authorized redirect URIs: `https://xttlmmpukazdyslmfmea.supabase.co/auth/v1/callback`
2. في Supabase ← Authentication ← Sign In / Providers ← Google: فعّله وحط الـ Client ID والـ Client Secret.
3. الزرار بيظهر في التطبيق لوحده أول ما Google يتفعّل.

## الدخول (الطريقة القديمة)
- الباسورد بيتبعت مرة واحدة، والسيرفر بيرد بتوكن موقّع صالح 30 يوم. الموبايل بيحفظ التوكن بس، مش الباسورد.
- 5 محاولات غلط من نفس العنوان = قفل 15 دقيقة، وكل محاولة غلط بتستنى ثانية. العدّاد في ذاكرة الـ function، فبيتصفّر لو Netlify شغّل نسخة جديدة منها.
- تغيير `APP_PASSWORD` بيخرّج كل الأجهزة.

## التجربة على جهازك
`npm run serve` وبعدين افتح http://localhost:5179.
فيه API تجريبي باسورده `test`، وقارئ فواتير تجريبي بيرجّع فاتورة ثابتة (`MOCK_AI=off` يقفله عشان تجرب القراءة على الموبايل). للتجربة بس، ومش بيترفع على Netlify.

## الأيقونات
- أيقونات الـ 3D من **Fluent Emoji** بتاعة Microsoft، ورخصتها MIT. متخزنة في `public/icons/3d` بصيغة WebP مقاس 160px، والقايمة في `scripts/icons.json`.
- `npm run icons -- <فولدر assets من حزمة @lobehub/fluent-emoji-3d>` بيعيد توليدها، وبيعمل كمان أيقونات التطبيق نفسه.
- اللوجو جوه التطبيق والإيميل والـ PDF هو `public/logo.png` (الكيس لوحده)، وأيقونة الشاشة الرئيسية `icon-*.png` (الكيس على خلفية كحلي).
