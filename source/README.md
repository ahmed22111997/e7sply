# SpendWise – الكود المصدري

- `files/` = الفولدر اللي Netlify بينشره، وفيه الموقع الجاهز و`netlify/functions` و`Code.gs`.
- `source/` = الكود اللي بتعدّل فيه.

## التعديل
1. `cd source`
2. `npm install` (مرة واحدة بس)
3. عدّل في `src/app.jsx` أو `src/styles.css`
4. `npm run build`: بيكتب الموقع الجاهز في `../files` (`index.html` و`assets/` و`icons/` و`sw.js`)، ومش بيلمس `netlify/functions` ولا `Code.gs`.
5. اعمل commit لـ `source/` و`files/` مع بعض.

## التجربة على جهازك
`npm run serve` وبعدين افتح http://localhost:5179.
فيه API تجريبي باسورده `test`، للتجربة بس، ومش بيترفع على Netlify.

## الأيقونات
- أيقونات الـ 3D من **Fluent Emoji** بتاعة Microsoft، ورخصتها MIT. متخزنة في `public/icons/3d` بصيغة WebP مقاس 96px.
- `npm run icons -- <فولدر صور PNG>` بيعيد توليدها، وبيعمل كمان أيقونات التطبيق نفسه.
