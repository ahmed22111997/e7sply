/** SpendWise backend – Google Apps Script bound to a Google Sheet. */
const TABS = {
  'Transactions': ['id','type','name','amount','qty','category','date','note','payment','createdAt','updatedAt','deleted','receipt'],
  'Categories': ['name','budget'],
  'Monthly Budgets': ['month','budget'],
  'Monthly Reports': ['month','expenses','income','savings','transactions','topCategory','generatedAt'],
  'Settings': ['key','value']
};

function doGet() {
  setup();
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('SpendWise')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function sheet_(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(name);
  if (!s) {
    s = ss.insertSheet(name);
    s.appendRow(TABS[name]);
    s.setFrozenRows(1);
    s.getRange(1, 1, 1, TABS[name].length).setFontWeight('bold');
    if (name === 'Transactions') s.getRange('G:G').setNumberFormat('@'); // keep dates as text
    if (name === 'Monthly Budgets' || name === 'Monthly Reports') s.getRange('A:A').setNumberFormat('@');
  }
  return s;
}
function setup() { Object.keys(TABS).forEach(sheet_); }

/** Upsert records by id (idempotent, so retries never duplicate). Returns everything + settings. */
function sync(records, settings) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const s = sheet_('Transactions');
    if (s.getRange(1, 13).getValue() !== 'receipt') s.getRange(1, 13).setValue('receipt').setFontWeight('bold');
    const n = TABS.Transactions.length;
    const last = s.getLastRow();
    const rows = last > 1 ? s.getRange(2, 1, last - 1, n).getValues() : [];
    const idx = {};
    rows.forEach((r, i) => idx[r[0]] = i);
    const fresh = [];
    (records || []).forEach(r => {
      const row = [r.id, r.type, r.name, r.amount, r.qty || '', r.cat, r.date, r.note || '', r.pay || '',
                   r.createdAt || r.updatedAt, r.updatedAt, !!r.deleted, r.receipt || ''];
      if (r.id in idx) {
        const i = idx[r.id];
        if (Number(rows[i][10]) <= r.updatedAt) {           // newest edit wins
          rows[i] = row;
          s.getRange(i + 2, 1, 1, n).setValues([row]);
        }
      } else {
        idx[r.id] = rows.length + fresh.length;
        fresh.push(row);
      }
    });
    if (fresh.length) {
      s.getRange(last + 1, 1, fresh.length, n).setValues(fresh);
      fresh.forEach(r => rows.push(r));
    }
    const out = rows.map(r => ({
      id: String(r[0]), type: r[1], name: r[2], amount: Number(r[3]), qty: r[4], cat: r[5],
      date: r[6] instanceof Date ? Utilities.formatDate(r[6], Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(r[6]),
      note: r[7], pay: r[8], createdAt: Number(r[9]), updatedAt: Number(r[10]),
      deleted: r[11] === true || r[11] === 'TRUE',
      receipt: String(r[12] || '')
    }));
    return { records: out, settings: saveSettings_(settings) };
  } finally { lock.releaseLock(); }
}

function saveSettings_(st) {
  const s = sheet_('Settings');
  const vals = s.getDataRange().getValues();
  let row = vals.findIndex(r => r[0] === 'app');
  let stored = row > 0 ? JSON.parse(vals[row][1] || 'null') : null;
  if (st && (!stored || (st.updatedAt || 0) >= (stored.updatedAt || 0))) {
    stored = st;
    if (row > 0) s.getRange(row + 1, 2).setValue(JSON.stringify(st));
    else s.appendRow(['app', JSON.stringify(st)]);
    mirror_('Categories', (st.cats || []).map(c => [c.n, c.b || 0]));
    const mb = sheet_('Monthly Budgets');
    const month = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM');
    const data = mb.getDataRange().getValues();
    const r = data.findIndex(x => x[0] === month);
    if (r > 0) mb.getRange(r + 1, 2).setValue(st.budget || 0); else mb.appendRow([month, st.budget || 0]);
  }
  return stored;
}
function mirror_(name, rows) {
  const s = sheet_(name);
  if (s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, TABS[name].length).clearContent();
  if (rows.length) s.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
}

/** Writes one row into "Monthly Reports". month = 'yyyy-MM' (defaults to last month). */
function generateMonthlyReport(month) {
  const tz = Session.getScriptTimeZone();
  if (!month) { const d = new Date(); d.setDate(0); month = Utilities.formatDate(d, tz, 'yyyy-MM'); }
  const data = sheet_('Transactions').getDataRange().getValues().slice(1)
    .filter(r => r[11] !== true && String(r[6]).indexOf(month) === 0);
  let exp = 0, inc = 0, cats = {}, n = 0;
  data.forEach(r => {
    if (r[1] === 'income') inc += Number(r[3]);
    else { exp += Number(r[3]); n++; cats[r[5]] = (cats[r[5]] || 0) + Number(r[3]); }
  });
  const top = Object.keys(cats).sort((a, b) => cats[b] - cats[a])[0] || '';
  const rs = sheet_('Monthly Reports');
  const rows = rs.getDataRange().getValues();
  const row = [month, exp, inc, inc - exp, n, top, new Date()];
  const i = rows.findIndex(r => r[0] === month);
  if (i > 0) rs.getRange(i + 1, 1, 1, row.length).setValues([row]); else rs.appendRow(row);
  return row;
}
function generateLastMonthReport() { generateMonthlyReport(); }

/** Called from Settings → "Generate monthly report automatically". */
function setAutoReport(on) {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'generateLastMonthReport')
    .forEach(t => ScriptApp.deleteTrigger(t));
  if (on) ScriptApp.newTrigger('generateLastMonthReport').timeBased().onMonthDay(1).atHour(6).create();
  return !!on;
}

/** ---- Netlify / external access ---- */
function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const key = PropertiesService.getScriptProperties().getProperty('API_KEY');
    if (!key || body.key !== key) return json_({ error: 'unauthorized' });
    if (body.fn === 'sync') return json_({ ok: sync(body.args[0], body.args[1]) });
    if (body.fn === 'setAutoReport') return json_({ ok: setAutoReport(body.args[0]) });
    if (body.fn === 'setWeeklyEmail') return json_({ ok: setWeeklyEmail(body.args[0]) });
    if (body.fn === 'sendWeeklyReport') return json_({ ok: sendWeeklyReport() });
    if (body.fn === 'saveReceipt') return json_({ ok: saveReceipt(body.args[0], body.args[1]) });
    if (body.fn === 'getReceipt') return json_({ ok: getReceipt(body.args[0]) });
    return json_({ error: 'unknown function' });
  } catch (err) { return json_({ error: String(err) }); }
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
/** Edit the value, run once, then you may delete the value from the code. */
function setApiKey() { PropertiesService.getScriptProperties().setProperty('API_KEY', 'PUT-A-LONG-RANDOM-STRING-HERE'); }

/** ---- Weekly email report ---- */
function getSettings_() {
  const v = sheet_('Settings').getDataRange().getValues().find(r => r[0] === 'app');
  try { return v ? JSON.parse(v[1]) : {}; } catch (e) { return {}; }
}
function money_(n) { return Number(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

function esc_(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function sendWeeklyReport() {
  const tz = Session.getScriptTimeZone();
  const st = getSettings_();
  const fmt = d => Utilities.formatDate(d, tz, 'yyyy-MM-dd');
  const now = new Date(), today = fmt(now);
  const wk = fmt(new Date(now.getTime() - 6 * 864e5));
  const sd = st.startDay || 1;
  const pStart = fmt(new Date(now.getFullYear(), now.getMonth() - (now.getDate() < sd ? 1 : 0), sd));

  const rows = sheet_('Transactions').getDataRange().getValues().slice(1)
    .filter(r => r[11] !== true && r[1] === 'expense')
    .map(r => ({ name: String(r[2]), amount: Number(r[3]), cat: String(r[5]),
      date: r[6] instanceof Date ? fmt(r[6]) : String(r[6]) }));
  const week = rows.filter(r => r.date >= wk && r.date <= today);
  const period = rows.filter(r => r.date >= pStart && r.date <= today);
  const sum = a => a.reduce((s, r) => s + r.amount, 0);
  const byCat = {}, items = {};
  week.forEach(r => { byCat[r.cat] = (byCat[r.cat] || 0) + r.amount; const k = r.name.toLowerCase(); items[k] = (items[k] || 0) + 1; });
  const cats = Object.keys(byCat).sort((a, b) => byCat[b] - byCat[a]).slice(0, 6).map(c => [c, byCat[c]]);
  const topItems = Object.keys(items).sort((a, b) => items[b] - items[a]).slice(0, 4);
  const days = [];
  for (let i = 6; i >= 0; i--) { const d = fmt(new Date(now.getTime() - i * 864e5)); days.push([d, sum(rows.filter(r => r.date === d))]); }

  const soon = [];
  (st.plans || []).forEach(p => sched_(p, tz).forEach(s => {
    if (!s.paid && s.date <= fmt(new Date(now.getTime() + 7 * 864e5))) soon.push({ name: p.name, i: s.i + 1, n: p.n, amount: s.amount, date: s.date });
  }));

  const html = buildEmail_({ today: today, pStart: pStart, weekTotal: sum(week), weekCount: week.length,
    periodTotal: sum(period), budget: st.budget || 0, cats: cats, days: days, topItems: topItems, soon: soon });
  MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), name: 'SpendWise',
    subject: 'SpendWise – Weekly Summary | الملخص الأسبوعي', htmlBody: html });
  return 'sent';
}

/** Invoice-style bilingual HTML email (tables + inline styles only, so it renders in every mail app). */
function buildEmail_(d) {
  const NAVY = '#0E1B3D', GOLD = '#E0982B', LINE = '#E4E7EF', SOFT = '#F3F4F8', MUT = '#6B7385';
  const show = s => s.split('-').reverse().join('-');
  const sec = (en, ar) => '<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:22px"><tr>' +
    '<td width="55%" valign="bottom" style="font-size:14px;font-weight:bold;color:' + NAVY + ';padding-bottom:6px;border-bottom:2px solid ' + NAVY + '">' + en + '</td>' +
    '<td width="45%" valign="bottom" align="right" dir="rtl" style="font-size:14px;font-weight:bold;color:' + NAVY + ';padding-bottom:6px;border-bottom:2px solid ' + NAVY + '">' + ar + '</td></tr></table>';
  const kv = (en, ar, val, color, shade) => '<tr style="background:' + (shade ? SOFT : '#fff') + '"><td width="42%" style="padding:9px 8px;font-size:13px">' + en + '</td>' +
    '<td width="36%" align="right" dir="rtl" style="padding:9px 8px;font-size:13px;color:' + MUT + '">' + ar + '</td>' +
    '<td width="22%" align="right" style="padding:9px 8px;font-size:14px;font-weight:bold;white-space:nowrap;color:' + (color || NAVY) + '">' + val + '</td></tr>';
  const th = (en, ar, al) => '<td align="' + (al || 'left') + '" style="padding:8px;background:' + SOFT + ';font-size:12px;color:' + MUT + '">' + en + '<br>' + ar + '</td>';
  const bar = pct => '<table width="100%" cellpadding="0" cellspacing="0" style="background:' + LINE + ';border-radius:4px"><tr>' +
    '<td width="' + Math.max(2, Math.min(100, Math.round(pct))) + '%" style="background:' + GOLD + ';height:8px;font-size:1px;line-height:1px;border-radius:4px">&nbsp;</td><td style="font-size:1px">&nbsp;</td></tr></table>';

  const remaining = d.budget ? d.budget - d.periodTotal : null;
  const usedPct = d.budget ? Math.round(d.periodTotal / d.budget * 100) : 0;
  let h = '<div style="background:#F3F4F8;padding:20px 8px;font-family:Arial,Helvetica,sans-serif">' +
    '<div style="max-width:620px;margin:0 auto;background:#fff;border:1px solid ' + LINE + ';color:#14213D">' +
    // header band
    '<table width="100%" cellpadding="0" cellspacing="0" style="background:' + NAVY + '"><tr>' +
    '<td style="padding:24px"><span style="font-size:26px;font-weight:bold;color:#fff">Spend</span><span style="font-size:26px;font-weight:bold;color:' + GOLD + '">Wise</span></td>' +
    '<td align="right" style="padding:24px;color:#fff"><div style="font-size:17px;font-weight:bold">Weekly Summary</div><div dir="rtl" style="font-size:16px;font-weight:bold;margin-top:4px">الملخص الأسبوعي</div></td></tr></table>' +
    '<div style="padding:8px 24px 28px">' +
    // info rows
    '<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;font-size:13px">' +
    '<tr><td style="padding:5px 0;font-weight:bold">Date</td><td style="padding:5px 0">' + show(d.today) + '</td><td align="right" dir="rtl" style="padding:5px 0;font-weight:bold">التاريخ</td></tr>' +
    '<tr><td style="padding:5px 0;font-weight:bold">Period</td><td style="padding:5px 0">' + show(d.pStart) + ' → ' + show(d.today) + '</td><td align="right" dir="rtl" style="padding:5px 0;font-weight:bold">الفترة</td></tr>' +
    '<tr><td style="padding:5px 0;font-weight:bold">Currency</td><td style="padding:5px 0">AED</td><td align="right" dir="rtl" style="padding:5px 0;font-weight:bold">العملة</td></tr></table>' +
    // totals
    sec('Summary', 'الملخص') +
    '<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:6px">' +
    kv('Spent in the last 7 days', 'المصروف آخر أسبوع', money_(d.weekTotal), NAVY, true) +
    kv('Number of purchases', 'عدد المشتريات', d.weekCount, NAVY, false) +
    kv('Spent this period', 'المصروف في الفترة', money_(d.periodTotal), NAVY, true) +
    (d.budget ? kv('Monthly budget', 'الميزانية الشهرية', money_(d.budget), NAVY, false) +
      kv('Remaining', 'المتبقي', money_(remaining), remaining < 0 ? '#D64550' : '#1E9E73', true) : '') +
    '</table>' +
    (d.budget ? '<table width="100%" cellpadding="0" cellspacing="0" style="margin:10px 0 4px"><tr><td style="font-size:12px;color:' + MUT + '">' + usedPct + '% used</td><td align="right" dir="rtl" style="font-size:12px;color:' + MUT + '">مستخدم</td></tr></table>' + bar(usedPct) : '');

  if (d.cats.length) {
    h += sec('Top categories', 'أعلى الفئات') + '<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:6px"><tr>' +
      th('Category', 'الفئة') + th('Amount', 'المبلغ', 'right') + th('%', '', 'right') + '<td style="background:' + SOFT + '" width="30%"></td></tr>';
    d.cats.forEach((c, i) => {
      const pct = d.weekTotal ? c[1] / d.weekTotal * 100 : 0;
      h += '<tr><td style="padding:9px 8px;font-size:13px;border-bottom:1px solid ' + LINE + '">' + esc_(c[0]) + '</td>' +
        '<td align="right" style="padding:9px 8px;font-size:13px;border-bottom:1px solid ' + LINE + ';white-space:nowrap">' + money_(c[1]) + '</td>' +
        '<td align="right" style="padding:9px 8px;font-size:13px;border-bottom:1px solid ' + LINE + '">' + Math.round(pct) + '%</td>' +
        '<td style="padding:9px 8px;border-bottom:1px solid ' + LINE + '">' + bar(pct) + '</td></tr>';
    });
    h += '</table>';
  }

  const mx = Math.max(1, ...d.days.map(x => x[1]));
  h += sec('Last 7 days', 'آخر أسبوع') + '<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:6px">';
  d.days.forEach((x, i) => {
    h += '<tr style="background:' + (i % 2 ? '#fff' : SOFT) + '"><td style="padding:7px 8px;font-size:13px;width:90px">' + show(x[0]).slice(0, 5) + '</td>' +
      '<td style="padding:7px 8px">' + (x[1] ? bar(x[1] / mx * 100) : '') + '</td>' +
      '<td align="right" style="padding:7px 8px;font-size:13px;white-space:nowrap;width:90px">' + (x[1] ? money_(x[1]) : '–') + '</td></tr>';
  });
  h += '</table>';

  if (d.topItems.length) h += sec('Most bought', 'الأكثر شراءً') + '<p style="font-size:13px;margin:10px 0 0">' + d.topItems.map(esc_).join(' · ') + '</p>';

  if (d.soon.length) {
    h += sec('Tabby installments due within 7 days', 'أقساط تابي المستحقة خلال أسبوع') + '<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:6px"><tr>' +
      th('Purchase', 'المشتريات') + th('Due', 'الاستحقاق') + th('Amount', 'المبلغ', 'right') + '</tr>';
    d.soon.forEach(s => {
      h += '<tr><td style="padding:9px 8px;font-size:13px;border-bottom:1px solid ' + LINE + '">' + esc_(s.name) + ' (' + s.i + '/' + s.n + ')</td>' +
        '<td style="padding:9px 8px;font-size:13px;border-bottom:1px solid ' + LINE + '">' + show(s.date) + '</td>' +
        '<td align="right" style="padding:9px 8px;font-size:13px;border-bottom:1px solid ' + LINE + ';white-space:nowrap">' + money_(s.amount) + '</td></tr>';
    });
    h += '</table>';
  }

  h += '</div><table width="100%" cellpadding="0" cellspacing="0" style="background:' + SOFT + '"><tr>' +
    '<td width="50%" style="padding:14px 24px;font-size:11px;color:' + MUT + '">Generated automatically by SpendWise · AED</td>' +
    '<td width="50%" align="right" dir="rtl" style="padding:14px 24px;font-size:11px;color:' + MUT + '">أُنشئ تلقائيًا بواسطة التطبيق</td></tr></table></div></div>';
  return h;
}

function sched_(p, tz) {
  const base = Math.floor(p.total / p.n * 100) / 100, out = [];
  const f = p.first.split('-').map(Number);
  for (let i = 0; i < p.n; i++) {
    const dt = p.every === 'month'
      ? new Date(f[0], f[1] - 1 + i, Math.min(f[2], new Date(f[0], f[1] + i, 0).getDate()))
      : new Date(f[0], f[1] - 1, f[2] + i * (+p.every || 14));
    out.push({ i: i, date: Utilities.formatDate(dt, tz, 'yyyy-MM-dd'),
      amount: i === p.n - 1 ? Math.round((p.total - base * (p.n - 1)) * 100) / 100 : base, paid: (p.paid || {})[i] });
  }
  return out;
}

/** Friday 6 pm weekly email on/off. Run sendWeeklyReport once in the editor first to grant mail permission. */
function setWeeklyEmail(on) {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'sendWeeklyReport')
    .forEach(t => ScriptApp.deleteTrigger(t));
  if (on) ScriptApp.newTrigger('sendWeeklyReport').timeBased().onWeekDay(ScriptApp.WeekDay.FRIDAY).atHour(18).create();
  return !!on;
}

/** ---- Receipts stored privately in your Google Drive (folder "SpendWise Receipts") ---- */
function receiptFolder_() {
  const it = DriveApp.getFoldersByName('SpendWise Receipts');
  return it.hasNext() ? it.next() : DriveApp.createFolder('SpendWise Receipts');
}
/** Run once from the editor to create the folder and grant Drive permission. */
function setupReceipts() { receiptFolder_(); }

function saveReceipt(id, dataUrl) {
  const s = String(dataUrl), i = s.indexOf(',');
  if (i < 0) throw new Error('bad image');
  const mime = (/^data:([^;]+);/.exec(s.slice(0, i)) || [])[1] || 'image/jpeg';
  const blob = Utilities.newBlob(Utilities.base64Decode(s.slice(i + 1)), mime, 'receipt-' + id + '.jpg');
  return receiptFolder_().createFile(blob).getId();
}

function getReceipt(fileId) {
  const folder = receiptFolder_(), f = DriveApp.getFileById(fileId);
  let inside = false;
  const p = f.getParents();
  while (p.hasNext()) if (p.next().getId() === folder.getId()) inside = true;
  if (!inside) throw new Error('not allowed');
  const b = f.getBlob();
  return 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes());
}
