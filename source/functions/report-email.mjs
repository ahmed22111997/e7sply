// Monthly summary email: shared by monthly-email (scheduled) and report-test (admin "send me a test").
// Needs these Netlify environment variables (set by the site owner, never in the code):
//   SUPABASE_SERVICE_ROLE_KEY  Supabase → Project Settings → API keys → service_role / secret key
//   BREVO_API_KEY              Brevo → SMTP & API → API keys (not the SMTP key)
//   REPORT_FROM                the sender address verified in Brevo, e.g. hello@yourdomain.com
import { moneyFmt, locale } from '../src/currency.js';
import { CAT_AR } from '../src/catnames.js';
import ru from '../src/i18n/ru.js';
import hi from '../src/i18n/hi.js';
import ml from '../src/i18n/ml.js';
import tl from '../src/i18n/tl.js';

export const SUPABASE_URL = process.env.SUPABASE_URL || 'https://xttlmmpukazdyslmfmea.supabase.co';
export const SITE = process.env.SITE_URL || 'https://e7sply.netlify.app/';
const CATS = { ar: CAT_AR, ru: ru.cats, hi: hi.cats, ml: ml.cats, tl: tl.cats };

export const missingEnv = () => ['SUPABASE_SERVICE_ROLE_KEY', 'BREVO_API_KEY', 'REPORT_FROM'].filter(k => !process.env[k]);

export async function rpc(name, args) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/' + name, {
    method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(name + ' ' + r.status + ': ' + text.slice(0, 200));
  return text ? JSON.parse(text) : null;
}

// The month before `d`, as YYYY-MM.
export const lastMonth = (d = new Date()) => { const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)); return x.toISOString().slice(0, 7); };

const T = {
  en: { subject: 'Your {m} with SpendWise', hi: 'Here is your month', spent: 'You spent', vsUp: '{p}% more than {pm}', vsDown: '{p}% less than {pm}', vsSame: 'About the same as {pm}', income: 'Income', saved: 'Left over', budget: 'Budget used', cats: 'Where it went', top: 'Biggest expenses', items: '{n} expenses', none: 'No expenses recorded in {m}. A fresh month starts now!', open: 'Open SpendWise', foot: 'You get this email because “Monthly summary by email” is on. Turn it off in SpendWise → Settings.' },
  ar: { subject: 'شهرك مع SpendWise: {m}', hi: 'ده ملخص شهرك', spent: 'صرفت', vsUp: 'أكتر بـ {p}% من {pm}', vsDown: 'أقل بـ {p}% من {pm}', vsSame: 'تقريباً زي {pm}', income: 'الدخل', saved: 'اللي فضل', budget: 'من الميزانية', cats: 'الفلوس راحت فين', top: 'أكبر المصروفات', items: '{n} مصروف', none: 'مفيش مصروفات متسجلة في {m}. شهر جديد بيبدأ دلوقتي!', open: 'افتح SpendWise', foot: 'الإيميل ده بيوصلك لأن "ملخص شهري على الإيميل" شغّال. تقدر تقفله من SpendWise ← الإعدادات.' },
  ru: { subject: 'Ваш {m} в SpendWise', hi: 'Итоги месяца', spent: 'Потрачено', vsUp: 'на {p}% больше, чем в {pm}', vsDown: 'на {p}% меньше, чем в {pm}', vsSame: 'Примерно как в {pm}', income: 'Доход', saved: 'Осталось', budget: 'Бюджет использован', cats: 'Куда ушли деньги', top: 'Крупнейшие расходы', items: 'расходов: {n}', none: 'В {m} расходов не было. Начинается новый месяц!', open: 'Открыть SpendWise', foot: 'Вы получаете это письмо, потому что включены «Итоги месяца на email». Отключить: SpendWise → Настройки.' },
  hi: { subject: 'SpendWise के साथ आपका {m}', hi: 'आपके महीने का सारांश', spent: 'आपने खर्च किए', vsUp: '{pm} से {p}% ज़्यादा', vsDown: '{pm} से {p}% कम', vsSame: 'लगभग {pm} जितना', income: 'आय', saved: 'बचा', budget: 'बजट इस्तेमाल', cats: 'पैसा कहाँ गया', top: 'सबसे बड़े खर्च', items: '{n} खर्च', none: '{m} में कोई खर्च दर्ज नहीं हुआ। नया महीना शुरू!', open: 'SpendWise खोलें', foot: 'यह ईमेल इसलिए आया क्योंकि “ईमेल पर मासिक सारांश” चालू है। इसे SpendWise → सेटिंग्स में बंद करें।' },
  ml: { subject: 'SpendWise-ൽ നിങ്ങളുടെ {m}', hi: 'നിങ്ങളുടെ മാസ സംഗ്രഹം', spent: 'ചെലവാക്കിയത്', vsUp: '{pm}-നേക്കാൾ {p}% കൂടുതൽ', vsDown: '{pm}-നേക്കാൾ {p}% കുറവ്', vsSame: '{pm}-ന് ഏകദേശം തുല്യം', income: 'വരുമാനം', saved: 'ബാക്കി', budget: 'ബജറ്റ് ഉപയോഗം', cats: 'പണം എവിടെ പോയി', top: 'വലിയ ചെലവുകൾ', items: '{n} ചെലവുകൾ', none: '{m}-ൽ ചെലവുകൾ രേഖപ്പെടുത്തിയിട്ടില്ല. പുതിയ മാസം തുടങ്ങുന്നു!', open: 'SpendWise തുറക്കുക', foot: '“ഇമെയിലിൽ മാസ സംഗ്രഹം” ഓണായതിനാലാണ് ഈ ഇമെയിൽ. SpendWise → ക്രമീകരണങ്ങളിൽ ഓഫാക്കാം.' },
  tl: { subject: 'Ang {m} mo sa SpendWise', hi: 'Buod ng buwan mo', spent: 'Nagastos mo', vsUp: '{p}% mas mataas kaysa {pm}', vsDown: '{p}% mas mababa kaysa {pm}', vsSame: 'Halos pareho sa {pm}', income: 'Kita', saved: 'Natira', budget: 'Nagamit na budget', cats: 'Saan napunta', top: 'Pinakamalaking gastos', items: '{n} gastos', none: 'Walang gastos noong {m}. Bagong buwan na!', open: 'Buksan ang SpendWise', foot: 'Natanggap mo ito dahil naka-on ang “Buwanang buod sa email”. I-off ito sa SpendWise → Settings.' },
};
const COLS = ['#E0982B', '#4F6BED', '#1E9E73', '#E58BA6', '#8E6BBF', '#2BA3B8'];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function buildEmail(u, mon) {
  const lang = T[u.lang] ? u.lang : 'en', L = T[lang], rtl = lang === 'ar', dir = rtl ? 'rtl' : 'ltr', al = rtl ? 'right' : 'left';
  const fmt = moneyFmt(lang, u.cur || 'AED'), money = n => fmt.format(+n || 0);
  const mName = m => new Intl.DateTimeFormat(locale(lang), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(m + '-15T00:00:00Z'));
  const prevM = (() => { const d = new Date(mon + '-15T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); })();
  const m = mName(mon), pm = new Intl.DateTimeFormat(locale(lang), { month: 'long', timeZone: 'UTC' }).format(new Date(prevM + '-15T00:00:00Z'));
  const cn = c => (CATS[lang] || {})[c] || c;
  const spent = +u.spent || 0, prev = +u.prev || 0, inc = +u.income || 0, budget = +u.budget || 0;
  const subject = L.subject.replace('{m}', m);
  const vs = prev > 0 ? (() => { const p = Math.round((spent - prev) / prev * 100); return Math.abs(p) < 3 ? L.vsSame.replace('{pm}', pm) : (p > 0 ? L.vsUp : L.vsDown).replace('{p}', Math.abs(p)).replace('{pm}', pm); })() : '';
  const card = (inner, pad = 22) => `<tr><td style="padding:0 0 14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #E4E7EF;border-radius:18px"><tr><td style="padding:${pad}px;text-align:${al}">${inner}</td></tr></table></td></tr>`;
  const h3 = s => `<div style="font-size:15px;font-weight:700;color:#14213D;margin:0 0 12px">${esc(s)}</div>`;
  let body = '';
  if (!(+u.n > 0)) body = card(`<div style="font-size:16px;color:#14213D">${esc(L.none.replace('{m}', m))}</div>`);
  else {
    const stat = (k, v, c) => `<td style="padding:6px;width:33%;text-align:center"><div style="font-size:12px;color:#6B7385">${esc(k)}</div><div style="font-size:17px;font-weight:700;color:${c || '#14213D'}">${esc(v)}</div></td>`;
    const used = budget > 0 ? Math.round(spent / budget * 100) : null;
    body += card(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${stat(L.income, money(inc), '#1E9E73')}${stat(L.saved, money(Math.max(0, inc - spent)))}${used !== null ? stat(L.budget, used + '%', used > 100 ? '#D64550' : used >= 90 ? '#E0982B' : '#1E9E73') : stat(L.items.replace('{n}', ''), String(u.n))}</tr></table>`, 14);
    const cats = (u.cats || []).filter(c => +c.a > 0), max = Math.max(1, ...cats.map(c => +c.a));
    if (cats.length) body += card(h3(L.cats) + cats.map((c, i) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 10px"><tr><td style="font-size:14px;color:#14213D;text-align:${al}">${esc(cn(c.c))}</td><td style="font-size:14px;font-weight:700;color:#14213D;text-align:${rtl ? 'left' : 'right'};white-space:nowrap">${esc(money(c.a))} <span style="color:#6B7385;font-weight:400">· ${Math.round(c.a / (spent || 1) * 100)}%</span></td></tr><tr><td colspan="2" style="padding-top:5px"><div style="background:#EEF0F5;border-radius:6px;height:8px;overflow:hidden"><div style="background:${COLS[i % COLS.length]};width:${Math.max(3, Math.round(c.a / max * 100))}%;height:8px;border-radius:6px;${rtl ? 'margin-left:auto' : ''}"></div></div></td></tr></table>`).join(''));
    const top = (u.top || []).filter(x => +x.a > 0);
    if (top.length) body += card(h3(L.top) + top.map(x => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #EEF0F5"><tr><td style="padding:9px 0;font-size:14px;color:#14213D;text-align:${al}">${esc(x.name)}<div style="font-size:12px;color:#6B7385">${esc(x.d)}</div></td><td style="padding:9px 0;font-size:14px;font-weight:700;color:#14213D;text-align:${rtl ? 'left' : 'right'};white-space:nowrap">${esc(money(x.a))}</td></tr></table>`).join(''));
  }
  const html = `<!doctype html><html lang="${lang}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#F3F4F8;font-family:'Segoe UI',Tahoma,Arial,sans-serif;direction:${dir}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F4F8"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 0 14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0E1B3D;background-image:linear-gradient(225deg,#1B2E66,#0E1B3D);border-radius:20px"><tr><td style="padding:26px;text-align:${al};color:#ffffff">
<div style="font-size:15px;font-weight:700;letter-spacing:.2px">Spend<span style="color:#F2B654">Wise</span></div>
<div style="font-size:13px;color:#AFC0E6;margin-top:14px">${esc(L.hi)} · ${esc(m)}</div>
<div style="font-size:13px;color:#AFC0E6;margin-top:10px">${esc(L.spent)}</div>
<div style="font-size:34px;font-weight:700;margin-top:2px">${esc(money(spent))}</div>
${vs ? `<div style="display:inline-block;margin-top:10px;padding:4px 12px;border-radius:99px;background:rgba(255,255,255,.12);font-size:13px">${esc(vs)}</div>` : ''}
</td></tr></table></td></tr>
${body}
<tr><td align="center" style="padding:6px 0 18px"><a href="${SITE}" style="display:inline-block;background:#E0982B;color:#1B1403;text-decoration:none;font-weight:700;padding:13px 28px;border-radius:12px;font-size:15px">${esc(L.open)}</a></td></tr>
<tr><td style="font-size:12px;color:#8A91A3;text-align:center;line-height:1.6;padding:0 10px">${esc(L.foot)}</td></tr>
</table></td></tr></table></body></html>`;
  const text = [subject, '', L.spent + ': ' + money(spent) + (vs ? ' (' + vs + ')' : ''), L.income + ': ' + money(inc), ...(u.cats || []).map(c => '• ' + cn(c.c) + ': ' + money(c.a)), '', SITE, '', L.foot].join('\n');
  return { subject, html, text };
}

export async function sendEmail(to, mail) {
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST', headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: { name: 'SpendWise', email: process.env.REPORT_FROM }, to: [{ email: to }], subject: mail.subject, htmlContent: mail.html, textContent: mail.text, tags: ['monthly-report'] }),
  });
  if (!r.ok) throw new Error('Brevo ' + r.status + ': ' + (await r.text()).slice(0, 200));
}
