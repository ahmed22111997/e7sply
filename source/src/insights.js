// "This month" notes, worked out from the user's own numbers (no AI, no network):
// category changes against the same point of the previous period, the heaviest weekday,
// the biggest expense, the most visited place, and days without spending.
import { today, shiftMonth, sum, pStart, pEnd, inP, pDays, daysBetween, addDays2, curPeriod } from './core.js';

const S = {
  en: {
    up: (c, p, d) => `${c} is up ${p}% on the same point last month (+${d})`,
    down: (c, p, d) => `${c} is down ${p}% on the same point last month (−${d})`,
    newCat: (c, d) => `New this month: ${c} (${d})`,
    weekday: (w, a) => `You spend the most on ${w}s (about ${a} a day, last 3 months)`,
    biggest: (n, a, d) => `Biggest expense: ${n} — ${a} on ${d}`,
    place: (n, k, a) => `Most visited: ${n}, ${k} times (${a})`,
    noSpend: (k, e) => `${k} of ${e} days without spending`,
    days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  },
  ar: {
    up: (c, p, d) => `${c} زادت ${p}% عن نفس الوقت الشهر اللي فات (+${d})`,
    down: (c, p, d) => `${c} قلّت ${p}% عن نفس الوقت الشهر اللي فات (−${d})`,
    newCat: (c, d) => `جديد الشهر ده: ${c} (${d})`,
    weekday: (w, a) => `أكتر يوم بتصرف فيه: ${w} (حوالي ${a} في اليوم، آخر 3 شهور)`,
    biggest: (n, a, d) => `أكبر مصروف: ${n} — ${a} يوم ${d}`,
    place: (n, k, a) => `أكتر مكان رحته: ${n}، ${k} مرات (${a})`,
    noSpend: (k, e) => `${k} من ${e} يوم من غير مصاريف`,
    days: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
  },
  ru: {
    up: (c, p, d) => `${c}: на ${p}% больше, чем к этому дню в прошлом месяце (+${d})`,
    down: (c, p, d) => `${c}: на ${p}% меньше, чем к этому дню в прошлом месяце (−${d})`,
    newCat: (c, d) => `Новое в этом месяце: ${c} (${d})`,
    weekday: (w, a) => `Больше всего вы тратите в день недели «${w}» (около ${a} в день, последние 3 месяца)`,
    biggest: (n, a, d) => `Самый крупный расход: ${n} — ${a}, ${d}`,
    place: (n, k, a) => `Чаще всего: ${n}, ${k} раз (${a})`,
    noSpend: (k, e) => `${k} из ${e} дней без трат`,
  },
  hi: {
    up: (c, p, d) => `${c} पिछले महीने के इसी समय से ${p}% ज़्यादा (+${d})`,
    down: (c, p, d) => `${c} पिछले महीने के इसी समय से ${p}% कम (−${d})`,
    newCat: (c, d) => `इस महीने नया: ${c} (${d})`,
    weekday: (w, a) => `आप सबसे ज़्यादा ${w} को खर्च करते हैं (लगभग ${a} रोज़, पिछले 3 महीने)`,
    biggest: (n, a, d) => `सबसे बड़ा खर्च: ${n} — ${a}, ${d}`,
    place: (n, k, a) => `सबसे ज़्यादा गए: ${n}, ${k} बार (${a})`,
    noSpend: (k, e) => `${e} में से ${k} दिन बिना खर्च`,
  },
  ml: {
    up: (c, p, d) => `${c} കഴിഞ്ഞ മാസം ഇതേ സമയത്തേക്കാൾ ${p}% കൂടുതൽ (+${d})`,
    down: (c, p, d) => `${c} കഴിഞ്ഞ മാസം ഇതേ സമയത്തേക്കാൾ ${p}% കുറവ് (−${d})`,
    newCat: (c, d) => `ഈ മാസം പുതിയത്: ${c} (${d})`,
    weekday: (w, a) => `ഏറ്റവും കൂടുതൽ ചെലവാക്കുന്നത് ${w} ദിവസം (ദിവസം ഏകദേശം ${a}, കഴിഞ്ഞ 3 മാസം)`,
    biggest: (n, a, d) => `ഏറ്റവും വലിയ ചെലവ്: ${n} — ${a}, ${d}`,
    place: (n, k, a) => `കൂടുതൽ പോയത്: ${n}, ${k} തവണ (${a})`,
    noSpend: (k, e) => `${e} ദിവസത്തിൽ ${k} ദിവസം ചെലവില്ലാതെ`,
  },
  tl: {
    up: (c, p, d) => `Tumaas ng ${p}% ang ${c} kumpara sa parehong araw noong nakaraang buwan (+${d})`,
    down: (c, p, d) => `Bumaba ng ${p}% ang ${c} kumpara sa parehong araw noong nakaraang buwan (−${d})`,
    newCat: (c, d) => `Bago ngayong buwan: ${c} (${d})`,
    weekday: (w, a) => `Pinakamalaki ang gastos mo tuwing ${w} (mga ${a} kada araw, huling 3 buwan)`,
    biggest: (n, a, d) => `Pinakamalaking gastos: ${n} — ${a} noong ${d}`,
    place: (n, k, a) => `Pinakamadalas puntahan: ${n}, ${k} beses (${a})`,
    noSpend: (k, e) => `${k} sa ${e} araw na walang gastos`,
  },
};
const INTL = { tl: 'fil' };
const dayName = (lang, i) => new Date(2024, 0, 7 + i).toLocaleDateString(INTL[lang] || lang, { weekday: 'long' });   // 7 Jan 2024 was a Sunday

const wd = d => new Date(d + 'T00:00:00').getDay();
const place = n => String(n || '').split(/\s[–-]\s|\(/)[0].trim().toLowerCase();

export function insights({ records, month, startDay = 1, lang = 'en', money = n => n.toFixed(2), catName = c => c, now = today() }) {
  const L = S[lang] || S.en, sd = startDay || 1, out = [];
  const ex = (records || []).filter(x => !x.deleted && x.type === 'expense');
  const isNow = month === curPeriod(sd);
  const start = pStart(month, sd), end = isNow ? now : pEnd(month, sd);
  const elapsed = Math.max(1, daysBetween(start, end) + 1);
  const cur = ex.filter(x => inP(x.date, month, sd) && x.date <= end);
  if (!cur.length) return out;

  // categories vs the same number of days into the previous period
  const pm = shiftMonth(month, -1), pS = pStart(pm, sd), pE = isNow ? addDays2(pS, Math.min(elapsed, pDays(pm, sd)) - 1) : pEnd(pm, sd);
  const prev = ex.filter(x => x.date >= pS && x.date <= pE);
  const by = a => a.reduce((m, x) => (m[x.cat] = (m[x.cat] || 0) + x.amount, m), {});
  const c1 = by(cur), c0 = by(prev);
  if (prev.length) {
    const ch = Object.keys({ ...c1, ...c0 }).map(c => ({ c, a: c1[c] || 0, b: c0[c] || 0 })).map(x => ({ ...x, d: x.a - x.b, p: x.b ? Math.round((x.a - x.b) / x.b * 100) : null }));
    const up = ch.filter(x => x.b > 0 && x.d >= 50 && x.p >= 20).sort((a, b) => b.d - a.d)[0];
    const fresh = ch.filter(x => x.b === 0 && x.a >= 100).sort((a, b) => b.a - a.a)[0];
    const down = ch.filter(x => x.b > 0 && -x.d >= 50 && x.p <= -20).sort((a, b) => a.d - b.d)[0];
    if (up) out.push({ icon: 'chart-increasing', tone: 'warn', text: L.up(catName(up.c), up.p, money(up.d)) });
    else if (fresh) out.push({ icon: 'chart-increasing', tone: 'warn', text: L.newCat(catName(fresh.c), money(fresh.a)) });
    if (down) out.push({ icon: 'gem-stone', tone: 'ok', text: L.down(catName(down.c), -down.p, money(-down.d)) });
  }

  // heaviest weekday over the last ~90 days (needs a few weeks of data to mean anything)
  const from = addDays2(now, -90), recent = ex.filter(x => x.date > from && x.date <= now);
  const daysSeen = new Set(recent.map(x => x.date));
  if (daysSeen.size >= 14) {
    const tot = Array(7).fill(0), cnt = Array(7).fill(0);
    for (let i = 0; i < 90; i++) cnt[wd(addDays2(now, -i))]++;
    recent.forEach(x => tot[wd(x.date)] += x.amount);
    const avg = tot.map((t, i) => t / cnt[i]), mean = avg.reduce((a, b) => a + b, 0) / 7, top = avg.indexOf(Math.max(...avg));
    if (avg[top] >= mean * 1.3) out.push({ icon: 'spiral-calendar', tone: 'info', text: L.weekday(L.days ? L.days[top] : dayName(lang, top), money(avg[top])) });
  }

  // biggest single expense this period
  const big = cur.reduce((a, b) => (b.amount > a.amount ? b : a));
  if (cur.length >= 3) out.push({ icon: 'receipt', tone: 'info', text: L.biggest(big.name || catName(big.cat), money(big.amount), big.date) });

  // most visited place (3+ visits)
  const pl = {};
  cur.forEach(x => { const k = place(x.name); if (k.length > 1 && k !== '—' && k !== 'invoice') { pl[k] = pl[k] || { n: String(x.name).split(/\s[–-]\s|\(/)[0].trim(), k: 0, a: 0 }; pl[k].k++; pl[k].a += x.amount; } });
  const fav = Object.values(pl).sort((a, b) => b.k - a.k || b.a - a.a)[0];
  if (fav && fav.k >= 3) out.push({ icon: 'shopping-bags', tone: 'info', text: L.place(fav.n, fav.k, money(fav.a)) });

  // days without spending
  const spent = new Set(cur.map(x => x.date)).size, free = elapsed - spent;
  if (elapsed >= 7 && free > 0) out.push({ icon: 'trophy', tone: 'ok', text: L.noSpend(free, elapsed) });

  return out.slice(0, 5);
}
