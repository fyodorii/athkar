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
import { PICTURE_KEY } from './clean.js';
import { bytesOf, fileKeys, isPicture, isWhole, pictureText, putPictures, textOf } from './files.js';
import { copyWith, importData, onChange, readPicture, state } from './store.js';

const KEY = 'adhkar-app:google'; // kept apart from the app's data, so never in a backup
const FORGET = `${KEY}:forget`; // the key of a sign-in that the server has not been told to forget yet
const FILE = 'mogait-backup.json';
const SCOPE = 'openid email profile https://www.googleapis.com/auth/drive.appdata';
const API = 'https://www.googleapis.com';

export const googleReady = () => !!GOOGLE_CLIENT_ID;

// { email, name, picture, token, expires, auto, savedAt, fileId, remoteTime, tried, hold, dirty, interactive, pics, left } or {}.
// remoteTime: the copy's date in Drive as this device last saved or restored it; tried: when it sent one whose
// answer has not come (it may have been saved all the same). hold: there is a copy this device has not seen, so nothing is saved
// over it until the user chooses. dirty: something changed after the last save. pics: there may be pictures in Drive;
// left: those of them that no note has, each by its id with the time that was first seen (tidy).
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
  if (account.email && me.email !== account.email) keep({ fileId: '', savedAt: 0, remoteTime: '', tried: 0, pics: false, left: {} });
  keep({ fresh: false, email: me.email || '', name: me.name || '', picture: me.picture || '', auto: account.auto ?? true, hold: true });
  const file = await remoteFile();
  const unseen = !!file && !seen(file);
  keep(unseen ? { hold: true, left: {} } : { hold: false });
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

// One save or restore at a time: a save must not change what a restore is still reading. Signing out, or in with another
// account, stops it.
let turn = Promise.resolve();
const inTurn = (fn) =>
  (turn = turn.catch(() => {}).then(async () => {
    const who = account.email;
    const check = () => {
      if (account.email !== who) throw new Error('تغيّر تسجيل الدخول قبل أن يتم ذلك');
    };
    try {
      return await fn(check);
    } catch (e) {
      check();
      throw e;
    }
  }));

// Saves the app's data to Drive (replacing the copy there). `alone`: not asked for by the user, so a copy another
// device has saved since is left, and the user is told (js/app.js) and chooses (js/views/account.js).
export const saveToDrive = (alone = false) => inTurn((check) => saveNow(check, alone === true));

// The pictures go first, and the copy that names them last: whenever this stops, the copy in Drive has all of its own.
async function saveNow(check, alone, again) {
  if (!(await ensureToken())) throw Object.assign(new Error('سجّل الدخول بحساب Google أولاً'), { expired: true });
  if (alone && (await heldBack())) return;
  const sent = { check, files: null, there: new Set(), inside: new Map(), at: Date.now(), new: false };
  try {
    // Over a copy of another device, which may name what this one has seen left (tidy): seen so anew.
    if (!alone && Object.keys(account.left || {}).length && !seen((await remoteFile()) || {})) keep({ left: {} });
    do {
      sent.new = false;
      await sendPictures(sent);
      // Sending them can take minutes, and another device may have saved in the meantime.
      if (alone && sent.new && (await heldBack())) return;
    } while (notNamed(sent) || Date.now() - sent.at > 600000); // one more was added; or the phone slept, and the list is an old one
    check();
    const named = new Set(keys());
    const body = copyWith(sent.inside);
    keep({ dirty: false, tried: Date.now() }); // a change from here on is for the next save
    if (!(await sendToDrive(body))) {
      if (again) throw new Error('تعذّر الاتصال بـ Google Drive');
      return await saveNow(check, alone, true); // from the start: the pictures may be gone from Drive too
    }
    if (sent.files) await tidy(sent.files, named).catch(() => {}); // the copy is saved, whatever becomes of this
  } catch (e) {
    if (account.email) keep({ dirty: true });
    throw e;
  }
}

// Whether there is a copy this device has not seen: then nothing is saved on its own until the user chooses.
async function heldBack() {
  const file = await remoteFile();
  if (!file || seen(file)) return false;
  keep({ hold: true, left: {} });
  window.dispatchEvent(new Event('app:hold'));
  return true;
}

// False when the copy it was to replace is no longer in Drive.
async function sendToDrive(body) {
  const file = account.fileId ? { id: account.fileId } : await remoteFile();
  let made;
  if (file) {
    try {
      made = await (await call(`/upload/drive/v3/files/${file.id}?uploadType=media&fields=id,modifiedTime`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body })).json();
    } catch (e) {
      if (e.status !== 404 || !account.fileId) throw e;
      keep({ fileId: '', tried: 0 }); // deleted from Drive: look again, or make a new one
      return false;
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
  return true;
}

// ---- The pictures of «أدعيتي» in Drive ----

// Each is a file of its own beside the copy, sent once, with its key for a name (js/files.js); the copy has the keys alone.
// A key is made of the picture itself, so a file is never written over: another picture is another file. What Drive has is
// asked of Drive at each save, never remembered: a file may be deleted there, or sent by another device.

const keys = () => state.notebook.filter((n) => n.pic && !n.image).map((n) => n.pic);
const notNamed = ({ there, inside }) => keys().find((key) => !there.has(key) && !inside.has(key));

async function picturesThere() {
  const files = [];
  for (let next = ''; next !== undefined; ) {
    const q = encodeURIComponent(`name!='${FILE}'`);
    const page = await (await call(`/drive/v3/files?spaces=appDataFolder&q=${q}&pageSize=1000&fields=nextPageToken,files(id,name,size)${next && `&pageToken=${encodeURIComponent(next)}`}`)).json();
    files.push(...(page.files || []).filter((f) => PICTURE_KEY.test(f.name)));
    next = page.nextPageToken;
  }
  return files;
}
const whole = (f) => f.size === undefined || isWhole(f.name, Number(f.size));

const lost = new Set(); // pictures that are neither on the device nor in Drive, looked for since the app opened

// Sends the pictures that Drive does not have. After it each is in `there` (in Drive), or in `inside`, to go in the copy
// itself: one that is not the picture its key says, or that Drive has no room for beside the old copy; an empty one is lost.
async function sendPictures(sent) {
  const { inside } = sent;
  sent.at = Date.now();
  if (!keys().length && !account.pics) return;
  keep({ pics: true });
  sent.files = await picturesThere();
  sent.there = new Set(sent.files.filter(whole).map((f) => f.name));
  for (let key; (key = notNamed(sent)); ) {
    let image = await readPicture(key);
    if (!image && !keys().includes(key)) continue; // its note was deleted, or given another, meanwhile
    if (!image && !lost.has(key)) {
      image = await inCopy(key);
      if (image) await putPictures([{ id: key.split(':')[1], image }]);
      else lost.add(key);
    }
    if (sent.full || !isPicture(key, image)) {
      inside.set(key, image);
      continue;
    }
    if (!(await ensureToken())) throw Object.assign(new Error('سجّل الدخول بحساب Google أولاً'), { expired: true });
    sent.check();
    const type = image.slice(5, image.indexOf(';'));
    const b = `mogait${Date.now().toString(36)}`;
    const meta = JSON.stringify({ name: key, parents: ['appDataFolder'], mimeType: type });
    const parts = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n`, bytesOf(image), `\r\n--${b}--`]);
    try {
      const made = await (await call('/upload/drive/v3/files?uploadType=multipart&fields=id,name,size', { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body: parts })).json();
      if (!made.id || !whole({ name: key, size: made.size })) throw new Error('تعذّر حفظ الصورة في Google Drive');
      sent.there.add(key);
      sent.new = true;
    } catch (e) {
      if (e.status !== 403) throw e;
      sent.full = true;
      inside.set(key, image);
    }
  }
}

// A picture that is not on the device, from the copy in Drive: one of an earlier release has them in the notes.
async function inCopy(key) {
  const file = await remoteFile();
  if (!file) return '';
  const text = await (await call(`/drive/v3/files/${file.id}?alt=media`)).text();
  try {
    return JSON.parse(text).notebook.find((n) => n.image && isPicture(key, n.image)).image;
  } catch (e) {
    return ''; // not there
  }
}

// After a save, deletes from Drive the pictures no note has: those that this device has seen so for a week, by Drive's
// clock, with no copy of another device in between. Until then a device that still has the note finds its picture there.
const WEEK = 7 * 86400000;
async function tidy(files, named) {
  if (!account.email) return;
  const now = Date.parse(account.remoteTime);
  const extra = files.filter((f) => !named.has(f.name) || !whole(f));
  const left = Object.fromEntries(extra.map((f) => [f.id, account.left?.[f.id] || now]));
  keep({ left, pics: named.size > 0 || extra.length > 0 });
  const old = extra.filter((f) => now - left[f.id] > WEEK);
  if (!old.length || (await remoteFile())?.modifiedTime !== account.remoteTime) return;
  for (const f of old) if (!whole(f) || !keys().includes(f.name)) await call(`/drive/v3/files/${f.id}`, { method: 'DELETE' }).catch(() => {});
}

// A picture from Drive, as a data: address; empty when it is not there, or not the one its key says. Without a connection
// it is an error.
async function fetchPicture(key, files) {
  for (const f of files.filter((x) => x.name === key)) {
    let data;
    try {
      data = await (await call(`/drive/v3/files/${f.id}?alt=media`)).arrayBuffer();
    } catch (e) {
      if (!e.status) throw e;
      continue;
    }
    for (const type of ['image/jpeg', 'image/png', 'image/webp', 'image/gif']) {
      const image = await textOf(new Blob([data], { type }));
      if (isPicture(key, image)) return image;
    }
  }
  return '';
}

// Replaces the app's data with the copy in Drive. Its pictures are all fetched before anything is replaced; those that
// could not be had do not stop it. Returns how many they are.
export const restoreFromDrive = () => inTurn(restoreNow);
async function restoreNow(check) {
  if (!(await ensureToken())) throw Object.assign(new Error('سجّل الدخول بحساب Google أولاً'), { expired: true });
  const file = await remoteFile();
  if (!file) throw new Error('لا توجد نسخة محفوظة في حسابك بعد');
  const data = JSON.parse(await (await call(`/drive/v3/files/${file.id}?alt=media`)).text());
  let files;
  let missing = 0;
  for (const n of Array.isArray(data?.notebook) ? data.notebook : []) {
    if (!n || n.image || !PICTURE_KEY.test(n.pic)) continue;
    const own = await pictureText(n.pic).catch(() => '');
    if (isPicture(n.pic, own)) continue;
    files ||= await picturesThere();
    const image = await fetchPicture(n.pic, files);
    if (image) n.image = image;
    else if (!own) missing++; // the note keeps its key: the picture may still come (fetchMissing)
  }
  check();
  await importData(data);
  keep({ remoteTime: file.modifiedTime, savedAt: Date.now(), hold: false, dirty: false });
  return missing;
}

// Notes whose picture is not on this device: a copy restored by an earlier release, which did not look for them in Drive,
// or by this one when some could not be had. Looked for once, a little after the app opens.
async function fetchMissing() {
  if (!account.email || !keys().length) return;
  const here = new Set(await fileKeys());
  const missing = keys().filter((key) => !here.has(key));
  if (!missing.length || !(await ensureToken())) return;
  const files = await picturesThere();
  for (const key of missing) {
    const image = await fetchPicture(key, files);
    if (image && keys().includes(key) && (await putPictures([{ id: key.split(':')[1], image }]))) window.dispatchEvent(new Event('app:picture')); // shown (js/views/notebook.js)
  }
}
setTimeout(() => inTurn(fetchMissing).catch(() => {}), 4000);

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
