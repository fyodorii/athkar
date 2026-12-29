// Sign in with Google, and the user's data kept in their own Google Drive (the app's hidden
// folder, which only this app can see), so it can be restored on another device.
//
// The app has no server, so it uses Google's OAuth for browser apps: the page goes to Google's
// sign-in and comes back with an access token in the address (#access_token=…), which works in
// a home-screen app on the iPhone where pop-up windows do not. The token lasts about an hour;
// after that the next save asks Google again (without a prompt once the user has agreed).
// It needs an OAuth client ID (GOOGLE_CLIENT_ID in js/config.js) whose authorised JavaScript
// origins and redirect URIs include the app's address; without one the feature says so.
//
// So that the backup keeps going on its own, the app's server (push/worker.js, at PUSH_URL) can
// keep the sign-in: when it is set up (it holds the client's secret), the sign-in asks Google for
// a code instead, the server turns it into a lasting sign-in, and the app asks it for a fresh hour
// whenever the last one has run out. The app keeps only a random key for that (`gkey`).

import { GOOGLE_CLIENT_ID, PUSH_URL } from './config.js';
import { exportData, importData, onChange } from './store.js';

const KEY = 'adhkar-app:google'; // kept apart from the app's data, so never in a backup
const FORGET = `${KEY}:forget`; // the key of a sign-in that the server has not been told to forget yet
const FILE = 'mogait-backup.json';
const SCOPE = 'openid email profile https://www.googleapis.com/auth/drive.appdata';
const API = 'https://www.googleapis.com';

export const googleReady = () => !!GOOGLE_CLIENT_ID;

// { email, name, picture, token, expires, auto, savedAt, fileId, remoteTime, tried, hold, dirty, interactive } or {}.
// remoteTime: the copy's date in Drive as this device last saved or restored it; tried: when it sent one whose
// answer has not come (it may have been saved all the same). hold: there is a copy this device has not seen, so nothing is saved
// over it until the user chooses. dirty: something changed after the last save.
function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  } catch (e) {
    return {};
  }
}
let account = load();
function keep(patch) {
  account = { ...account, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(account));
  } catch (e) {
    /* private mode: kept in memory */
  }
}
export const googleAccount = () => account;
// Signed in or out, or saved, in another window of the app: this one follows.
window.addEventListener('storage', (e) => {
  if (e.key === KEY || e.key === null) account = load();
});
const hasToken = () => account.token && account.expires > Date.now() + 60000;

// Gives up on a request that gets no answer (a connection that hangs).
const within = (ms) => (AbortSignal.timeout ? { signal: AbortSignal.timeout(ms) } : {});

const redirectUri = () => location.origin + location.pathname;

// Whether the server keeps sign-ins (it has the client's secret); asked once per launch.
let serverReady = null;
export async function lastingReady() {
  if (serverReady !== null) return serverReady;
  try {
    serverReady = !!(PUSH_URL && (await (await fetch(`${PUSH_URL}/google/ready`, within(8000))).json()).ready);
  } catch (e) {
    return false; // no answer now: asked again the next time
  }
  return serverReady;
}
const server = async (path, body) => {
  const res = await fetch(`${PUSH_URL}/google/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), ...within(20000) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'server'), { status: res.status });
  return data;
};

// A valid token: the one held, or a fresh one from the server. False when signing in again is needed.
export async function ensureToken() {
  if (hasToken()) return true;
  if (!account.gkey) return false;
  try {
    const t = await server('refresh', { key: account.gkey });
    keep({ token: t.access_token, expires: Date.now() + t.expires_in * 1000 });
    return true;
  } catch (e) {
    if (e.status === 401) keep({ gkey: '' }); // the lasting sign-in was withdrawn
    return false;
  }
}

// Goes to Google's sign-in; the app opens again at `back` when it returns.
export async function signIn(back = location.hash || '#/home', silent = false) {
  // An earlier sign-out that the server has not heard of goes first, or not at all: later it would end the new sign-in too.
  const [ready] = await Promise.all([!silent && lastingReady(), forget()]);
  const lasting = !silent && ready;
  try {
    localStorage.removeItem(FORGET);
  } catch (e) {
    /* nothing kept */
  }
  // A sign-in without a prompt that Google refused is asked for with one the next time.
  const quiet = silent && !account.interactive;
  const nonce = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  try {
    localStorage.setItem(`${KEY}:state`, JSON.stringify({ nonce, back, quiet }));
  } catch (e) {
    /* the check on return then fails safely */
  }
  const q = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri(),
    response_type: lasting ? 'code' : 'token',
    scope: SCOPE,
    include_granted_scopes: 'true',
    state: nonce,
    // A lasting sign-in: Google gives its refresh token only with «offline» and the consent shown.
    ...(lasting ? { access_type: 'offline', prompt: 'consent select_account' } : { prompt: quiet ? 'none' : 'select_account' }),
    ...(account.email ? { login_hint: account.email } : {}),
  });
  location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${q}`);
}

// On start: takes the token Google put in the address, before the app reads it as a route.
// Returns the route to open, or null when the address is not Google's answer.
export function takeRedirect() {
  // A lasting sign-in comes back with ?code=… (in the query); the hour's token with #access_token=….
  const query = new URLSearchParams(location.search);
  const coded = query.has('code') || (query.has('error') && query.has('state'));
  const h = location.hash.slice(1);
  if (!coded && !/(^|&)(access_token|error)=/.test(h)) return null;
  const p = coded ? query : new URLSearchParams(h);
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(`${KEY}:state`) || '{}');
    localStorage.removeItem(`${KEY}:state`);
  } catch (e) {
    /* nothing saved */
  }
  const back = /^#\/[\w/-]*$/.test(saved?.back || '') ? saved.back : '#/settings/account';
  if (!saved?.nonce || p.get('state') !== saved.nonce) return { back, error: 'تعذّر التحقق من الدخول، حاول مرة أخرى' };
  if (p.get('error') && saved.quiet) {
    keep({ interactive: true });
    return { back, error: 'انتهت جلسة Google؛ اضغط الزر مرة أخرى لتسجيل الدخول' };
  }
  if (p.get('error')) return { back, error: p.get('error') === 'access_denied' ? 'لم يُسمح بالدخول' : 'تعذّر الدخول بحساب Google' };
  if (coded) keep({ code: p.get('code'), fresh: true, interactive: false });
  else keep({ token: p.get('access_token'), expires: Date.now() + Number(p.get('expires_in') || 3600) * 1000, fresh: true, interactive: false });
  return { back };
}

async function call(path, opts = {}) {
  const res = await fetch(API + path, { ...within(60000), ...opts, headers: { Authorization: `Bearer ${account.token}`, ...(opts.headers || {}) } });
  if (res.status === 401) {
    keep({ token: '', expires: 0 });
    throw Object.assign(new Error('انتهت جلسة Google، سجّل الدخول مرة أخرى'), { expired: true });
  }
  if (!res.ok) throw Object.assign(new Error('تعذّر الاتصال بـ Google Drive'), { status: res.status });
  return res;
}

// After returning from Google: who signed in, and the copy Drive holds, if any:
// { file, unseen }, where unseen means this device has not saved or restored that copy.
export async function finishSignIn() {
  if (account.fresh && account.code) {
    // The server turns the code into the hour's token and the key for the hours after.
    const code = account.code;
    keep({ code: '' });
    const t = await server('exchange', { code, redirect_uri: redirectUri() });
    keep({ token: t.access_token, expires: Date.now() + t.expires_in * 1000, gkey: t.key || account.gkey || '' });
  }
  if (!account.fresh || !hasToken()) return null;
  const me = await (await call('/oauth2/v3/userinfo')).json();
  // Another account has a copy of its own, and nothing of it was saved from here.
  if (account.email && me.email !== account.email) keep({ fileId: '', savedAt: 0, remoteTime: '', tried: 0 });
  keep({ fresh: false, email: me.email || '', name: me.name || '', picture: me.picture || '', auto: account.auto ?? true, hold: true });
  const file = await remoteFile();
  const unseen = !!file && !seen(file);
  keep({ hold: unseen });
  return { file, unseen };
}

// Whether a copy is the one this device saved or restored last.
function seen({ modifiedTime }) {
  const at = Date.parse(modifiedTime);
  if (account.tried && Math.abs(at - account.tried) < 120000) return true;
  return account.remoteTime ? modifiedTime === account.remoteTime : at <= (account.savedAt || 0) + 300000;
}

// The copy in Drive: { id, modifiedTime } or null.
export async function remoteFile() {
  const q = encodeURIComponent(`name='${FILE}'`);
  const { files = [] } = await (await call(`/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)&orderBy=modifiedTime desc`)).json();
  if (files[0]) keep({ fileId: files[0].id });
  return files[0] || null;
}

// Saves the app's data to Drive (replacing the copy there). `alone`: not asked for by the user, so a copy another
// device has saved since is left, and the user is told (js/app.js) and chooses (js/views/account.js).
export async function saveToDrive(alone = false) {
  if (!(await ensureToken())) throw Object.assign(new Error('سجّل الدخول بحساب Google أولاً'), { expired: true });
  if (alone) {
    const file = await remoteFile();
    if (file && !seen(file)) {
      keep({ hold: true });
      window.dispatchEvent(new Event('app:hold'));
      return;
    }
  }
  const body = await exportData();
  keep({ dirty: false, tried: Date.now() }); // a change from here on is for the next save
  try {
    await sendToDrive(body);
  } catch (e) {
    if (account.email) keep({ dirty: true });
    throw e;
  }
}
async function sendToDrive(body) {
  const file = account.fileId ? { id: account.fileId } : await remoteFile();
  let made;
  if (file) {
    try {
      made = await (await call(`/upload/drive/v3/files/${file.id}?uploadType=media&fields=id,modifiedTime`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body })).json();
    } catch (e) {
      if (e.status !== 404 || !account.fileId) throw e;
      keep({ fileId: '' }); // the copy was deleted from Drive: look again, or make a new one
      return sendToDrive(body);
    }
  } else {
    // Drive's multipart upload: the file's details, then its content, as multipart/related.
    const b = `mogait${Date.now().toString(36)}`;
    const meta = JSON.stringify({ name: FILE, parents: ['appDataFolder'] });
    const parts = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${body}\r\n--${b}--`;
    made = await (
      await call('/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime', { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body: parts })
    ).json();
  }
  if (account.email) keep({ fileId: made.id, remoteTime: made.modifiedTime || '', savedAt: Date.now(), tried: 0, hold: false }); // not signed out meanwhile
}

// Replaces the app's data with the copy in Drive.
export async function restoreFromDrive() {
  if (!(await ensureToken())) throw Object.assign(new Error('سجّل الدخول بحساب Google أولاً'), { expired: true });
  const file = await remoteFile();
  if (!file) throw new Error('لا توجد نسخة محفوظة في حسابك بعد');
  await importData(await (await call(`/drive/v3/files/${file.id}?alt=media`)).text());
  keep({ remoteTime: file.modifiedTime, savedAt: Date.now(), hold: false, dirty: false });
}

// The server forgets the lasting sign-in, and withdraws it at Google. Its key is kept until the server has answered:
// without a connection it is told as soon as there is one.
async function forget() {
  let key = '';
  try {
    key = localStorage.getItem(FORGET);
    if (key) await server('forget', { key });
  } catch (e) {
    if (e.status !== 400 && e.status !== 404) return; // not heard this time (those two: there is nothing to forget)
  }
  try {
    if (key && localStorage.getItem(FORGET) === key) localStorage.removeItem(FORGET);
  } catch (e) {
    /* nothing kept */
  }
}
window.addEventListener('online', forget);
forget();

export async function signOut() {
  const { token, gkey } = account;
  if (gkey) {
    try {
      localStorage.setItem(FORGET, gkey);
      forget();
    } catch (e) {
      server('forget', { key: gkey }).catch(() => {});
    }
  }
  account = {};
  try {
    localStorage.removeItem(KEY);
  } catch (e) {
    /* nothing kept */
  }
  if (token) fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: 'POST' }).catch(() => {});
}

export function setAuto(on) {
  keep({ auto: on });
}

// Saves on its own a few seconds after each change: with a lasting sign-in always, otherwise while
// the hour's sign-in is valid (then the account page offers to sign in again). A change the app was
// closed on before it was saved is saved the next time it opens.
let timer;
let saving = false;
let again = false; // a change while saving: save once more after it
function autoSave() {
  if (!account.auto || !account.email) return;
  if (!account.dirty) keep({ dirty: true });
  if (account.hold || !(hasToken() || account.gkey)) return;
  if (saving) return void (again = true);
  clearTimeout(timer);
  timer = setTimeout(async () => {
    if (account.hold) return;
    saving = true;
    try {
      await saveToDrive(true);
    } catch (e) {
      /* tried again on the next change */
    }
    saving = false;
    if (again) {
      again = false;
      autoSave();
    }
  }, 8000);
}
onChange(autoSave);
if (account.dirty) autoSave();
