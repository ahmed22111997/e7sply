// Bank SMS → transactions. UAE banks send one SMS per card payment, e.g.
//   "Purchase of AED 45.50 with Debit Card ending 1234 at CARREFOUR DUBAI on 12-DEC-2026. Avl Bal AED 2,310.00"
//   "تم استخدام بطاقتك المنتهية بـ 1234 بمبلغ 45.50 درهم لدى كارفور بتاريخ 12/12/2026"
// Pure functions (tested in test/sms.test.mjs). One-time codes, declined payments and balance-only
// messages give nothing.
import { norm, uid, guessCat } from './parse.js';
import { today, pad2 } from './core.js';

const CODES = 'AED|USD|EUR|GBP|SAR|QAR|KWD|BHD|OMR|EGP|INR|PKR|PHP|JOD|TRY|CNY';
const AR_CUR = { 'درهم': 'AED', 'د.إ': 'AED', 'دإ': 'AED', 'ريال': 'SAR', 'دولار': 'USD', 'يورو': 'EUR', 'جنيه': 'EGP', 'روبية': 'INR' };
const CUR = `(${CODES}|Dhs?\\.?|درهم|د\\.?إ|ريال|دولار|يورو|جنيه|روبية)`;
const NUM = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,3})?|\\d+(?:\\.\\d{1,3})?)';
const AMT_BEFORE = new RegExp(CUR + '\\s?' + NUM, 'gi');      // AED 45.50
const AMT_AFTER = new RegExp(NUM + '\\s?' + CUR, 'gi');       // 45.50 درهم
const NOT_SPEND = /(av(ai)?l(able)?\.?\s*(bal|cr|limit)|bal(ance)?|limit|رصيد|الرصيد|المتاح|الحد|حد\s)/i;
const BANKY = /(card|debit|credit|purchase|txn|transaction|spent|used for|was used|avl|withdraw|transfer|paid|payment|pos|bank|بطاقة|بطاقتك|عملية|شراء|خصم|سحب|تحويل|دفع|حسابك|إيداع|مبلغ)/i;
const OTP = /(\botp\b|one[\s-]?time|passcode|password|verification code|security code|رمز التحقق|كلمة المرور|رمز التفعيل|الرمز السري|لا تشارك)/i;
const FAILED = /(declined|was not successful|unsuccessful|failed|insufficient|رفض|مرفوضة|لم تتم|فشل)/i;
const INCOME = /(credited|credit of|refund|reversal|reversed|received|deposit(ed)?|salary|incoming|تم إيداع|إيداع|ايداع|استرداد|مسترد|راتب|وارد|أضيف|اضيف)/i;
const SPEND = /(debited|purchase|spent|was used|used for|paid|payment of|withdraw|شراء|خصم|سحب|استخدام|مدفوع|دفع)/i;
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const PLACE = /(,|\s)+(dubai|abu\s?dhabi|sharjah|ajman|al\s?ain|fujairah|ras\s?al\s?khaimah|rak|umm\s?al\s?quwain|uae|ae|are|dxb|auh)\b\.?/gi;

const money = m => +String(m).replace(/,/g, '');
const curOf = c => { c = String(c || '').replace(/\./g, ''); return AR_CUR[c] || AR_CUR[c.replace('دإ', 'د.إ')] || (/^dhs?$/i.test(c) ? 'AED' : c.toUpperCase()); };

/** Looks like a bank message (has an amount with a currency and a banking word)? */
export const looksLikeSms = text => {
  const t = norm(String(text || ''));
  return BANKY.test(t) && (new RegExp(CUR + '\\s?' + NUM, 'i').test(t) || new RegExp(NUM + '\\s?' + CUR, 'i').test(t));
};

function amountOf(t) {
  const hits = [];
  for (const m of t.matchAll(AMT_BEFORE)) hits.push({ i: m.index, cur: m[1], v: money(m[2]) });
  for (const m of t.matchAll(AMT_AFTER)) hits.push({ i: m.index, cur: m[2], v: money(m[1]) });
  hits.sort((a, b) => a.i - b.i);
  // skip amounts that are a balance or a limit ("Avl Bal AED 2,310.00", "الرصيد المتاح 500 درهم")
  const ok = hits.filter(h => h.v > 0 && !NOT_SPEND.test(t.slice(Math.max(0, h.i - 28), h.i)));
  return ok[0] || null;
}

function dateOf(t) {
  let m = t.match(/\b(\d{1,2})[-\s/.]?([A-Za-z]{3})[A-Za-z]*[-\s/.,]*(\d{2,4})\b/);
  if (m && MON.includes(m[2].toLowerCase())) return iso(+m[1], MON.indexOf(m[2].toLowerCase()) + 1, +m[3]);
  m = t.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (m) return iso(+m[3], +m[2], +m[1]);
  m = t.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  return null;
}
function iso(d, mo, y) {
  if (y < 100) y += 2000;
  if (!(mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && y >= 2000 && y <= 2100)) return null;
  const s = y + '-' + pad2(mo) + '-' + pad2(d);
  return s > today() ? null : s;   // a future date is a misread: use today instead
}

function merchantOf(t, income) {
  const stop = '(?=\\s+on\\s+\\d|\\s+on\\s+[A-Za-z]{3}|\\s+dated|\\s+at\\s+\\d{1,2}:|\\s*[,;]|\\.\\s|\\.$|\\s+avl|\\s+available|\\s+bal|\\s+ref|\\s+txn|\\s+card|\\s+using|\\s+for\\s+(?:aed|usd)|\\s+بتاريخ|\\s+في\\s+\\d|\\s+الرصيد|\\s+رصيد|\\s*$)';
  const pats = income
    ? [new RegExp('\\bfrom\\s+(.{2,40}?)' + stop, 'i'), new RegExp('(?:من)\\s+(.{2,40}?)' + stop)]
    : [new RegExp('\\b(?:at|@)\\s+(.{2,40}?)' + stop, 'i'), new RegExp('\\b(?:to|towards)\\s+(.{2,40}?)' + stop, 'i'), new RegExp('(?:لدى|عند|في)\\s+(?!\\d)(.{2,40}?)' + stop)];
  for (const re of pats) {
    const m = t.match(re);
    if (!m) continue;
    let s = m[1].replace(/\*+\d*/g, ' ').replace(PLACE, ' ').replace(/\s+/g, ' ').trim().replace(/[.,:-]+$/, '');
    if (s.length < 2 || /^\d+$/.test(s) || /^(your|the|card|account|حسابك|بطاقتك)$/i.test(s)) continue;
    if (/[A-Z]{3,}/.test(s) && s === s.toUpperCase()) s = s.toLowerCase().replace(/(^|\s)([a-z])/g, (m, a, c) => a + c.toUpperCase());
    return s;
  }
  return '';
}

function one(raw, cats) {
  const t = norm(raw).replace(/[‎‏]/g, '').replace(/\s+/g, ' ').trim();
  if (!t || OTP.test(t) || FAILED.test(t)) return null;
  const a = amountOf(t);
  if (!a) return null;
  const income = INCOME.test(t) && !/(debited|purchase|spent|was used|used for|شراء|خصم|استخدام)/i.test(t);
  if (!income && !SPEND.test(t) && !/(card|بطاقة|بطاقتك)/i.test(t)) return null;   // e.g. "your balance is AED 500"
  const atm = /(\batm\b|cash withdrawal|سحب نقدي|صراف)/i.test(t);
  let name = atm ? 'ATM' : merchantOf(t, income);
  if (!name) name = income ? (/(salary|راتب)/i.test(t) ? 'Salary' : 'Bank credit') : 'Card payment';
  const card = (t.match(/(?:ending(?: with)?|ending in|xx+|\*{2,}|المنتهية\s*(?:بـ|ب|برقم)?)\s*(\d{4})\b/i) || [])[1];
  const cur = curOf(a.cur);
  const note = [card ? '•••• ' + card : '', cur !== 'AED' ? cur + ' ' + a.v : ''].filter(Boolean).join(' · ');
  const pay = (/(transfer|تحويل)/i.test(t) && !/(card|بطاقة)/i.test(t)) || (income && !/(card|بطاقة)/i.test(t)) ? 'Bank transfer' : atm ? 'Cash' : 'Card';
  return {
    key: uid(), type: income ? 'income' : 'expense', name, amount: a.v, qty: '',
    cat: income ? 'Other' : guessCat(name, cats || []), pay, date: dateOf(t) || today(), note, cur, sms: true,
  };
}

/** Parse one or more pasted SMS (separated by blank lines, or one per line). */
export function parseSms(text, cats) {
  const blocks = String(text || '').split(/\n\s*\n+/).map(s => s.trim()).filter(Boolean);
  const msgs = [];
  for (const b of blocks) {
    const lines = b.split('\n').map(s => s.trim()).filter(Boolean);
    const withAmt = lines.filter(l => looksLikeSms(l));
    if (lines.length > 1 && withAmt.length > 1) msgs.push(...lines); else msgs.push(b);
  }
  return msgs.map(m => one(m, cats)).filter(Boolean);
}
