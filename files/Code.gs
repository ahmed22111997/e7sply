/** SpendWise backend – Google Apps Script bound to a Google Sheet. */
const TABS = {
  'Transactions': ['id','type','name','amount','qty','category','date','note','payment','createdAt','updatedAt','deleted'],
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
    const n = TABS.Transactions.length;
    const last = s.getLastRow();
    const rows = last > 1 ? s.getRange(2, 1, last - 1, n).getValues() : [];
    const idx = {};
    rows.forEach((r, i) => idx[r[0]] = i);
    const fresh = [];
    (records || []).forEach(r => {
      const row = [r.id, r.type, r.name, r.amount, r.qty || '', r.cat, r.date, r.note || '', r.pay || '',
                   r.createdAt || r.updatedAt, r.updatedAt, !!r.deleted];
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
      deleted: r[11] === true || r[11] === 'TRUE'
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

function sendWeeklyReport() {
  const tz = Session.getScriptTimeZone();
  const st = getSettings_();
  const fmt = d => Utilities.formatDate(d, tz, 'yyyy-MM-dd');
  const now = new Date(), today = fmt(now);
  const weekAgo = new Date(now.getTime() - 6 * 864e5), wk = fmt(weekAgo);
  const sd = st.startDay || 1;
  let ps = new Date(now.getFullYear(), now.getMonth() - (now.getDate() < sd ? 1 : 0), sd);
  const pStart = fmt(ps);

  const rows = sheet_('Transactions').getDataRange().getValues().slice(1)
    .filter(r => r[11] !== true && r[1] === 'expense')
    .map(r => ({ name: String(r[2]), amount: Number(r[3]), cat: String(r[5]),
      date: r[6] instanceof Date ? fmt(r[6]) : String(r[6]) }));
  const week = rows.filter(r => r.date >= wk && r.date <= today);
  const period = rows.filter(r => r.date >= pStart && r.date <= today);
  const sum = a => a.reduce((s, r) => s + r.amount, 0);
  const byCat = {}, items = {};
  week.forEach(r => { byCat[r.cat] = (byCat[r.cat] || 0) + r.amount; items[r.name.toLowerCase()] = (items[r.name.toLowerCase()] || 0) + 1; });
  const topCats = Object.keys(byCat).sort((a, b) => byCat[b] - byCat[a]).slice(0, 5);
  const topItems = Object.keys(items).sort((a, b) => items[b] - items[a]).slice(0, 3);

  const soon = [];
  (st.plans || []).forEach(p => sched_(p, tz).forEach(s => {
    if (!s.paid && s.date <= fmt(new Date(now.getTime() + 7 * 864e5))) soon.push(p.name + ' (' + (s.i + 1) + '/' + p.n + ') – ' + money_(s.amount) + ' – ' + s.date);
  }));

  let html = '<div style="font-family:Arial,sans-serif;max-width:520px">' +
    '<h2 style="color:#0E1B3D">SpendWise – weekly summary</h2>' +
    '<p><b>Last 7 days:</b> AED ' + money_(sum(week)) + ' (' + week.length + ' purchases)</p>' +
    '<p><b>This period (' + pStart + ' → ' + today + '):</b> AED ' + money_(sum(period)) +
    (st.budget ? ' of AED ' + money_(st.budget) + ' (' + Math.round(sum(period) / st.budget * 100) + '%)' : '') + '</p>';
  if (topCats.length) html += '<h3>Top categories</h3><ul>' + topCats.map(c => '<li>' + c + ': AED ' + money_(byCat[c]) + '</li>').join('') + '</ul>';
  if (topItems.length) html += '<h3>Most bought</h3><p>' + topItems.join(', ') + '</p>';
  if (soon.length) html += '<h3>Tabby installments due within 7 days</h3><ul>' + soon.map(s => '<li>' + s + '</li>').join('') + '</ul>';
  html += '</div>';

  MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: 'SpendWise – weekly summary', htmlBody: html });
  return 'sent';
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
