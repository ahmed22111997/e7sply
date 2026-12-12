// Scheduled (see netlify.toml): on the 1st–7th of each month, sends last month's summary to accounts
// that turned on "Monthly summary by email" and have not had it yet. At most 200 a run, so the Brevo
// free plan (300 a day) keeps room for password emails; anyone left over is sent the next day.
import { rpc, lastMonth, buildMail, fetchRows, sendEmail, missingEnv } from './report-email.mjs';

export const handler = async () => {
  const miss = missingEnv();
  if (miss.length) { console.log('monthly-email: not set up, missing ' + miss.join(', ')); return { statusCode: 200, body: 'not configured' }; }
  const mon = lastMonth(), started = Date.now();
  const batch = await rpc('report_batch', { mon, lim: 200 });
  const done = [], failed = [];
  for (let i = 0; i < batch.length && Date.now() - started < 22000; i += 8) {   // 8 at a time, stop before the 30 s limit
    await Promise.all(batch.slice(i, i + 8).map(async u => {
      try { if (+u.n > 0) { u.rows = await fetchRows(u.id, mon); await sendEmail(u.email, await buildMail(u, mon)); } done.push(u.id); }   // nothing spent: mark it, send nothing
      catch (e) { failed.push(u.id); console.log('monthly-email failed for one account: ' + e.message); }
    }));
  }
  if (done.length) await rpc('report_mark', { ids: done, mon });
  console.log(`monthly-email ${mon}: ${done.length} done, ${failed.length} failed, ${batch.length - done.length - failed.length} left for later`);
  return { statusCode: 200, body: 'ok' };
};
