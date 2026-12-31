// Everything the user keeps (settings, progress, custom adhkar, notebook) lives on
// the device in localStorage, saved after every change; only their pictures have a place of their own (js/files.js).

import { CATEGORY_BY_ID, MY_ADHKAR } from './adhkar-data.js';
import { blend } from './blend.js';
import { CITIES } from './cities.js';
import { clean, merge } from './clean.js';
import { dropPicture, pictureText, putPictures } from './files.js';

const KEY = 'adhkar-app:v1';
const MAKKAH = CITIES[0];

export const DEFAULTS = {
  settings: {
    accent: 'sage', // the app colour (ACCENTS in js/ui.js)
    location: { name: MAKKAH.name, lat: MAKKAH.lat, lng: MAKKAH.lng, tz: MAKKAH.tz, source: 'default' },
    method: 'umm_al_qura',
    asr: 1,
    offsets: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
    hijriAdjust: 0,
    clock24: false,
    digits: 'arab',
    theme: 'auto',
    textScale: 1,
    textColor: 'auto', // the adhkar's text colour (TEXT_COLORS in js/ui.js)
    ayahScale: 1, // the size of the verses, 0.8…1.6
    msTajweed: true, // the tajweed colours on the surah pages (as-Sajdah, al-Mulk)
    fontText: 'tajawal', // adhkar text: a key of FONTS in js/ui.js
    fontUi: 'tajawal', // interface
    textWeight: 500, // 200…900
    fontTsb: 'tajawal', // the dhikr on the tasbeeh
    tsbWeight: 700,
    uiWeight: 400,
    headScale: 1, // size of the headings, 0.8…1.3
    flat: true, // flat design (the default since release 31) instead of liquid glass
    haptics: true,
    quranGoal: 5,
    quranColor: 'blue', // the verses' colour (QURAN_COLORS in js/ui.js)
    quranWeight: 400,
    fontQuran: 'qcf', // the verses' font (QURAN_FONTS in js/ui.js); qcf: the mushaf's page fonts (js/qcf.js)
    awake: false, // keep the screen on while the app is open
    topClock: false, // a clock at the top of the home screen
    appIcon: 'emerald', // icons/alt/<name>.png for the home screen
    // Minutes between the adhan and the iqama.
    iqama: { fajr: 25, dhuhr: 20, asr: 20, maghrib: 10, isha: 20 },
    // The reminders were removed; only what an old save or backup holds of them is kept.
    notify: {
      on: false,
      push: false,
      prayers: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
      before: 0, // also remind this many minutes before the adhan (0 = no)
      iqama: false,
      duha: true,
      duhaEnd: false,
      lastThird: false,
      sunrise: false, // when the sun rises: the end of Fajr's time
      midnight: false, // the middle of the night: the end of Isha's chosen time
      after: 0, // also remind this many minutes after the adhan (0 = no)
      morning: true, // morning adhkar, after Fajr
      evening: true, // evening adhkar, after Asr
      debts: true,
      fastMonThu: true, // the evening before Monday and Thursday, at ten: tomorrow's fast
      sound: true,
    },
  },
  progress: { day: '', counts: {} },
  custom: [],
  notebook: [],
  tasbeeh: { phrase: 'سبحان الله وبحمده', target: 33, count: 0, total: 0, day: '', today: 0, list: null, fontSize: 40, counterSize: 1, bg: 'black', ink: '', dim: 0, ripple: false, style: 'classic', alerts: [33, 100, 150], alertSound: true, alertVibrate: true },
  radio: { station: 'saudi', custom: '' },
  seeded: 0,
  wudu: { at: 0 }, // when the user marked their wudu (0: not in wudu)
  khuff: { from: 0, travel: false }, // the first wipe over the khuffs (0: none counted), and whether on a journey
  worship: {},
  favs: [], // the starred pages of the ruqyah (js/views/pager.js), by item id
  pager: { day: '', at: {} }, // the page each of its sets was left at today
  worshipCustom: [],
  diary: {},
  migrated: {}, // one-time data changes done
  tools: {
    ahzab: { start: '', done: {} },
    nap: 20,
    napEnd: 0,
    walk: null,
    focus: { minutes: 10, task: '', count: 0, total: 0, end: 0 },
    // «مؤقّت بومودورو»: the lengths in minutes, where the timer has reached, and today's count.
    pomo: { focus: 25, short: 5, long: 15, every: 4, auto: true, mode: 'focus', end: 0, paused: false, left: 0, round: 1, day: '', done: 0, minutes: 0 },
    clock: { style: 'plain', size: 1.5, seconds: true, date: true, bg: '#000000', ink: '' }, // «الساعة»
    conv: { unit: 'h', value: '5' }, // «تحويل الوقت»
    tip: { currency: 'SAR', pct: 15, custom: 0, people: 1, bill: '' }, // «حاسبة البقشيش»
    // «حاسبة الزكاة»: the prices of a gram and the day they were typed, what is owned (gold in grams by
    // karat), the debts, and the day the hawl began. Amounts are kept as they were typed.
    zakat: { currency: 'SAR', gold: '', silver: '', priced: '', cash: '', g24: '', g22: '', g21: '', g18: '', s: '', trade: '', lent: '', debt: '', deduct: false, hawl: '' },
    timecalc: { tab: 'diff', precise: false, dir: 1, h: 1, m: 0, s: 0, log: [] }, // «حاسبة الوقت»
    watch: { start: 0, acc: 0, laps: [], end: 0, left: 300000, total: 300000 }, // «مؤقّت وعدّاد» (js/views/calc.js)
  },
  // Khatmas (see js/khatma.js); `khatmaLog` keeps the finished and restarted ones.
  khatmas: [],
  khatmaLog: [],
  // { id, dir: 'owe' | 'lent', person, amount, date, due, remind, note, paid, paidAt }
  debts: [],
  // «اشتراكاتي» (js/views/subs.js), and the currency of the last one saved
  subs: [],
  subsCur: 'SAR',
  // Groups of the tasbeeh: adhkar counted one after another, each to its number; `i` and
  // `count` are where the group has reached.
  groups: [{ id: 'daily', name: 'برنامج يومي', i: 0, count: 0, items: [0, 6, 3, 7].map((n) => ({ text: MY_ADHKAR[n], target: 1000 })) }],
  surahRem: { on: true, list: [] }, // reminders to recite a surah: { id, surah: 1…114, time: "HH:MM" }, every day
  baqarah: { day: '', pages: 0 }, // «سورة البقرة للرقية»: today's pages read
  counter: { i: 0, counts: {}, vib: true, alertEvery: 33, opacity: 100, size: 'auto', mode: 'pages', mute: true }, // «العدّاد»
  appts: {}, // the old calendar's «مواعيدي»: { 'YYYY-MM-DD': [{ id, text }] } (no longer used)
  reminders: [], // «تذكيراتي»: { id, text, time: "HH:MM", on }, every day
  notifyLog: {}, // reminders already shown: { "<day>:<event>": time }
  sync: { hash: '', at: 0 },
};

// A copy of the defaults, so the state never shares objects with DEFAULTS.
const fresh = () => JSON.parse(JSON.stringify(DEFAULTS));

// Data of features the app no longer has (memorization, the qibla, al-Mulk, the statistics) is dropped when
// loading, so old saves and backups stay light.
function prune(data) {
  for (const k of ['hifz', 'surahs', 'saved', 'notes', 'appointments', 'stats']) delete data[k];
  delete data.migrated?.stats135;
  const s = data.settings;
  if (s) for (const k of ['tajweed', 'prayerLayout', 'mushafMode', 'mushafInk', 'quranScale', 'textBold', 'uiBold']) delete s[k];
  return data;
}

// The saved text as the app's data.
const read = (raw) => clean(prune(merge(fresh(), raw ? JSON.parse(raw) : {})), fresh());

function load() {
  try {
    return read(localStorage.getItem(KEY));
  } catch (e) {
    return merge(fresh(), {});
  }
}

export const state = load();

// Adhkar every new user starts with in "my adhkar"; existing users get them once.
const SEED_VERSION = 1;
const SEED = MY_ADHKAR.map((text) => ({ text, target: 100 }));
// Release 125: the wudu card sits under «الوقت الآن» on the home for those with their own order.
if (!state.migrated.wudu125) {
  const l = state.settings.order?.sections?.list;
  if (Array.isArray(l) && !l.includes('wudu')) l.splice(l.indexOf('now') + 1, 0, 'wudu');
  state.migrated.wudu125 = true;
}
// The tasbeeh's beads and ring looks were removed (release 131): back to the classic one.
if (state.tasbeeh.style !== 'classic') {
  state.tasbeeh.style = 'classic';
}
// Release 148: Markazi lacks the mushaf's signs, and an iPhone broke the verses' words with it: the mushaf's own font.
if (state.settings.fontQuran === 'markazi') state.settings.fontQuran = 'qcf';
// Release 128: the verses in the King Fahd mushaf font, for those who had the default (Hafs).
if (!state.migrated.qcf128) {
  if (!state.settings.fontQuran || state.settings.fontQuran === 'hafs') state.settings.fontQuran = 'qcf';
  state.migrated.qcf128 = true;
}
// Istighfar was a «مائة مرة» checkbox (1) and is now a count: a ticked past day counts as 100.
if (!state.migrated.istighfar) {
  for (const day of Object.values(state.worship)) if (day && day.istighfar === 1) day.istighfar = 100;
  state.migrated.istighfar = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    /* private mode: nothing kept */
  }
}

// Release 19: Tajawal is the font, the look is blue.
if (!state.migrated.blue) {
  const s = state.settings;
  s.fontUi = s.fontText = 'tajawal';
  if (s.appIcon === 'emerald') s.appIcon = 'sky';
  if (state.tasbeeh.bg === 'emerald') state.tasbeeh.bg = 'blue';
  state.migrated.blue = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    /* private mode: nothing kept */
  }
}

if (state.seeded < SEED_VERSION) {
  const have = new Set(state.custom.map((c) => c.text));
  const now = Date.now();
  SEED.forEach((x, i) => {
    if (!have.has(x.text)) state.custom.push({ id: `seed${i + 1}`, today: 0, total: 0, created: now, ...x });
  });
  state.seeded = SEED_VERSION;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    // Storage blocked: the seed shows again next time, which is harmless.
  }
}
// Release 21: «أذكاري الخاصة» and the tasbeeh keep only the user's eight adhkar (counts of the
// ones already there stay).
if (!state.migrated.mine3) {
  const now = Date.now();
  state.custom = SEED.map((x, i) => state.custom.find((c) => c.text.replace(/\s*\.$/, '') === x.text) || { id: `my${i + 1}`, today: 0, total: 0, created: now, ...x });
  const t = state.tasbeeh;
  t.list = [...MY_ADHKAR];
  if (!t.list.includes(t.phrase)) Object.assign(t, { phrase: t.list[0], count: 0 });
  state.migrated.mine3 = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    /* private mode: nothing kept */
  }
}

// Release 22: the adhkar of «أذكاري» and the tasbeeh lose their closing full stop; the one
// khatma becomes the first of a list.
if (!state.migrated.r22) {
  const strip = (x) => (typeof x === 'string' ? x.replace(/\s*\.$/, '') : x);
  for (const c of state.custom) c.text = strip(c.text);
  const t = state.tasbeeh;
  t.phrase = strip(t.phrase);
  if (Array.isArray(t.list)) t.list = [...new Set(t.list.map(strip))];
  for (const g of state.groups) for (const x of g.items) x.text = strip(x.text);
  const k = state.khatma;
  const ok = k && typeof k.pos === 'number' && typeof k.read === 'number';
  // The single reminder time of the old khatma goes with it.
  const remind = /^\d\d:\d\d$/.test(state.settings.notify.khatma || '') ? state.settings.notify.khatma : '';
  delete state.settings.notify.khatma;
  if (!state.khatmas.length) state.khatmas.push({ id: 'k1', name: 'ختمتي', color: 'blue', from: 1, to: 604, span: 30, week: [0, 1, 2, 3, 4, 5, 6], remind, pos: ok ? k.pos : 1, read: ok ? k.read : 0, startedAt: (ok && k.startedAt) || 0 });
  if (ok && Array.isArray(k.history)) state.khatmaLog.push(...k.history.map((h) => ({ name: 'ختمتي', ...h })));
  delete state.khatma;
  state.migrated.r22 = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    /* private mode: nothing kept */
  }
}

// Release 31: the flat design for everyone (it can be turned off again in the settings).
if (!state.migrated.flat31) {
  state.settings.flat = true;
  state.migrated.flat31 = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    /* private mode: nothing kept */
  }
}

// Release 56: one background for every look of the tasbeeh, black (still the user's to change).
if (!state.migrated.tsbBlack) {
  state.tasbeeh.bg = 'black';
  state.migrated.tsbBlack = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    /* private mode: nothing kept */
  }
}

// Release 60: each look of the tasbeeh has its own background (white beads, green ring).
if (!state.migrated.tsbBgs) {
  state.tasbeeh.bgs = {};
  state.migrated.tsbBgs = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    /* private mode: nothing kept */
  }
}

// Release 92: the new icon is green like the app; the old blue default follows it.
if (!state.migrated.icon92) {
  if (state.settings.appIcon === 'sky') state.settings.appIcon = 'emerald';
  state.migrated.icon92 = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    /* private mode: nothing kept */
  }
}

// Release 64: the new look comes with its olive colour (still the user's to change).
if (!state.migrated.sage65) {
  state.settings.accent = 'sage';
  state.migrated.sage65 = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    /* private mode: nothing kept */
  }
}

// Release 45: the bead ring takes the chosen background; it was always light before.
if (!state.migrated.beadsBg) {
  if (state.tasbeeh.style === 'beads' && (state.tasbeeh.bg || 'blue') === 'blue') state.tasbeeh.bg = 'light';
  state.migrated.beadsBg = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    /* private mode: nothing kept */
  }
}

// Release 118: the times follow Umm al-Qura alone (with its Asr, the shadow equal to the thing),
// and the app keeps three icons.
if (!state.migrated.r118) {
  const s = state.settings;
  s.method = 'umm_al_qura';
  s.asr = 1;
  s.appIcon = { sky: 'night', violet: 'night', black: 'night', gold: 'parchment', burgundy: 'emerald' }[s.appIcon] || s.appIcon;
  if (!['emerald', 'night', 'parchment'].includes(s.appIcon)) s.appIcon = 'emerald';
  state.migrated.r118 = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    /* private mode: nothing kept */
  }
}

// The one-time changes above, all of them done by now.
const DONE = Object.keys(state.migrated);

const listeners = new Set();
let unsaved = false; // the last save was refused
let last = stored(); // the data as this window last read or saved it, word for word

function stored() {
  try {
    return localStorage.getItem(KEY);
  } catch (e) {
    return null; // storage blocked
  }
}

// Takes in what another window of the app has saved since (js/blend.js).
export let taken = 0; // how many times there was something: the page on the screen may be behind it (app.js)
export function takeIn() {
  const raw = stored();
  if (!raw || raw === last) return;
  try {
    blend(state, last ? read(last) : fresh(), read(raw));
  } catch (e) {
    return; // not the app's data: the next save puts it right
  }
  last = raw;
  taken++;
}

export function save() {
  takeIn();
  try {
    const raw = JSON.stringify(state);
    localStorage.setItem(KEY, raw);
    last = raw;
    unsaved = false;
  } catch (e) {
    // Storage full or blocked (private mode): the app keeps working in memory, and says so once (app.js).
    if (!unsaved) setTimeout(() => window.dispatchEvent(new Event('app:unsaved')));
    unsaved = true;
  }
  for (const fn of listeners) fn();
}

// The pictures still in the data itself go to their place: one just chosen, or kept there until release 158. Then the one
// it replaced (its key: `was`), or that of a deleted note, is dropped if no note has it.
export async function settlePictures(was) {
  if (await putPictures(state.notebook)) save();
  if (!unsaved && !state.notebook.some((n) => n.pic === was)) dropPicture(was);
}

export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// Ask the browser not to clear the app's data under storage pressure.
export function persistStorage() {
  navigator.storage?.persist?.().catch(() => {});
}

// ---- Daily counters ----

// Starts the daily counters afresh on a new day.
export function newDay(dayKey) {
  if (state.progress.day === dayKey) return;
  // A wird finished in its counter stays ticked in «متابعة العبادات» once its day has passed
  // (the tracker reads the counters only for the day they belong to).
  const was = state.progress.day;
  const c = state.progress.counts || {};
  if (was) {
    for (const id of ['morning', 'evening', 'sleep']) {
      const items = CATEGORY_BY_ID[id]?.items || [];
      if (items.length && items.every((x) => (c[x.id] || 0) >= x.count)) (state.worship[was] ??= {})[id] ||= 1;
    }
  }
  state.progress = { day: dayKey, counts: {} };
  for (const c of state.custom) c.today = 0;
}

// The khatma shown on the home screen and opened from it: the first one.
export const firstKhatma = () => state.khatmas[0] || null;

// ---- Backup ----

// A picture for a copy, as a data: address; empty when it is not on the device.
export async function readPicture(key) {
  try {
    return await pictureText(key);
  } catch (e) {
    throw new Error('تعذّرت قراءة صور أدعيتك. أغلق التطبيق وافتحه ثم أعد المحاولة');
  }
}

// A backup file has the pictures in the notes themselves, whichever release made it.
export async function exportData() {
  const images = new Map();
  for (let n; (n = state.notebook.find((x) => x.pic && !images.has(x.pic))); ) images.set(n.pic, (await readPicture(n.pic)) || undefined);
  return copyWith(images);
}

// The data as it is now, as the text of a copy. The notes have in themselves the pictures of `images` (by key; an empty
// one: the note goes without it), and of the others the key alone.
export function copyWith(images) {
  const { sync, ...rest } = state;
  const notebook = state.notebook.map((n) => (!n.image && images.get(n.pic) !== undefined ? { ...n, pic: undefined, image: images.get(n.pic) } : n));
  return JSON.stringify({ app: 'adhkar', version: 1, exportedAt: new Date().toISOString(), ...rest, notebook }, null, 2);
}

// `copy`: the text of one, or the data read from it.
export async function importData(copy) {
  const data = typeof copy === 'string' ? JSON.parse(copy) : copy;
  if (!data || data.app !== 'adhkar') throw new Error('ليس ملف نسخة احتياطية من التطبيق');
  const merged = clean(prune(merge(fresh(), data)), fresh());
  await putPictures(merged.notebook); // before the rest is saved, which may have no room for them
  const had = state.notebook.map((n) => n.pic);
  for (const k of Object.keys(DEFAULTS)) state[k] = merged[k];
  // A backup from before release 22 carries one khatma.
  const old = data.khatma;
  if (!state.khatmas.length && old && !Array.isArray(data.khatmas)) state.khatmas.push({ id: 'k1', name: 'ختمتي', pos: old?.pos > 0 ? old.pos : 1, read: old?.read > 0 ? old.read : 0, startedAt: old?.startedAt || 0 });
  state.sync = { hash: '', at: 0 };
  last = stored(); // the copy replaces everything, also what another window has just saved
  save();
  if (!unsaved) for (const key of had) if (!state.notebook.some((n) => n.pic === key)) dropPicture(key);
  // A backup of an older release still needs some of the one-time changes, which are done as the app opens.
  if (DONE.some((k) => !state.migrated[k])) setTimeout(() => location.reload(), 1500);
}
