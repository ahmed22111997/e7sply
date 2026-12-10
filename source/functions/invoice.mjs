// Reads a receipt / invoice (photo or PDF) with Claude and returns the fields the app needs.
// Needs ANTHROPIC_API_KEY in Netlify's environment variables. Without it the app falls back to
// reading the invoice on the phone (pdf.js + Tesseract), as before.
import Anthropic from '@anthropic-ai/sdk';
import { checkToken, clientIp, wait, json } from './auth.mjs';

const PAY = ['Cash', 'Card', 'Tabby', 'Bank transfer', 'Other'];
const IMG = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_B64 = 5_500_000; // Netlify caps a request body at ~6 MB

// At most 40 invoices an hour per address, so a leaked token can't run up the API bill.
const uses = new Map();
const overLimit = ip => {
  const now = Date.now(), u = (uses.get(ip) || []).filter(t => now - t < 3600e3);
  u.push(now); uses.set(ip, u); return u.length > 40;
};

const SYSTEM = `You read shop receipts and invoices for a personal expense tracker in the UAE.
Receipts may be in Arabic, English or both. Return only what the document shows:
- store: the shop or company name as printed (keep the original language).
- items: a short summary of what was bought, under 60 characters ("Rice, eggs, fish" or "3 items"); empty if unreadable.
- amount: the final total actually paid, including VAT and after discounts, as a number. 0 if you can't find it.
- currency: the 3-letter code (AED unless another currency is printed).
- date: the purchase date as YYYY-MM-DD, or "" if none is printed. Read day/month order the way UAE receipts print it (DD/MM/YYYY).
- category: the closest category from the allowed list.
- payment: Card if a card, Apple Pay or terminal slip is shown; Tabby if Tabby is mentioned; Cash if cash/change is shown; otherwise Other.
- invoice_no: the invoice or receipt number, or "".`;

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: 'Method not allowed' };
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: 'ai_off' });
  let body; try { body = JSON.parse(event.body || '{}'); } catch { return json({ error: 'bad json' }, 400); }
  if (!checkToken(body.token)) return json({ error: 'unauthorized' });
  if (overLimit(clientIp(event))) { await wait(500); return json({ error: 'too_many' }); }

  const { mediaType, data } = body;
  const isPdf = mediaType === 'application/pdf';
  if (!data || typeof data !== 'string' || data.length > MAX_B64 || !(isPdf || IMG.includes(mediaType))) return json({ error: 'bad_file' });
  const cats = Array.isArray(body.cats) ? [...new Set(body.cats.filter(c => typeof c === 'string' && c.length < 60))].slice(0, 60) : [];
  if (!cats.includes('Other')) cats.push('Other');

  const file = isPdf
    ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data } }
    : { type: 'image', source: { type: 'base64', media_type: mediaType, data } };

  const client = new Anthropic({ timeout: 25_000, maxRetries: 1 });
  try {
    const res = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: {
        effort: 'low',
        format: {
          type: 'json_schema',
          schema: {
            type: 'object',
            properties: {
              store: { type: 'string' },
              items: { type: 'string' },
              amount: { type: 'number' },
              currency: { type: 'string' },
              date: { type: 'string' },
              category: { type: 'string', enum: cats },
              payment: { type: 'string', enum: PAY },
              invoice_no: { type: 'string' },
            },
            required: ['store', 'items', 'amount', 'currency', 'date', 'category', 'payment', 'invoice_no'],
            additionalProperties: false,
          },
        },
      },
      system: SYSTEM,
      messages: [{ role: 'user', content: [file, { type: 'text', text: 'Read this receipt.' }] }],
    });
    if (res.stop_reason === 'refusal') return json({ error: 'refused' });
    if (res.stop_reason === 'max_tokens') return json({ error: 'incomplete' });
    const text = res.content.filter(b => b.type === 'text').map(b => b.text).join('');
    const out = JSON.parse(text);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(out.date)) out.date = '';
    return json({ ok: out });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return json({ error: 'ai_key' });
    if (e instanceof Anthropic.RateLimitError) return json({ error: 'too_many' });
    if (e instanceof Anthropic.APIError) return json({ error: 'ai_error ' + (e.status || '') });
    if (e instanceof SyntaxError) return json({ error: 'incomplete' });
    return json({ error: 'ai_error' }, 502);
  }
};
