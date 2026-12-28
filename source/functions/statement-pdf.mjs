// Monthly statement as a PDF, laid out like a bank statement: summary, categories, then every
// transaction of the month. Built on the server with pdfkit and free (OFL) fonts bundled into the function.
// Fonts (SIL Open Font License, see fonts/OFL-*.txt) are copied in functions/fonts and bundled.
// pdfkit shapes Arabic, Malayalam and Devanagari letters but does not order right-to-left text, so
// `line()` below places words itself: one font per script, right-to-left words placed from the right.
import PDFDocument from 'pdfkit';
import AR from './fonts/IBMPlexSansArabic_400Regular.ttf';
import ARB from './fonts/IBMPlexSansArabic_700Bold.ttf';
import LA from './fonts/IBMPlexSans_400Regular.ttf';
import LAB from './fonts/IBMPlexSans_700Bold.ttf';
import MLF from './fonts/NotoSansMalayalam_400Regular.ttf';
import MLB from './fonts/NotoSansMalayalam_700Bold.ttf';
import HIF from './fonts/NotoSansDevanagari_400Regular.ttf';
import HIB from './fonts/NotoSansDevanagari_700Bold.ttf';
import LOGO from '../public/icon-192.png';
import { CAT_AR } from '../src/catnames.js';
import ru from '../src/i18n/ru.js';
import hi from '../src/i18n/hi.js';
import ml from '../src/i18n/ml.js';
import tl from '../src/i18n/tl.js';

const B = u => Buffer.from(u);
const FONTS = { ar: [B(AR), B(ARB)], la: [B(LA), B(LAB)], ml: [B(MLF), B(MLB)], hi: [B(HIF), B(HIB)] };
const RTL_CH = /[֐-ࣿיִ-﷿ﹰ-﻿]/, ML_CH = /[ഀ-ൿ]/, HI_CH = /[ऀ-ॿ]/;
const scriptOf = ch => RTL_CH.test(ch) ? 'ar' : ML_CH.test(ch) ? 'ml' : HI_CH.test(ch) ? 'hi' : 'la';

const S = {
  en: { title: 'Monthly statement', account: 'Account', period: 'Period', issued: 'Issued', spent: 'Spent', income: 'Income', net: 'Net', budget: 'Budget used', noBudget: 'No budget set', vsUp: '{p}% more than last month', vsDown: '{p}% less than last month', vsSame: 'About the same as last month', cats: 'Spending by category', tx: 'Transactions', date: 'Date', desc: 'Description', cat: 'Category', pay: 'Payment', amount: 'Amount', total: 'Total spent', count: '{n} transactions', none: 'No transactions recorded this month.', page: 'Page {p} of {n}', more: '{n} more transactions are in the app.', note: 'Made by SpendWise from what you recorded in the app. This is not a bank document.' },
  ar: { title: 'كشف الحساب الشهري', account: 'الحساب', period: 'الفترة', issued: 'تاريخ الإصدار', spent: 'المصروف', income: 'الدخل', net: 'الصافي', budget: 'من الميزانية', noBudget: 'مفيش ميزانية', vsUp: 'أكتر بـ {p}% من الشهر اللي فات', vsDown: 'أقل بـ {p}% من الشهر اللي فات', vsSame: 'تقريباً زي الشهر اللي فات', cats: 'المصروف حسب الفئة', tx: 'المعاملات', date: 'التاريخ', desc: 'البيان', cat: 'الفئة', pay: 'الدفع', amount: 'المبلغ', total: 'إجمالي المصروف', count: '{n} معاملة', none: 'مفيش معاملات متسجلة الشهر ده.', page: 'صفحة {p} من {n}', more: 'فيه {n} معاملة تانية في التطبيق.', note: 'الكشف ده معمول من SpendWise من اللي سجّلته في التطبيق، ومش مستند بنكي.' },
  ru: { title: 'Ежемесячная выписка', account: 'Аккаунт', period: 'Период', issued: 'Дата', spent: 'Расходы', income: 'Доход', net: 'Итог', budget: 'Бюджет использован', noBudget: 'Бюджет не задан', vsUp: 'на {p}% больше, чем в прошлом месяце', vsDown: 'на {p}% меньше, чем в прошлом месяце', vsSame: 'Примерно как в прошлом месяце', cats: 'Расходы по категориям', tx: 'Операции', date: 'Дата', desc: 'Описание', cat: 'Категория', pay: 'Оплата', amount: 'Сумма', total: 'Всего расходов', count: 'операций: {n}', none: 'В этом месяце операций нет.', page: 'Стр. {p} из {n}', more: 'Ещё {n} операций — в приложении.', note: 'Составлено SpendWise по вашим записям в приложении. Это не банковский документ.' },
  hi: { title: 'मासिक स्टेटमेंट', account: 'अकाउंट', period: 'अवधि', issued: 'जारी', spent: 'खर्च', income: 'आय', net: 'शुद्ध', budget: 'बजट इस्तेमाल', noBudget: 'कोई बजट नहीं', vsUp: 'पिछले महीने से {p}% ज़्यादा', vsDown: 'पिछले महीने से {p}% कम', vsSame: 'लगभग पिछले महीने जितना', cats: 'श्रेणी के अनुसार खर्च', tx: 'लेन-देन', date: 'तारीख़', desc: 'विवरण', cat: 'श्रेणी', pay: 'भुगतान', amount: 'रक़म', total: 'कुल खर्च', count: '{n} लेन-देन', none: 'इस महीने कोई लेन-देन दर्ज नहीं।', page: 'पेज {p} / {n}', more: '{n} और लेन-देन ऐप में हैं।', note: 'SpendWise ने ऐप में आपकी एंट्री से बनाया। यह बैंक दस्तावेज़ नहीं है।' },
  ml: { title: 'മാസ സ്റ്റേറ്റ്മെന്റ്', account: 'അക്കൗണ്ട്', period: 'കാലയളവ്', issued: 'തീയതി', spent: 'ചെലവ്', income: 'വരുമാനം', net: 'ബാക്കി', budget: 'ബജറ്റ് ഉപയോഗം', noBudget: 'ബജറ്റ് ഇല്ല', vsUp: 'കഴിഞ്ഞ മാസത്തേക്കാൾ {p}% കൂടുതൽ', vsDown: 'കഴിഞ്ഞ മാസത്തേക്കാൾ {p}% കുറവ്', vsSame: 'കഴിഞ്ഞ മാസത്തിന് ഏകദേശം തുല്യം', cats: 'വിഭാഗം തിരിച്ച് ചെലവ്', tx: 'ഇടപാടുകൾ', date: 'തീയതി', desc: 'വിവരണം', cat: 'വിഭാഗം', pay: 'പേയ്‌മെന്റ്', amount: 'തുക', total: 'ആകെ ചെലവ്', count: '{n} ഇടപാടുകൾ', none: 'ഈ മാസം ഇടപാടുകൾ ഇല്ല.', page: 'പേജ് {p} / {n}', more: '{n} ഇടപാടുകൾ കൂടി ആപ്പിൽ ഉണ്ട്.', note: 'ആപ്പിലെ നിങ്ങളുടെ എൻട്രികളിൽ നിന്ന് SpendWise തയ്യാറാക്കിയത്. ഇത് ബാങ്ക് രേഖയല്ല.' },
  tl: { title: 'Buwanang statement', account: 'Account', period: 'Panahon', issued: 'Petsa', spent: 'Gastos', income: 'Kita', net: 'Natira', budget: 'Nagamit na budget', noBudget: 'Walang budget', vsUp: '{p}% mas mataas kaysa noong nakaraang buwan', vsDown: '{p}% mas mababa kaysa noong nakaraang buwan', vsSame: 'Halos pareho noong nakaraang buwan', cats: 'Gastos ayon sa kategorya', tx: 'Mga transaksyon', date: 'Petsa', desc: 'Paglalarawan', cat: 'Kategorya', pay: 'Bayad', amount: 'Halaga', total: 'Kabuuang gastos', count: '{n} transaksyon', none: 'Walang transaksyon ngayong buwan.', page: 'Pahina {p} ng {n}', more: 'May {n} pang transaksyon sa app.', note: 'Ginawa ng SpendWise mula sa mga inilagay mo sa app. Hindi ito dokumento ng bangko.' },
};
const PAY_AR = { Cash: 'كاش', Card: 'بطاقة', Tabby: 'تابي', 'Tabby Card': 'كارت تابي', 'Bank transfer': 'تحويل بنكي', Other: 'أخرى' };
const UI = { ru: ru.ui, hi: hi.ui, ml: ml.ui, tl: tl.ui }, CATN = { ar: CAT_AR, ru: ru.cats, hi: hi.cats, ml: ml.cats, tl: tl.cats };
const CATCOL = { 'Family Transfers': '#C77D3A', 'Groceries': '#1E9E73', 'Fish & Seafood': '#2BA3B8', 'Vegetables & Fruits': '#96C36A', 'Restaurants & Takeaway': '#E0982B', 'Transportation': '#4F6BED', 'Housing': '#8E6BBF', 'Utilities': '#F2C94C', 'Shopping': '#E58BA6', 'Healthcare': '#D64550', 'Entertainment': '#5FB7D4', 'Tabby Installments': '#3BC7A4', 'Other': '#9AA3B5' };
const EXTRA = ['#B07CD8', '#F28C6B', '#6BB8F2', '#C9B458', '#7C8AA5'];
const catCol = c => CATCOL[c] || EXTRA[[...String(c)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % EXTRA.length];
const NAVY = '#0E1B3D', NAVY2 = '#1B2E66', GOLD = '#E0982B', INK = '#14213D', MUT = '#6B7385', LINE = '#E4E7EF', SOFT = '#F5F6FA', OK = '#1E9E73', BAD = '#D64550';

// every category of the month (the summary from the database has only the top 6)
export const catTotals = u => {
  if (!Array.isArray(u.rows)) return (u.cats || []).filter(c => +c.a > 0);
  const m = {}; for (const r of u.rows) if (r.type !== 'income' && +r.a > 0) m[r.cat || 'Other'] = (m[r.cat || 'Other'] || 0) + +r.a;
  return Object.entries(m).map(([c, a]) => ({ c, a })).sort((x, y) => y.a - x.a);
};

export async function statementPdf(u, mon, { email = '', issued = new Date() } = {}) {
  const lang = S[u.lang] ? u.lang : 'en', L = S[lang], rtl = lang === 'ar';
  const cur = u.cur || 'AED', nf = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const money = n => nf.format(+n || 0) + ' ' + cur;
  const cn = c => (CATN[lang] || {})[c] || c || '—';
  const pn = p => (lang === 'ar' ? PAY_AR[p] : lang === 'en' ? p : (UI[lang] || {})['p_' + p]) || p || '—';
  const loc = { ar: 'ar-AE-u-nu-latn', tl: 'fil' }[lang] || lang;
  const mName = new Intl.DateTimeFormat(loc, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(mon + '-15T00:00:00Z'));
  const days = new Date(Date.UTC(+mon.slice(0, 4), +mon.slice(5, 7), 0)).getUTCDate();
  const dfmt = d => new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d);
  const period = dfmt(new Date(mon + '-01T00:00:00Z')) + ' – ' + dfmt(new Date(mon + '-' + days + 'T00:00:00Z'));

  const doc = new PDFDocument({ size: 'A4', margin: 0, font: FONTS.la[0], bufferPages: true, info: { Title: 'SpendWise ' + L.title + ' ' + mon, Author: 'SpendWise' } });
  const chunks = []; doc.on('data', c => chunks.push(c)); const done = new Promise(r => doc.on('end', () => r(Buffer.concat(chunks))));
  const W = 595.28, H = 841.89, M = 36, CW = W - 2 * M;

  // ---- text: one font per script; right-to-left lines are placed word by word from the right ----
  const pieces = str => {   // logical order: [{t, s}] split at script changes
    const out = []; for (const ch of String(str)) { const s = /\s/.test(ch) ? null : scriptOf(ch); const last = out[out.length - 1];
      if (last && (s === null || last.s === s || last.s === null)) { last.t += ch; if (last.s === null) last.s = s; } else out.push({ t: ch, s }); }
    return out.map(p => ({ t: p.t, s: p.s || 'la' }));
  };
  const setF = (s, bold, size) => doc.font(FONTS[s][bold ? 1 : 0]).fontSize(size);
  const measureRun = (r, bold, size) => { setF(r.s, bold, size); return doc.widthOfString(r.t); };
  // visual runs for a line: in a right-to-left line, each Arabic word is its own run and the order is reversed
  const runs = (str, bold, size) => {
    let rs = pieces(str);
    if (rtl) {
      // Arabic words, and numbers / dates with no Latin letters ("30 – 2026"), are placed word by word;
      // Latin text such as an email or "3,619.00 AED" stays as one left-to-right piece
      const split = p => p.s === 'ar' || !/[A-Za-z\u00C0-\u024F\u0400-\u04FF@]/.test(p.t);
      const out = []; for (const p of rs) { if (split(p)) { for (const w of p.t.split(/(\s+)/)) if (w) out.push({ t: w, s: /\S/.test(w) ? p.s : 'la' }); } else { const m = p.t.match(/^(\s*)([\s\S]*?)(\s*)$/); if (m[1]) out.push({ t: m[1], s: 'la' }); out.push({ t: m[2], s: p.s }); if (m[3]) out.push({ t: m[3], s: 'la' }); } }
      rs = out.reverse();
    } else {   // left-to-right line: an Arabic name in it is still placed word by word, right to left
      const out = []; for (const p of rs) { if (p.s !== 'ar') { out.push(p); continue; } const m = p.t.match(/^(\s*)([\s\S]*?)(\s*)$/);
        if (m[1]) out.push({ t: m[1], s: 'la' }); out.push(...m[2].split(/(\s+)/).filter(Boolean).map(w => ({ t: w, s: /\S/.test(w) ? 'ar' : 'la' })).reverse()); if (m[3]) out.push({ t: m[3], s: 'la' }); }
      rs = out;
    }
    return rs.map(r => ({ ...r, w: measureRun(r, bold, size) }));
  };
  const fit = (str, bold, size, max) => {   // shorten with … so the text fits
    let s = String(str == null ? '' : str); const wid = x => runs(x, bold, size).reduce((a, r) => a + r.w, 0);
    if (!max || wid(s) <= max) return s;
    while (s.length > 1 && wid(s + '…') > max) s = [...s].slice(0, -1).join('');
    return s.trimEnd() + '…';
  };
  // align: 'start' follows the language (right in Arabic), or 'left' / 'right' / 'center'
  const line = (str, x, y, { w = CW, size = 10, bold = false, color = INK, align = 'start' } = {}) => {
    const s = fit(str, bold, size, w), rs = runs(s, bold, size), tw = rs.reduce((a, r) => a + r.w, 0);
    const al = align === 'start' ? (rtl ? 'right' : 'left') : align === 'end' ? (rtl ? 'left' : 'right') : align;
    let cx = al === 'right' ? x + w - tw : al === 'center' ? x + (w - tw) / 2 : x;
    doc.fillColor(color);
    for (const r of rs) { setF(r.s, bold, size); doc.text(r.t, cx, y, { lineBreak: false }); cx += r.w; }
    return tw;
  };
  const wrap = (str, x, y, { w = CW, size = 9, lh = 1.45, ...o } = {}) => {   // simple word wrap, logical order
    const words = String(str).split(/\s+/), lines = []; let cur = '';
    for (const wd of words) { const t = cur ? cur + ' ' + wd : wd; if (runs(t, o.bold, size).reduce((a, r) => a + r.w, 0) > w && cur) { lines.push(cur); cur = wd; } else cur = t; }
    if (cur) lines.push(cur);
    lines.forEach((l, i) => line(l, x, y + i * size * lh, { w, size, ...o }));
    return lines.length * size * lh;
  };
  // columns: given left-to-right in English order; mirrored for Arabic
  const cols = defs => { let x = M; const out = defs.map(d => { const c = { ...d, x }; x += d.w; return c; }); if (rtl) out.forEach(c => { c.x = M + CW - (c.x - M) - c.w; }); return out; };
  const flip = a => (rtl ? (a === 'left' ? 'right' : a === 'right' ? 'left' : a) : a);

  // ---- header ----
  const header = (first) => {
    const hh = first ? 118 : 54;
    doc.save(); const g = doc.linearGradient(0, 0, W, hh); g.stop(0, NAVY2).stop(1, NAVY); doc.rect(0, 0, W, hh).fill(g); doc.restore();
    doc.save(); doc.circle(rtl ? 40 : W - 40, first ? 20 : 8, first ? 90 : 46).fillOpacity(0.18).fill(GOLD); doc.restore();
    const lx = rtl ? W - M - 30 : M;
    doc.save(); doc.roundedRect(lx, first ? 26 : 14, 30, 30, 8).clip(); doc.image(B(LOGO), lx, first ? 26 : 14, { width: 30, height: 30 }); doc.restore();
    const bx = rtl ? M : M + 40, bw = CW - 40;
    // brand is always "SpendWise" in Latin
    setF('la', true, 16); const sw = doc.widthOfString('Spend'), ww = doc.widthOfString('Wise');
    const brandX = rtl ? bx + bw - sw - ww : bx;
    doc.fillColor('#FFFFFF').text('Spend', brandX, first ? 30 : 18, { lineBreak: false }); doc.fillColor('#F2B654').text('Wise', brandX + sw, first ? 30 : 18, { lineBreak: false });
    if (first) {
      line(L.title, bx, 64, { w: bw, size: 19, bold: true, color: '#FFFFFF' });
      line(mName, bx, 90, { w: bw, size: 11, color: '#C9D4F0' });
      // account box on the other side
      const ax = rtl ? M : W - M - 210;
      [[L.account, email], [L.period, period], [L.issued, dfmt(issued)]].forEach(([k, v], i) => {
        line(k, ax, 34 + i * 24, { w: 210, size: 7.5, color: '#9FB0D8', align: 'end' });
        line(v || '—', ax, 43 + i * 24, { w: 210, size: 9, bold: true, color: '#FFFFFF', align: 'end' });
      });
    } else line(L.title + ' · ' + mName, bx, 20, { w: bw - 20, size: 10, color: '#C9D4F0', align: 'end' });
    return hh;
  };
  const footer = (p, n) => {
    doc.moveTo(M, H - 44).lineTo(W - M, H - 44).lineWidth(0.6).strokeColor(LINE).stroke();
    line(L.note, M, H - 36, { w: CW - 90, size: 7.5, color: MUT });
    line(L.page.replace('{p}', p).replace('{n}', n), M, H - 36, { w: CW, size: 7.5, color: MUT, align: 'end' });
  };

  let y = header(true) + 18;
  const spent = +u.spent || 0, prev = +u.prev || 0, inc = +u.income || 0, budget = +u.budget || 0;

  // ---- summary tiles ----
  const used = budget > 0 ? Math.round(spent / budget * 100) : null;
  const tiles = [[L.spent, money(spent), INK], [L.income, money(inc), OK], [L.net, (inc - spent < 0 ? '−' : '') + money(Math.abs(inc - spent)), inc - spent < 0 ? BAD : INK], [L.budget, used === null ? L.noBudget : used + '%', used === null ? MUT : used > 100 ? BAD : used >= 90 ? GOLD : OK]];
  const tw = (CW - 3 * 10) / 4;
  tiles.forEach(([k, v, c], i) => {
    const tx = rtl ? M + CW - (i + 1) * tw - i * 10 : M + i * (tw + 10);
    doc.roundedRect(tx, y, tw, 58, 10).fillAndStroke('#FFFFFF', LINE);
    if (i === 0) doc.roundedRect(rtl ? tx + tw - 4 : tx, y + 10, 4, 38, 2).fill(GOLD);
    line(k, tx + 12, y + 11, { w: tw - 24, size: 8, color: MUT });
    line(v, tx + 12, y + 28, { w: tw - 24, size: used === null && i === 3 ? 10 : 13, bold: true, color: c });
  });
  y += 70;
  if (prev > 0 && spent > 0) {
    const p = Math.round((spent - prev) / prev * 100);
    const txt = Math.abs(p) < 3 ? L.vsSame : (p > 0 ? L.vsUp : L.vsDown).replace('{p}', Math.abs(p));
    line(txt, M, y, { size: 9, color: p > 0 && Math.abs(p) >= 3 ? BAD : p < 0 && Math.abs(p) >= 3 ? OK : MUT });
    y += 20;
  }

  // ---- categories ----
  const cats = catTotals(u).slice(0, 12);
  if (cats.length) {
    doc.roundedRect(M, y, CW, 30 + cats.length * 24, 12).fillAndStroke(SOFT, LINE);
    line(L.cats, M + 16, y + 11, { w: CW - 32, size: 11, bold: true });
    const max = Math.max(...cats.map(c => +c.a));
    cats.forEach((c, i) => {
      const ry = y + 34 + i * 24, col = catCol(c.c);
      const nameW = 150, amtW = 120, barW = CW - 32 - nameW - amtW - 20;
      const [cName, cBar, cAmt] = cols([{ w: nameW + 16 }, { w: barW + 10 }, { w: amtW + 10 }]);
      doc.circle(rtl ? cName.x + cName.w - 20 : cName.x + 20, ry + 6, 4).fill(col);
      line(cn(c.c), rtl ? cName.x : cName.x + 30, ry, { w: cName.w - 30, size: 9.5 });
      const bx = cBar.x + 5, bw2 = barW;
      doc.roundedRect(bx, ry + 3, bw2, 7, 3.5).fill('#E9ECF3');
      const fw = Math.max(4, bw2 * (+c.a / max));
      doc.roundedRect(rtl ? bx + bw2 - fw : bx, ry + 3, fw, 7, 3.5).fill(col);
      line(money(c.a) + '  ·  ' + Math.round(c.a / (spent || 1) * 100) + '%', cAmt.x, ry, { w: cAmt.w - 16, size: 9.5, bold: true, align: flip('right') });
    });
    y += 30 + cats.length * 24 + 18;
  }

  // ---- transactions ----
  const rows = (u.rows || []).slice(0, 500);
  line(L.tx, M, y, { size: 12, bold: true });
  line(L.count.replace('{n}', rows.length), M, y + 2, { size: 8.5, color: MUT, align: 'end' });
  y += 22;
  const C = cols([{ k: 'date', w: 58 }, { k: 'desc', w: CW - 58 - 120 - 80 - 96 }, { k: 'cat', w: 120 }, { k: 'pay', w: 80 }, { k: 'amount', w: 96, al: 'right' }]);
  const thead = () => {
    doc.rect(M, y, CW, 22).fill(NAVY);
    C.forEach(c => line(L[c.k], c.x + 7, y + 6.5, { w: c.w - 14, size: 8, bold: true, color: '#FFFFFF', align: c.al ? flip(c.al) : 'start' }));
    y += 22;
  };
  if (!rows.length) { line(L.none, M, y + 4, { size: 10, color: MUT }); y += 24; }
  else {
    thead();
    const RH = 21, bottom = H - 60;
    rows.forEach((r, i) => {
      if (y + RH > bottom) { doc.addPage(); y = header(false) + 16; thead(); }
      if (i % 2) doc.rect(M, y, CW, RH).fill(SOFT);
      const inc2 = r.type === 'income', d = String(r.d || '');
      const vals = { date: d.slice(8, 10) + '/' + d.slice(5, 7), desc: r.name || '—', cat: cn(r.cat), pay: pn(r.pay), amount: (inc2 ? '+' : '−') + money(r.a) };
      C.forEach(c => { const pl = c.k === 'cat' && !rtl ? 14 : 7, pr = c.k === 'cat' && rtl ? 14 : 7; line(vals[c.k], c.x + pl, y + 6, { size: 8.5, bold: c.k === 'amount', color: c.k === 'amount' ? (inc2 ? OK : INK) : c.k === 'date' || c.k === 'pay' ? MUT : INK, align: c.al ? flip(c.al) : 'start', w: c.w - pl - pr }); });
      if (r.cat) doc.circle(rtl ? C[2].x + C[2].w - 8 : C[2].x + 8, y + RH / 2, 2.6).fill(catCol(r.cat));
      y += RH;
    });
    doc.moveTo(M, y).lineTo(W - M, y).lineWidth(0.8).strokeColor(LINE).stroke();
    if (y + 30 > H - 60) { doc.addPage(); y = header(false) + 16; }
    y += 8;
    doc.roundedRect(M, y, CW, 30, 8).fill(SOFT);
    line(L.total, M + 14, y + 9, { w: CW / 2, size: 10, bold: true, align: rtl ? 'right' : 'left' });
    line(money(spent), M + 14, y + 9, { w: CW - 28, size: 11, bold: true, align: 'end' });
    y += 40;
  }

  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) { doc.switchToPage(i); footer(i + 1, range.count); }
  doc.end();
  return done;
}
