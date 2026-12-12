// Which reminders are due today: Tabby installments (the day before, on the day, overdue)
// and budgets at 90% / 100%. Used by the app when it opens and by the service worker's
// background check. Each reminder has a stable id so it is shown only once.
import { today, addDays2, inP, curPeriod, sum, pending } from './core.js';
import { reportRange } from './report.js';
import { effBudget } from './money-tools.js';

const S = {
  en: {
    dT: "Debt due tomorrow", dD: "Debt due today", dL: "Debt overdue", dLent: "owes you", dOwe: "you owe",
    tomorrow: 'Tabby installment due tomorrow', today: 'Tabby installment due today',
    late: n => n + (n === 1 ? ' Tabby installment is' : ' Tabby installments are') + ' overdue',
    b90: 'You have used 90% of your budget', b100: 'You are over budget',
    budget: 'Monthly budget', of: 'of',
    week: 'Your weekly report is ready', weekBody: a => 'Last week you spent ' + a + '. Tap to open it as a PDF.',
  },
  ar: {
    dT: "سلفة مستحقة بكرة", dD: "سلفة مستحقة النهارده", dL: "سلفة متأخرة", dLent: "عليه ليك", dOwe: "عليك ليه",
    tomorrow: 'قسط تابي مستحق بكرة', today: 'قسط تابي مستحق النهارده',
    late: n => (n === 1 ? 'عندك قسط تابي متأخر' : 'عندك ' + n + ' أقساط تابي متأخرة'),
    b90: 'وصلت لـ 90% من الميزانية', b100: 'تخطيت الميزانية',
    budget: 'الميزانية الشهرية', of: 'من',
    week: 'تقريرك الأسبوعي جاهز', weekBody: a => 'صرفت الأسبوع اللي فات ' + a + '. دوس عشان تفتحه PDF.',
  },
  ru: {
    dT: "Долг завтра", dD: "Долг сегодня", dL: "Долг просрочен", dLent: "должен вам", dOwe: "вы должны",
    tomorrow: 'Платёж Tabby завтра', today: 'Платёж Tabby сегодня',
    late: n => (n === 1 ? 'Просрочен 1 платёж Tabby' : 'Просрочено платежей Tabby: ' + n),
    b90: 'Использовано 90% бюджета', b100: 'Бюджет превышен', budget: 'Бюджет на месяц', of: 'из',
    week: 'Ваш недельный отчёт готов', weekBody: a => 'На прошлой неделе вы потратили ' + a + '. Нажмите, чтобы открыть PDF.',
  },
  hi: {
    dT: "उधार कल देय", dD: "उधार आज देय", dL: "उधार बकाया", dLent: "आपको देने हैं", dOwe: "आपको देने हैं उन्हें",
    tomorrow: 'Tabby किस्त कल देय है', today: 'Tabby किस्त आज देय है',
    late: n => (n === 1 ? '1 Tabby किस्त बकाया है' : n + ' Tabby किस्तें बकाया हैं'),
    b90: 'आपने बजट का 90% इस्तेमाल कर लिया', b100: 'आप बजट से ऊपर हैं', budget: 'महीने का बजट', of: 'में से',
    week: 'आपकी साप्ताहिक रिपोर्ट तैयार है', weekBody: a => 'पिछले हफ़्ते आपने ' + a + ' खर्च किए। PDF खोलने के लिए टैप करें।',
  },
  ml: {
    dT: "കടം നാളെ", dD: "കടം ഇന്ന്", dL: "കടം കുടിശ്ശിക", dLent: "നിങ്ങൾക്ക് തരാനുണ്ട്", dOwe: "നിങ്ങൾ കൊടുക്കാനുണ്ട്",
    tomorrow: 'Tabby തവണ നാളെ അടയ്ക്കണം', today: 'Tabby തവണ ഇന്ന് അടയ്ക്കണം',
    late: n => n + ' Tabby തവണ കുടിശ്ശിക',
    b90: 'ബജറ്റിന്റെ 90% ഉപയോഗിച്ചു', b100: 'ബജറ്റ് കവിഞ്ഞു', budget: 'മാസ ബജറ്റ്', of: '/',
    week: 'ആഴ്ചത്തെ റിപ്പോർട്ട് തയ്യാർ', weekBody: a => 'കഴിഞ്ഞ ആഴ്ച നിങ്ങൾ ' + a + ' ചെലവാക്കി. PDF തുറക്കാൻ ടാപ്പ് ചെയ്യുക.',
  },
  tl: {
    dT: "Utang na dapat bayaran bukas", dD: "Utang na dapat bayaran ngayon", dL: "Lampas na ang utang", dLent: "may utang sa iyo", dOwe: "may utang ka",
    tomorrow: 'May hulog sa Tabby bukas', today: 'May hulog sa Tabby ngayon',
    late: n => (n === 1 ? 'May 1 hulog sa Tabby na lampas na' : 'May ' + n + ' hulog sa Tabby na lampas na'),
    b90: 'Nagamit mo na ang 90% ng budget', b100: 'Lumampas ka na sa budget', budget: 'Buwanang budget', of: 'sa',
    week: 'Handa na ang lingguhang report mo', weekBody: a => 'Noong nakaraang linggo, gumastos ka ng ' + a + '. I-tap para buksan ang PDF.',
  },
};

export function dueReminders(st, records, catName = c => c, money = n => n.toFixed(2) + ' AED') {
  if (!st) return [];
  const L = S[st.lang] || S.en, d = today(), tmr = addDays2(d, 1), out = [];
  const pend = pending(st.plans || []);
  for (const x of pend) {
    if (x.date === tmr || x.date === d) out.push({
      id: 'tabby:' + x.plan.id + ':' + x.i + ':' + (x.date === d ? 'd' : 't'),
      title: x.date === d ? L.today : L.tomorrow,
      body: x.plan.name + ' (' + (x.i + 1) + '/' + x.plan.n + ') — ' + money(x.amount),
    });
  }
  const late = pend.filter(x => x.date < d);
  if (late.length) out.push({ id: 'late:' + d, title: L.late(late.length), body: late.map(x => x.plan.name + ' — ' + money(x.amount)).slice(0, 3).join('\n') });

  const sd = st.startDay || 1, per = curPeriod(sd);
  const cur = (records || []).filter(x => !x.deleted && x.type === 'expense' && inP(x.date, per, sd));
  const check = (key, name, spent, limit) => {
    if (!(limit > 0)) return;
    const p = spent / limit * 100, lvl = p >= 100 ? 100 : p >= 90 ? 90 : 0;
    if (lvl) out.push({ id: 'b' + lvl + ':' + per + ':' + key, title: lvl === 100 ? L.b100 : L.b90, body: name + ': ' + money(spent) + ' ' + L.of + ' ' + money(limit) });
  };
  check('all', L.budget, sum(cur), effBudget(st, per));
  // weekly report: once a week, when last week had expenses
  const w = reportRange('last', sd, d), wk = (records || []).filter(x => !x.deleted && x.type === 'expense' && x.date >= w.from && x.date <= w.to);
  if (wk.length) out.push({ id: 'week:' + w.from, title: L.week, body: L.weekBody(money(sum(wk))), url: './?report=1' });
  for (const c of st.cats || []) check(c.n, catName(c.n), sum(cur.filter(x => x.cat === c.n)), c.b);
  // debts with a pay-back date: the day before, on the day, and once when overdue
  for (const x of st.debts || []) {
    const left = Math.round(((+x.amount || 0) - (+x.paid || 0)) * 100) / 100;
    if (x.closed || !(left > 0) || !x.due) continue;
    const k = x.due === tmr ? 't' : x.due === d ? 'd' : x.due < d ? 'l' : '';
    if (k) out.push({ id: 'debt:' + x.id + ':' + k + ':' + x.due, title: k === 't' ? L.dT : k === 'd' ? L.dD : L.dL, body: x.name + ' — ' + money(left) + ' (' + (x.dir === 'lent' ? L.dLent : L.dOwe) + ')' });
  }
  return out;
}
