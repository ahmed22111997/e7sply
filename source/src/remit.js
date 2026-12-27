// "Send home": compares what exchange houses offer. The app only does the maths; it never moves money.

// offers: [{ n: name, rate: units of the target currency per 1 of yours, fee: in your currency }]
// amount: what you pay in total, fee included. mid: today's market rate (null when unknown).
// Returns every filled-in offer, best first: { ...offer, i, got, loss, inv, odd }.
//   loss = how much of your money goes to the fee and the rate, against the market rate
//   inv  = the rate looks written the other way round (AED per 1 EGP): left at the end, never "best"
//   odd  = far from the market rate: worth checking for a typing mistake
export function compareOffers(amount, mid, offers) {
  const a = +amount || 0;
  return (offers || []).map((o, i) => {
    const rate = +o.rate || 0, fee = Math.max(0, +o.fee || 0);
    if (!(rate > 0) || !(a > 0)) return null;
    const got = Math.max(0, a - fee) * rate, off = mid > 0 ? Math.abs(rate / mid - 1) : 0;
    const inv = mid > 0 && off > 0.25 && Math.abs(1 / rate / mid - 1) < 0.25;
    return { ...o, i, rate, fee, got, loss: mid > 0 ? a - got / mid : null, inv, odd: !inv && off > 0.25 };
  }).filter(Boolean).sort((x, y) => (x.inv - y.inv) || (y.got - x.got));
}

// Logged transfers: this year's total, and per person, biggest first.
export function remitLog(records, year) {
  const all = (records || []).filter(x => !x.deleted && x.remit).sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
  const yr = all.filter(x => x.date.slice(0, 4) === String(year)), by = {};
  for (const x of yr) { const k = x.remit.to || x.name; by[k] = (by[k] || 0) + x.amount; }
  return { all, count: yr.length, total: yr.reduce((s, x) => s + x.amount, 0), people: Object.entries(by).sort((a, b) => b[1] - a[1]) };
}
