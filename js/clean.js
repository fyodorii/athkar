// Makes data that came from outside (a backup file, the copy in Google Drive, an old save) safe to
// use: every value has the type and the shape the app writes. The screens put ids, colours and dates
// straight into their HTML, so a doctored backup must not carry markup in them; and one damaged
// value must not stop every screen from opening.

const isMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const UNSAFE = new Set(['__proto__', 'constructor', 'prototype']);

// `value` over the defaults `base`: what is missing, or of another type, keeps its default.
export function merge(base, value) {
  if (value === undefined || value === null) return base;
  if (Array.isArray(base)) return Array.isArray(value) ? value : base;
  if (isMap(base)) {
    const out = { ...base };
    if (isMap(value)) for (const k of Object.keys(value)) if (!UNSAFE.has(k)) out[k] = k in base ? merge(base[k], value[k]) : value[k];
    return out;
  }
  if (typeof base === 'number') return num(value, base);
  if (typeof base === 'boolean') return typeof value === 'boolean' ? value : typeof value === 'number' ? !!value : base;
  if (typeof base === 'string') return typeof value === 'string' ? value : typeof value === 'number' ? String(value) : base;
  return value;
}

// ---- The kinds of values ----

function num(v, or = 0) {
  if (typeof v === 'string' && v.trim() !== '') v = Number(v);
  return typeof v === 'number' && Number.isFinite(v) ? v : or;
}
const str = (v) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const flag = (v) => !!v;
const count = (v) => Math.max(0, num(v)); // never below zero
const whole = (v) => Math.max(1, Math.round(num(v, 1))); // one or more
const like = (re, or = '') => (v) => (typeof v === 'string' && re.test(v) ? v : or);
const oneOf = (list) => (v) => (list.includes(v) ? v : list[0]);
const date = (v) => {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(typeof v === 'string' ? v : '');
  return m && m[2] >= 1 && m[2] <= 12 && m[3] >= 1 && m[3] <= 31 ? v : '';
};
const time = like(/^\d{1,2}:\d\d$/);
const color = like(/^#[0-9a-f]{3,8}$/i);
const picture = (v) => (typeof v === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,/.test(v) && !/[^A-Za-z0-9+/=]/.test(v.slice(v.indexOf(',') + 1)) ? v : '');
export const PICTURE_KEY = /^note:[\w-]{1,60}:[0-9a-z]{1,8}-[0-9a-z]{1,8}-\d{1,5}x\d{1,5}$/; // js/files.js: keyOf
const pictureKey = like(PICTURE_KEY);
const word = like(/^[\w-]{1,40}$/);
const listOf = (kind) => (v) => (Array.isArray(v) ? v.map(kind) : []);
// A map of plain values (counts, ticks): anything deeper is dropped.
const flat = (v) => Object.fromEntries(Object.entries(isMap(v) ? v : {}).filter(([k, x]) => !UNSAFE.has(k) && (typeof x === 'number' || typeof x === 'boolean')));

let made = 0;
const id = (v) => str(v).replace(/[^\w-]/g, '').slice(0, 60) || `x${Date.now().toString(36)}${(made++).toString(36)}`;

// ---- The lists: the fields of an entry and their kinds; `must` are the ones it cannot do without ----

const text = { must: ['id', 'text'], id, text: str };
const LISTS = {
  custom: { ...text, target: count, today: count, total: count, created: count, ref: str, quran: flag },
  notebook: { ...text, title: str, image: picture, pic: pictureKey, pinned: flag, created: count, updated: count },
  worshipCustom: { must: ['id', 'name'], id, name: str },
  reminders: { ...text, time, on: flag },
  debts: { must: ['id', 'dir', 'person', 'amount', 'date', 'due'], id, dir: oneOf(['owe', 'lent']), person: str, amount: count, date, due: date, remind: flag, note: str, paid: flag, paidAt: count },
  subs: { must: ['id', 'name', 'amount', 'cur', 'every', 'unit', 'start'], id, name: str, amount: count, cur: like(/^[A-Z]{3}$/, 'SAR'), color, img: picture, every: (v) => Math.min(999, whole(v)), unit: oneOf(['month', 'day', 'week', 'year']), start: date, trial: flag, trialEnd: date, ends: flag, end: date, method: str, note: str, invoice: flag, cancelled: flag, cancelledAt: count },
  khatmas: { must: ['id', 'name'], id, name: str, color: word, from: count, to: count, pos: count, read: count, span: whole, week: (v) => listOf(num)(v).filter((d) => d >= 0 && d <= 6), remind: time, startedAt: count, createdAt: count },
  khatmaLog: { must: ['name'], name: str, start: count, end: count, pages: count, done: flag },
  groups: { must: ['id', 'name', 'items'], id, name: str, i: count, count, items: (v) => entries(v, { must: ['text', 'target'], text: str, target: whole }) },
};
const SURAH_REM = { must: ['id', 'surah', 'time'], id, surah: whole, time };
const LOG = { must: ['title', 'sub', 'out'], title: str, sub: str, out: str, at: count };

function entries(list, kinds) {
  if (!Array.isArray(list)) return [];
  return list.filter(isMap).map((x) => {
    // A field this table does not know is kept only as a plain value; no screen shows it.
    const out = Object.fromEntries(Object.entries(x).filter(([k, v]) => !UNSAFE.has(k) && !(k in kinds) && k !== 'must' && (v === null || typeof v !== 'object')));
    for (const k of Object.keys(kinds)) if (k !== 'must' && (x[k] !== undefined || kinds.must.includes(k))) out[k] = kinds[k](x[k]);
    return out;
  });
}

const zoneOk = (tz) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return typeof tz === 'string';
  } catch (e) {
    return false;
  }
};

// The whole of the app's data, already merged over the defaults (`base`).
export function clean(data, base) {
  for (const k of Object.keys(LISTS)) data[k] = entries(data[k], LISTS[k]);
  // A debt and a subscription are placed by their dates.
  const now = new Date();
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  for (const d of data.debts) d.date ||= day;
  for (const s of data.subs) s.start ||= day;

  const s = data.settings;
  const place = s.location;
  if (!zoneOk(place.tz) || Math.abs(place.lat) > 90 || Math.abs(place.lng) > 180) s.location = base.settings.location;
  s.hijriAdjust = Math.max(-5, Math.min(5, Math.round(s.hijriAdjust)));
  s.digits = oneOf(['arab', 'latn'])(s.digits);
  if (s.order !== undefined) {
    const lists = (o) => ({ list: listOf(str)(o.list), hidden: listOf(str)(o.hidden) });
    s.order = Object.fromEntries(Object.entries(isMap(s.order) ? s.order : {}).filter(([k, o]) => !UNSAFE.has(k) && isMap(o)).map(([k, o]) => [k, lists(o)]));
  }

  data.progress.counts = flat(data.progress.counts);
  data.pager.at = flat(data.pager.at);
  data.counter.counts = flat(data.counter.counts);
  data.notifyLog = flat(data.notifyLog);
  data.migrated = flat(data.migrated);
  data.worship = Object.fromEntries(Object.entries(data.worship).filter(([k, v]) => date(k) && isMap(v)).map(([k, v]) => [k, flat(v)]));
  data.favs = data.favs.filter((x) => typeof x === 'string');
  data.subsCur = like(/^[A-Z]{3}$/, 'SAR')(data.subsCur);
  data.surahRem.list = entries(data.surahRem.list, SURAH_REM);
  data.khuff.from = Math.min(count(data.khuff.from), Date.now()); // not a wipe yet to come

  const t = data.tasbeeh;
  t.ink = color(t.ink);
  t.list = Array.isArray(t.list) ? t.list.filter((x) => typeof x === 'string') : null;
  t.alerts = t.alerts.map((n) => num(n)).filter((n) => n > 0);
  if (t.bgs !== undefined) t.bgs = Object.fromEntries(Object.entries(isMap(t.bgs) ? t.bgs : {}).filter(([k, v]) => !UNSAFE.has(k) && word(v)));

  const o = data.tools;
  o.clock.style = oneOf(['plain', 'digital', 'flip'])(o.clock.style);
  for (const k of ['bg', 'ink']) o.clock[k] = color(o.clock[k]);
  o.pomo.mode = oneOf(['focus', 'short', 'long'])(o.pomo.mode);
  o.timecalc.log = entries(o.timecalc.log, LOG);
  o.watch.laps = listOf(count)(o.watch.laps);
  o.ahzab.done = flat(o.ahzab.done);
  o.ahzab.start = date(o.ahzab.start);
  o.zakat.currency = like(/^[A-Z]{3}$/, 'SAR')(o.zakat.currency);
  for (const k of ['priced', 'hawl']) o.zakat[k] = date(o.zakat[k]);
  if (o.walk) o.walk = isMap(o.walk) ? merge({ startedAt: 0, paused: false, pausedAt: 0, phase: '' }, o.walk) : null;
  return data;
}
