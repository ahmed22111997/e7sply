// Monthly statement email (short message, PDF statement attached): shared by monthly-email (scheduled) and report-test (admin "send me a test").
// Needs these Netlify environment variables (set by the site owner, never in the code):
//   SUPABASE_SERVICE_ROLE_KEY  Supabase → Project Settings → API keys → service_role / secret key
//   BREVO_API_KEY              Brevo → SMTP & API → API keys (not the SMTP key)
//   REPORT_FROM                the sender address verified in Brevo, e.g. hello@yourdomain.com
import { moneyFmt, locale } from '../src/currency.js';
import { statementPdf } from './statement-pdf.mjs';

export const SUPABASE_URL = process.env.SUPABASE_URL || 'https://xttlmmpukazdyslmfmea.supabase.co';
export const SITE = process.env.SITE_URL || 'https://e7sply.netlify.app/';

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
  en: { subject: 'Your SpendWise statement for {m}', pre: 'Your monthly statement is attached.', title: 'Monthly statement', hello: 'Hello,', intro: 'Your SpendWise statement for {m} is ready. You will find it attached to this email as a PDF.', spent: 'Spent', income: 'Income', vsLabel: 'Vs last month', vsUp: '+{p}%', vsDown: '−{p}%', vsSame: 'Same', inside: 'Inside: every transaction of the month, spending by category and how much of your budget you used.', attached: 'Attached', open: 'Open SpendWise', safe: 'SpendWise will never ask for your password by email.', foot: 'You get this email because “Monthly summary by email” is on. Turn it off in SpendWise → Settings.' },
  ar: { subject: 'كشف حسابك من SpendWise لشهر {m}', pre: 'كشف حسابك الشهري مرفق.', title: 'كشف الحساب الشهري', hello: 'أهلاً،', intro: 'كشف حسابك من SpendWise لشهر {m} جاهز، وهتلاقيه مرفق في الإيميل ده كملف PDF.', spent: 'المصروف', income: 'الدخل', vsLabel: 'مقارنة بالشهر اللي فات', vsUp: '+{p}%', vsDown: '−{p}%', vsSame: 'زيه تقريباً', inside: 'في الملف: كل معاملات الشهر، والمصروف حسب الفئة، وصرفت قد إيه من ميزانيتك.', attached: 'مرفق', open: 'افتح SpendWise', safe: 'SpendWise عمره ما هيطلب منك كلمة المرور في إيميل.', foot: 'الإيميل ده بيوصلك لأن "ملخص شهري على الإيميل" شغّال. تقدر تقفله من SpendWise ← الإعدادات.' },
  ru: { subject: 'Ваша выписка SpendWise за {m}', pre: 'Ежемесячная выписка во вложении.', title: 'Ежемесячная выписка', hello: 'Здравствуйте!', intro: 'Ваша выписка SpendWise за {m} готова. Она во вложении к этому письму в формате PDF.', spent: 'Расходы', income: 'Доход', vsLabel: 'К прошлому месяцу', vsUp: '+{p}%', vsDown: '−{p}%', vsSame: 'Так же', inside: 'Внутри: все операции за месяц, расходы по категориям и использование бюджета.', attached: 'Вложение', open: 'Открыть SpendWise', safe: 'SpendWise никогда не запрашивает пароль по email.', foot: 'Вы получаете это письмо, потому что включены «Итоги месяца на email». Отключить: SpendWise → Настройки.' },
  hi: { subject: '{m} के लिए आपका SpendWise स्टेटमेंट', pre: 'आपका मासिक स्टेटमेंट संलग्न है।', title: 'मासिक स्टेटमेंट', hello: 'नमस्ते,', intro: '{m} का आपका SpendWise स्टेटमेंट तैयार है। यह इस ईमेल में PDF के रूप में संलग्न है।', spent: 'खर्च', income: 'आय', vsLabel: 'पिछले महीने से', vsUp: '+{p}%', vsDown: '−{p}%', vsSame: 'लगभग बराबर', inside: 'इसमें: महीने के सभी लेन-देन, श्रेणी के अनुसार खर्च और आपने बजट का कितना इस्तेमाल किया।', attached: 'संलग्न', open: 'SpendWise खोलें', safe: 'SpendWise कभी भी ईमेल पर आपका पासवर्ड नहीं माँगेगा।', foot: 'यह ईमेल इसलिए आया क्योंकि “ईमेल पर मासिक सारांश” चालू है। इसे SpendWise → सेटिंग्स में बंद करें।' },
  ml: { subject: '{m}-ലെ നിങ്ങളുടെ SpendWise സ്റ്റേറ്റ്മെന്റ്', pre: 'നിങ്ങളുടെ മാസ സ്റ്റേറ്റ്മെന്റ് അറ്റാച്ച് ചെയ്തിട്ടുണ്ട്.', title: 'മാസ സ്റ്റേറ്റ്മെന്റ്', hello: 'നമസ്കാരം,', intro: '{m}-ലെ നിങ്ങളുടെ SpendWise സ്റ്റേറ്റ്മെന്റ് തയ്യാറാണ്. ഈ ഇമെയിലിൽ PDF ആയി അറ്റാച്ച് ചെയ്തിട്ടുണ്ട്.', spent: 'ചെലവ്', income: 'വരുമാനം', vsLabel: 'കഴിഞ്ഞ മാസവുമായി', vsUp: '+{p}%', vsDown: '−{p}%', vsSame: 'ഏകദേശം തുല്യം', inside: 'ഇതിൽ: മാസത്തിലെ എല്ലാ ഇടപാടുകളും, വിഭാഗം തിരിച്ചുള്ള ചെലവും, ബജറ്റ് എത്ര ഉപയോഗിച്ചു എന്നതും.', attached: 'അറ്റാച്ച്മെന്റ്', open: 'SpendWise തുറക്കുക', safe: 'SpendWise ഒരിക്കലും ഇമെയിലിൽ നിങ്ങളുടെ പാസ്‌വേഡ് ചോദിക്കില്ല.', foot: '“ഇമെയിലിൽ മാസ സംഗ്രഹം” ഓണായതിനാലാണ് ഈ ഇമെയിൽ. SpendWise → ക്രമീകരണങ്ങളിൽ ഓഫാക്കാം.' },
  tl: { subject: 'Ang SpendWise statement mo para sa {m}', pre: 'Naka-attach ang buwanang statement mo.', title: 'Buwanang statement', hello: 'Kumusta,', intro: 'Handa na ang SpendWise statement mo para sa {m}. Naka-attach ito sa email na ito bilang PDF.', spent: 'Gastos', income: 'Kita', vsLabel: 'Kumpara noong nakaraang buwan', vsUp: '+{p}%', vsDown: '−{p}%', vsSame: 'Halos pareho', inside: 'Nasa loob: lahat ng transaksyon ng buwan, gastos ayon sa kategorya at kung gaano karami ng budget ang nagamit mo.', attached: 'Naka-attach', open: 'Buksan ang SpendWise', safe: 'Hindi kailanman hihingin ng SpendWise ang password mo sa email.', foot: 'Natanggap mo ito dahil naka-on ang “Buwanang buod sa email”. I-off ito sa SpendWise → Settings.' },
};
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Every expense and income of the month for one account (service key: the account was picked by report_batch).
export async function fetchRows(id, mon) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const q = new URLSearchParams({ select: 'data', user_id: 'eq.' + id, deleted: 'eq.false', 'data->>date': 'like.' + mon + '-*', order: 'updated_at.asc', limit: '2000' });
  const r = await fetch(SUPABASE_URL + '/rest/v1/transactions?' + q, { headers: { apikey: key, Authorization: 'Bearer ' + key } });
  if (!r.ok) throw new Error('transactions ' + r.status + ': ' + (await r.text()).slice(0, 200));
  return (await r.json()).map(x => x.data || {})
    .filter(d => (d.type === 'expense' || d.type === 'income') && typeof d.amount === 'number' && String(d.date || '').slice(0, 7) === mon)
    .map(d => ({ d: d.date, name: String(d.name || '').slice(0, 80), cat: d.cat, pay: d.pay, type: d.type, a: d.amount }))
    .sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : 0));
}

// A short, bank-style email; the statement itself is the attached PDF (statement-pdf.mjs).
export async function buildMail(u, mon) {
  const lang = T[u.lang] ? u.lang : 'en', L = T[lang], rtl = lang === 'ar', dir = rtl ? 'rtl' : 'ltr', al = rtl ? 'right' : 'left';
  const fmt = moneyFmt(lang, u.cur || 'AED'), money = n => fmt.format(+n || 0);
  const m = new Intl.DateTimeFormat(locale(lang), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(mon + '-15T00:00:00Z'));
  const spent = +u.spent || 0, prev = +u.prev || 0, inc = +u.income || 0;
  const subject = L.subject.replace('{m}', m);
  const p = prev > 0 ? Math.round((spent - prev) / prev * 100) : null;
  const vs = p === null ? '—' : Math.abs(p) < 3 ? L.vsSame : (p > 0 ? L.vsUp : L.vsDown).replace('{p}', Math.abs(p));
  const vsCol = p === null || Math.abs(p) < 3 ? '#14213D' : p > 0 ? '#D64550' : '#1E9E73';
  const file = 'SpendWise-statement-' + mon + '.pdf';
  const pdf = await statementPdf(u, mon, { email: u.email });
  const iso = 'direction:ltr;unicode-bidi:isolate';
  const stat = (k, v, c) => '<td style="padding:12px 6px;width:33%;text-align:center;vertical-align:top"><div style="font-size:12px;color:#6B7385;line-height:1.4">' + esc(k) + '</div><div style="font-size:17px;font-weight:700;color:' + c + ';margin-top:4px;' + iso + '">' + esc(v) + '</div></td>';
  const html = '<!doctype html><html lang="' + lang + '" dir="' + dir + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(subject) + '</title></head>'
    + '<body style="margin:0;padding:0;background:#F3F4F8;font-family:\'Segoe UI\',Tahoma,Arial,sans-serif;direction:' + dir + '">'
    + '<div style="display:none;max-height:0;overflow:hidden;opacity:0">' + esc(L.pre) + '</div>'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F4F8"><tr><td align="center" style="padding:24px 12px">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #E4E7EF;border-radius:20px;overflow:hidden">'
    // header
    + '<tr><td style="background:#0E1B3D;background-image:linear-gradient(225deg,#1B2E66,#0E1B3D);padding:24px 26px;text-align:' + al + ';color:#ffffff">'
    + '<img src="' + SITE + 'icon-192.png" width="34" height="34" alt="" style="border-radius:9px;vertical-align:middle"> <span style="font-size:17px;font-weight:700;vertical-align:middle;' + iso + '">Spend<span style="color:#F2B654">Wise</span></span>'
    + '<div style="font-size:21px;font-weight:700;margin-top:16px">' + esc(L.title) + '</div>'
    + '<div style="font-size:14px;color:#AFC0E6;margin-top:4px">' + esc(m) + '</div></td></tr>'
    // message
    + '<tr><td style="padding:24px 26px 6px;text-align:' + al + ';color:#14213D;font-size:15px;line-height:1.7"><div style="font-weight:700">' + esc(L.hello) + '</div><div style="margin-top:6px">' + esc(L.intro.replace('{m}', m)) + '</div></td></tr>'
    // three numbers
    + '<tr><td style="padding:12px 20px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F6FA;border-radius:14px"><tr>' + stat(L.spent, money(spent), '#14213D') + stat(L.income, money(inc), '#1E9E73') + stat(L.vsLabel, vs, vsCol) + '</tr></table></td></tr>'
    // attachment chip
    + '<tr><td style="padding:14px 20px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E4E7EF;border-radius:14px"><tr>'
    + '<td style="padding:12px 14px;width:48px;vertical-align:middle"><div style="width:40px;height:48px;border-radius:7px;background:#D64550;color:#ffffff;font-size:11px;font-weight:700;text-align:center;line-height:48px;font-family:Arial,sans-serif">PDF</div></td>'
    + '<td style="padding:12px 4px;vertical-align:middle;text-align:' + al + '"><div style="font-size:14px;font-weight:700;color:#14213D;word-break:break-all;' + iso + '">' + esc(file) + '</div><div style="font-size:12px;color:#6B7385;margin-top:2px">' + esc(L.attached) + ' · ' + Math.max(1, Math.round(pdf.length / 1024)) + ' KB</div></td>'
    + '</tr></table></td></tr>'
    + '<tr><td style="padding:12px 26px 0;text-align:' + al + ';color:#6B7385;font-size:13px;line-height:1.7">' + esc(L.inside) + '</td></tr>'
    + '<tr><td align="center" style="padding:20px 26px 24px"><a href="' + SITE + '" style="display:inline-block;background:#E0982B;color:#1B1403;text-decoration:none;font-weight:700;padding:13px 30px;border-radius:12px;font-size:15px">' + esc(L.open) + '</a></td></tr>'
    + '<tr><td style="border-top:1px solid #EEF0F5;padding:16px 26px;text-align:' + al + ';color:#8A91A3;font-size:12px;line-height:1.7">&#128274; ' + esc(L.safe) + '<br>' + esc(L.foot) + '</td></tr>'
    + '</table></td></tr></table></body></html>';
  const text = [L.hello, '', L.intro.replace('{m}', m), '', L.spent + ': ' + money(spent), L.income + ': ' + money(inc), L.vsLabel + ': ' + vs, '', L.inside, '', SITE, '', L.safe, L.foot].join('\n');
  return { subject, html, text, attachment: { name: file, content: pdf.toString('base64') }, pdf };
}

export async function sendEmail(to, mail) {
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST', headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: { name: 'SpendWise', email: process.env.REPORT_FROM }, to: [{ email: to }], subject: mail.subject, htmlContent: mail.html, textContent: mail.text, tags: ['monthly-report'], ...(mail.attachment ? { attachment: [mail.attachment] } : {}) }),
  });
  if (!r.ok) throw new Error('Brevo ' + r.status + ': ' + (await r.text()).slice(0, 200));
}
