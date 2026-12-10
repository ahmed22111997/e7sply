# SpendWise – الكود المصدري

- `files/` = الفولدر اللي Netlify بينشره، وفيه الموقع الجاهز و`netlify/functions` و`Code.gs`.
- `source/` = الكود اللي بتعدّل فيه.

## التعديل
1. `cd source`
2. `npm install` (مرة واحدة بس)
3. عدّل في:
   - `src/app.jsx` و`src/styles.css`: التطبيق.
   - `src/core.js`: حسابات التواريخ وفترة الراتب وأقساط تابي.
   - `src/reminders.js`: قواعد التنبيهات.
   - `src/sw.js`: الـ service worker.
   - `functions/`: الـ Netlify functions (`api.mjs` للمزامنة، و`invoice.mjs` لقراءة الفواتير، و`auth.mjs` للدخول).
4. `npm run build`: بيكتب كل حاجة جاهزة في `../files` (`index.html` و`assets/` و`icons/` و`sw.js` و`netlify/functions/*.js`). `Code.gs` مش بيتلمس.
5. اعمل commit لـ `source/` و`files/` مع بعض.

## إعدادات Netlify (Environment variables)
| المتغير | لازم؟ | فايدته |
|---|---|---|
| `APPS_SCRIPT_URL` | أيوه | رابط Apps Script (موجود من قبل) |
| `API_KEY` | أيوه | مفتاح Apps Script (موجود من قبل) |
| `APP_PASSWORD` | أيوه | باسورد الدخول (موجود من قبل) |
| `ANTHROPIC_API_KEY` | اختياري | لقراءة الفواتير بالذكاء الاصطناعي. من غيره التطبيق بيقرا الفاتورة على الموبايل زي الأول |
| `TOKEN_SECRET` | اختياري | لو اتغير، كل الأجهزة بتخرج. من غيره بيتحسب من `APP_PASSWORD` و`API_KEY` |

## الدخول
- الباسورد بيتبعت مرة واحدة، والسيرفر بيرد بتوكن موقّع صالح 30 يوم. الموبايل بيحفظ التوكن بس، مش الباسورد.
- 5 محاولات غلط من نفس العنوان = قفل 15 دقيقة، وكل محاولة غلط بتستنى ثانية. العدّاد في ذاكرة الـ function، فبيتصفّر لو Netlify شغّل نسخة جديدة منها.
- تغيير `APP_PASSWORD` بيخرّج كل الأجهزة.

## التجربة على جهازك
`npm run serve` وبعدين افتح http://localhost:5179.
فيه API تجريبي باسورده `test`، وقارئ فواتير تجريبي بيرجّع فاتورة ثابتة (`MOCK_AI=off` يقفله عشان تجرب القراءة على الموبايل). للتجربة بس، ومش بيترفع على Netlify.

## الأيقونات
- أيقونات الـ 3D من **Fluent Emoji** بتاعة Microsoft، ورخصتها MIT. متخزنة في `public/icons/3d` بصيغة WebP مقاس 96px.
- `npm run icons -- <فولدر صور PNG>` بيعيد توليدها، وبيعمل كمان أيقونات التطبيق نفسه.
