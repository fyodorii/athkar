// The sign-in server of «مواقيت»: a Cloudflare Worker that keeps the app signed in to Google for the
// Drive backup. Google's sign-in for browser apps gives a token for an hour only, so the Worker takes the
// sign-in's code, keeps the long-lived «refresh token» Google gives with it, and hands the app a fresh
// hour each time it asks (/google/…). The app keeps only a random key that finds its refresh token here.
//
// It sent the app's reminders too, until they were removed from the app: this folder, the Worker's address
// (mawaqit-reminders) and its database (mawaqit-push) keep their names from then.
//
// Bindings: DB (a D1 database), GOOGLE_CLIENT_ID (text), GOOGLE_CLIENT_SECRET (secret, set by the owner in
// the Cloudflare dashboard). Deployed with push/deploy.mjs.

const ORIGINS = ['https://fyodorii.github.io', 'http://localhost:8765'];
const MAX_BODY = 10000; // characters: far more than a sign-in's code or a key

let ready = false;
async function schema(db) {
  if (ready) return;
  await db.prepare('CREATE TABLE IF NOT EXISTS google (id TEXT PRIMARY KEY, refresh TEXT NOT NULL, updated INTEGER NOT NULL)').run();
  ready = true;
}

const sha256hex = async (text) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');

// ---- HTTP ----

function cors(req) {
  const origin = req.headers.get('Origin') || '';
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}
const reply = (req, status, data) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...cors(req) } });

// The request's JSON, or null when it is not JSON or is too long.
async function read(req) {
  if (Number(req.headers.get('Content-Length') || 0) > MAX_BODY) return null;
  const raw = await req.text();
  if (raw.length > MAX_BODY) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

// ---- Google: the sign-in that lasts ----

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const googleReady = (env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

async function googleToken(env, params) {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: String(env.GOOGLE_CLIENT_ID).trim(), client_secret: String(env.GOOGLE_CLIENT_SECRET).trim(), ...params }), // a pasted secret may carry a space or a line break
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

// The random key a device holds, as googleExchange makes it.
const keyOk = (k) => typeof k === 'string' && /^[0-9a-f]{64}$/.test(k);

// The sign-in's one-time code → an hour's token now, and a key for the hours after.
// It serves the owner's apps on this site: /athkar/ and /hufiz/ (Google itself checks the exact address).
async function googleExchange(req, env) {
  if (!googleReady(env)) return reply(req, 503, { error: 'not set up' });
  const body = await read(req);
  if (typeof body?.code !== 'string' || typeof body.redirect_uri !== 'string' || !body.redirect_uri.startsWith('https://fyodorii.github.io/')) return reply(req, 400, { error: 'code' });
  const { status, data } = await googleToken(env, { grant_type: 'authorization_code', code: body.code, redirect_uri: body.redirect_uri });
  if (status !== 200 || !data.access_token) return reply(req, 400, { error: data.error || 'exchange' });
  let key = null;
  if (data.refresh_token) {
    key = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
    await schema(env.DB);
    await env.DB.prepare('INSERT OR REPLACE INTO google (id, refresh, updated) VALUES (?1, ?2, ?3)').bind(await sha256hex(key), data.refresh_token, Date.now()).run();
    // The sign-ins not used for six months, which Google has ended by then, are dropped (this one stands without it).
    await env.DB.prepare('DELETE FROM google WHERE updated < ?1').bind(Date.now() - 190 * 86400000).run().catch(() => {});
  }
  return reply(req, 200, { access_token: data.access_token, expires_in: data.expires_in || 3600, key });
}

// A fresh hour for a device that holds its key.
async function googleRefresh(req, env) {
  if (!googleReady(env)) return reply(req, 503, { error: 'not set up' });
  const body = await read(req);
  if (!keyOk(body?.key)) return reply(req, 400, { error: 'key' });
  await schema(env.DB);
  const id = await sha256hex(body.key);
  const row = await env.DB.prepare('SELECT refresh FROM google WHERE id = ?1').bind(id).first();
  if (!row) return reply(req, 401, { error: 'unknown' });
  const { status, data } = await googleToken(env, { grant_type: 'refresh_token', refresh_token: row.refresh });
  if (status !== 200 || !data.access_token) {
    if (data.error === 'invalid_grant') await env.DB.prepare('DELETE FROM google WHERE id = ?1').bind(id).run(); // access withdrawn
    return reply(req, 401, { error: data.error || 'refresh' });
  }
  await env.DB.prepare('UPDATE google SET updated = ?2 WHERE id = ?1').bind(id, Date.now()).run();
  return reply(req, 200, { access_token: data.access_token, expires_in: data.expires_in || 3600 });
}

// Signing out: the refresh token is withdrawn at Google and forgotten here.
async function googleForget(req, env) {
  const body = await read(req);
  if (!keyOk(body?.key)) return reply(req, 400, { error: 'key' });
  await schema(env.DB);
  const id = await sha256hex(body.key);
  const row = await env.DB.prepare('SELECT refresh FROM google WHERE id = ?1').bind(id).first();
  if (row) {
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(row.refresh)}`, { method: 'POST' }).catch(() => {});
    await env.DB.prepare('DELETE FROM google WHERE id = ?1').bind(id).run();
  }
  return reply(req, 200, { ok: true });
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
    // Another site's page has no business here (a browser always says which site is asking).
    const origin = req.headers.get('Origin');
    if (origin && !ORIGINS.includes(origin)) return reply(req, 403, { error: 'origin' });
    const path = new URL(req.url).pathname;
    try {
      if (req.method === 'POST' && path === '/google/exchange') return await googleExchange(req, env);
      if (req.method === 'POST' && path === '/google/refresh') return await googleRefresh(req, env);
      if (req.method === 'POST' && path === '/google/forget') return await googleForget(req, env);
      if (req.method === 'GET' && path === '/google/ready') return reply(req, 200, { ready: googleReady(env) });
      if (req.method === 'GET' && path === '/') return reply(req, 200, { ok: true, service: 'mawaqit-reminders' });
    } catch (e) {
      return reply(req, 500, { error: 'server' });
    }
    return reply(req, 404, { error: 'not found' });
  },
};
