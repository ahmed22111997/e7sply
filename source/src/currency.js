// Currencies: the user's main currency, localized names, and exchange rates.
// Rates come from open.er-api.com (free, no key, updated once a day; their terms ask for the
// "Rates By Exchange Rate API" link, shown on the rates page). Cached for 12 hours and kept for offline use.

// Shown first in the lists: the currencies people in the UAE spend in or send money to.
export const CURS = ['AED', 'SAR', 'QAR', 'KWD', 'BHD', 'OMR', 'EGP', 'JOD', 'LBP', 'MAD', 'INR', 'PKR', 'PHP', 'BDT', 'LKR', 'NPR',
  'RUB', 'UAH', 'KZT', 'USD', 'EUR', 'GBP', 'TRY', 'CNY', 'IDR', 'NGN', 'KES', 'ETB', 'SDG', 'SYP', 'IQD'];
// Quick list on the rates page
export const POPULAR = ['EGP', 'INR', 'PKR', 'PHP', 'RUB', 'BDT', 'USD', 'EUR', 'SAR', 'GBP'];

const names = {};
export function curName(code, lang) {
  const k = lang + code;
  if (!(k in names)) {
    try { names[k] = new Intl.DisplayNames([intlLang(lang), 'en'], { type: 'currency' }).of(code); } catch (e) { names[k] = code; }
  }
  return names[k] || code;
}

// Locale for numbers: the app's language, with UAE conventions; Latin digits everywhere.
const INTL = { tl: 'fil' };
export const intlLang = lang => INTL[lang] || lang || 'en';
export const locale = lang => intlLang(lang) + '-AE-u-nu-latn';

const fmts = {};
export function moneyFmt(lang, cur) {
  const k = lang + cur;
  if (!fmts[k]) {
    try { fmts[k] = new Intl.NumberFormat(locale(lang), { style: 'currency', currency: cur || 'AED', maximumFractionDigits: 2 }); }
    catch (e) { fmts[k] = new Intl.NumberFormat('en', { style: 'currency', currency: cur || 'AED', maximumFractionDigits: 2 }); }
  }
  return fmts[k];
}

const KEY = 'sw_rates', TTL = 12 * 3600e3;
const cached = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };

// { rates: {CODE: units per 1 USD}, updated: ms (provider's update time), fetched: ms, stale: bool } or null
export async function getRates(force) {
  const c = cached();
  if (c && !force && Date.now() - c.fetched < TTL) return c;
  try {
    const r = await fetch('https://open.er-api.com/v6/latest/USD');
    const j = await r.json();
    if (j.result !== 'success' || !j.rates) throw new Error('rates');
    const v = { rates: j.rates, updated: j.time_last_update_unix * 1000, fetched: Date.now() };
    try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* storage full: fine */ }
    return v;
  } catch (e) {
    return c ? { ...c, stale: true } : null;
  }
}

// amount in `from` -> amount in `to`; null when a rate is missing
export function convert(rates, amount, from, to) {
  if (!rates || !rates[from] || !rates[to]) return null;
  return amount / rates[from] * rates[to];
}
