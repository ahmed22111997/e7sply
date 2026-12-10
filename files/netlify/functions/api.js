var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// functions/api.mjs
var api_exports = {};
__export(api_exports, {
  handler: () => handler
});
module.exports = __toCommonJS(api_exports);

// functions/auth.mjs
var import_node_crypto = require("node:crypto");
var TOKEN_DAYS = 30;
var secret = () => process.env.TOKEN_SECRET || (0, import_node_crypto.createHash)("sha256").update("spendwise|" + (process.env.APP_PASSWORD || "") + "|" + (process.env.API_KEY || "")).digest("hex");
var b64 = (s) => Buffer.from(s).toString("base64url");
var sign = (p) => (0, import_node_crypto.createHmac)("sha256", secret()).update(p).digest("base64url");
var same = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && (0, import_node_crypto.timingSafeEqual)(x, y);
};
var authOn = () => !!process.env.APP_PASSWORD;
var checkPassword = (pw) => same((0, import_node_crypto.createHash)("sha256").update(String(pw || "")).digest(), (0, import_node_crypto.createHash)("sha256").update(process.env.APP_PASSWORD || "").digest());
var makeToken = () => {
  const exp = Date.now() + TOKEN_DAYS * 864e5;
  const p = b64(JSON.stringify({ exp }));
  return { token: p + "." + sign(p), exp };
};
var checkToken = (t) => {
  if (!authOn()) return true;
  const [p, s] = String(t || "").split(".");
  if (!p || !s || !same(s, sign(p))) return false;
  try {
    return JSON.parse(Buffer.from(p, "base64url").toString()).exp > Date.now();
  } catch {
    return false;
  }
};
var fails = /* @__PURE__ */ new Map();
var LIMIT = 5;
var LOCK_MS = 15 * 6e4;
var clientIp = (ev) => ev.headers["x-nf-client-connection-ip"] || (ev.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
var lockedFor = (ip) => {
  const f = fails.get(ip);
  return f && f.until > Date.now() ? Math.ceil((f.until - Date.now()) / 1e3) : 0;
};
var noteFail = (ip) => {
  const now = Date.now(), f = fails.get(ip) || { n: 0, until: 0, first: now };
  if (now - f.first > LOCK_MS) {
    f.n = 0;
    f.first = now;
  }
  f.n++;
  if (f.n >= LIMIT) {
    f.until = now + LOCK_MS;
    f.n = 0;
    f.first = now;
  }
  fails.set(ip, f);
};
var clearFails = (ip) => fails.delete(ip);
var wait = (ms) => new Promise((r) => setTimeout(r, ms));
var json = (body, statusCode = 200) => ({ statusCode, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(body) });

// functions/api.mjs
var FNS = ["sync", "setAutoReport", "setWeeklyEmail", "sendWeeklyReport", "saveReceipt", "getReceipt"];
var handler = async (event) => {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "Method not allowed" };
  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    return json({ error: "bad json" }, 400);
  }
  if (body.fn === "login") {
    if (!authOn()) return json({ ok: makeToken() });
    const ip = clientIp(event), lock = lockedFor(ip);
    if (lock) return json({ error: "locked", retryIn: lock });
    if (!checkPassword(body.pw)) {
      noteFail(ip);
      await wait(1e3);
      return json({ error: "unauthorized" });
    }
    clearFails(ip);
    return json({ ok: makeToken() });
  }
  if (!FNS.includes(body.fn)) return json({ error: "bad function" }, 400);
  if (!checkToken(body.token)) return json({ error: "unauthorized" });
  if (!process.env.APPS_SCRIPT_URL || !process.env.API_KEY) return json({ error: "Netlify env vars APPS_SCRIPT_URL / API_KEY missing" });
  try {
    const r = await fetch(process.env.APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ fn: body.fn, args: body.args, key: process.env.API_KEY }),
      redirect: "follow"
    });
    const text = await r.text();
    let out = text;
    try {
      JSON.parse(text);
    } catch {
      out = JSON.stringify({ error: "Apps Script returned non-JSON (HTTP " + r.status + "): " + (text.slice(0, 150) || "empty") });
    }
    return { statusCode: 200, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: out };
  } catch (e) {
    return json({ error: String(e) }, 502);
  }
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  handler
});
