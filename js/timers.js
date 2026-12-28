// Timers that keep running while the user moves around the app: the qailulah nap, the
// Japanese interval walk, the ten-minute rule and the pomodoro. Each is stored as moments in
// time, so a timer is right again the moment the app returns from the background.

import { num } from './dates.js';
import { dayKey } from './prayer.js';
import { save, state } from './store.js';
import { today } from './today.js';
import { haptic, toast } from './ui.js';

export const WALK = { rounds: 5, fast: 180, slow: 180 };

const tools = () => (state.tools ??= {});

// ---- Sound and screen ----

let audio;
export function unlockAudio() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume?.();
  } catch (e) {
    audio = null;
  }
}

// The sound, set going again if the phone stopped it while the app was away (a call, the screen off).
function sound() {
  if (audio && audio.state !== 'running') audio.resume?.()?.catch?.(() => {});
  return audio;
}

export function chime(pattern = [0, 0.3, 0.6], buzz = true) {
  try {
    if (!sound()) return;
    const t0 = audio.currentTime;
    pattern.forEach((d, i) => {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = 'sine';
      o.frequency.value = i % 3 === 2 ? 880 : 660;
      g.gain.setValueAtTime(0.0001, t0 + d);
      g.gain.exponentialRampToValueAtTime(0.3, t0 + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.28);
      o.connect(g).connect(audio.destination);
      o.start(t0 + d);
      o.stop(t0 + d + 0.3);
    });
  } catch (e) {
    // No sound: the toast still shows.
  }
  if (buzz) haptic(300);
}

// A short soft click, for each count of the tasbeeh.
export function tick() {
  try {
    if (!sound()) return;
    const t0 = audio.currentTime;
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1500, t0);
    o.frequency.exponentialRampToValueAtTime(700, t0 + 0.04);
    g.gain.setValueAtTime(0.25, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06);
    o.connect(g).connect(audio.destination);
    o.start(t0);
    o.stop(t0 + 0.07);
  } catch (e) {
    // No sound.
  }
}

// Keeps the screen on while a timer runs (iOS 16.4+), so it can sound on time. The system
// takes the lock back whenever the app is hidden (lock.released), so it is asked for again.
let lock;
let wanted = false;
let asking = null;
export async function keepAwake(on) {
  wanted = on;
  try {
    if (on && (!lock || lock.released) && navigator.wakeLock) {
      asking ??= navigator.wakeLock.request('screen').finally(() => (asking = null));
      lock = await asking;
    }
    // Released only when nothing else needs the screen on (a timer, the full-screen clock).
    if (!wanted && lock && !state.settings.awake && !anyTimerRunning() && !document.querySelector('.clock-full')) {
      await lock.release();
      lock = null;
    }
  } catch (e) {
    lock = null;
  }
}

// What else needs the screen on while it runs (the countdown of «مؤقّت وعدّاد», the breathing exercise).
const holds = new Set();
export function holdAwake(what, on) {
  if (on) holds.add(what);
  else if (!holds.delete(what)) return;
  keepAwake(on);
}

// Recorded on the day it ended, which may be before the app was opened again.
function markWorship(id, at) {
  const { key } = today(new Date(at));
  (state.worship[key] ??= {})[id] = 1;
}

// ---- Nap ----

export function startNap(minutes) {
  unlockAudio();
  tools().napEnd = Date.now() + minutes * 60000;
  tools().napMinutes = minutes;
  save();
  keepAwake(true);
}
export function stopNap() {
  tools().napEnd = 0;
  save();
  keepAwake(false);
}

// ---- Japanese interval walk: rounds of fast then slow walking ----

export function walkElapsed(w = tools().walk) {
  if (!w) return 0;
  return Math.floor(((w.paused ? w.pausedAt : Date.now()) - w.startedAt) / 1000);
}

export function walkState(w = tools().walk) {
  const total = WALK.rounds * (WALK.fast + WALK.slow);
  const elapsed = Math.min(total, walkElapsed(w));
  const per = WALK.fast + WALK.slow;
  const round = Math.min(WALK.rounds, Math.floor(elapsed / per) + 1);
  const inRound = elapsed - (round - 1) * per;
  const fast = inRound < WALK.fast;
  const left = elapsed >= total ? 0 : fast ? WALK.fast - inRound : per - inRound;
  return { total, elapsed, round, fast, left, done: elapsed >= total, phaseLen: fast ? WALK.fast : WALK.slow };
}

export function startWalk() {
  unlockAudio();
  const w = tools().walk;
  if (w?.paused) {
    w.startedAt += Date.now() - w.pausedAt;
    w.paused = false;
  } else tools().walk = { startedAt: Date.now(), paused: false, phase: 'r1f' };
  save();
  keepAwake(true);
}
export function pauseWalk() {
  const w = tools().walk;
  if (!w || w.paused) return;
  w.paused = true;
  w.pausedAt = Date.now();
  save();
  keepAwake(false);
}
export function resetWalk() {
  tools().walk = null;
  save();
  keepAwake(false);
}

// ---- Ten-minute rule ----

export function startFocus(minutes, task) {
  unlockAudio();
  const t = tools();
  t.focus = { ...(t.focus || {}), end: Date.now() + minutes * 60000, minutes, task, paused: false };
  save();
  keepAwake(true);
}
export function pauseFocus() {
  const f = tools().focus;
  if (!f?.end || f.paused) return;
  f.paused = true;
  f.left = f.end - Date.now();
  save();
  keepAwake(false);
}
export function resumeFocus() {
  const f = tools().focus;
  if (!f?.paused) return;
  unlockAudio();
  f.end = Date.now() + f.left;
  f.paused = false;
  save();
  keepAwake(true);
}
export function resetFocus() {
  const f = tools().focus;
  if (f) Object.assign(f, { end: 0, paused: false, left: 0 });
  save();
  keepAwake(false);
}

// ---- Pomodoro: focus sessions with a short break after each and a long one after a set ----

// The three phases, with the key of their length in the user's settings.
export const POMO_PHASES = {
  focus: { name: 'تركيز', len: 'focus', icon: 'brain' },
  short: { name: 'استراحة قصيرة', len: 'short', icon: 'cup' },
  long: { name: 'استراحة طويلة', len: 'long', icon: 'leaf' },
};
// Ready-made plans offered beside the custom one.
export const POMO_PLANS = [
  ['classic', 'بومودورو الكلاسيكي', { focus: 25, short: 5, long: 15 }],
  ['deep', 'تركيز عميق', { focus: 50, short: 10, long: 20 }],
  ['balanced', 'إيقاع متوازن', { focus: 45, short: 10, long: 15 }],
];
export const POMO_DEFAULTS = { focus: 25, short: 5, long: 15 };

export const pomo = () => (tools().pomo ??= { ...POMO_DEFAULTS, every: 4, mode: 'focus', end: 0, paused: false, left: 0, round: 1, day: '', done: 0, minutes: 0, auto: true });

// Minutes of the phase the timer is on.
export const pomoLength = (p = pomo()) => Math.max(1, p[POMO_PHASES[p.mode] ? POMO_PHASES[p.mode].len : 'focus'] || 25);
// Seconds left of it (the whole phase while it has not been started).
export function pomoLeft(p = pomo()) {
  if (p.paused) return Math.max(0, Math.ceil(p.left / 1000));
  if (p.end) return Math.max(0, Math.ceil((p.end - Date.now()) / 1000));
  return pomoLength(p) * 60;
}
export const pomoRunning = (p = pomo()) => !!(p.end && !p.paused);

// Today's count starts again each day.
function pomoDay(p = pomo()) {
  const key = dayKey(today().day);
  if (p.day !== key) Object.assign(p, { day: key, done: 0, minutes: 0 });
  return p;
}
export const pomoToday = () => {
  const p = pomoDay();
  return { done: p.done || 0, minutes: p.minutes || 0 };
};

export function startPomo() {
  unlockAudio();
  const p = pomoDay();
  p.end = Date.now() + (p.paused ? p.left : pomoLength(p) * 60000);
  p.paused = false;
  p.left = 0;
  save();
  keepAwake(true);
}
export function pausePomo() {
  const p = pomo();
  if (!p.end || p.paused) return;
  p.left = Math.max(0, p.end - Date.now());
  p.paused = true;
  save();
  keepAwake(false);
}
// Back to the start of this phase.
export function resetPomo() {
  const p = pomo();
  Object.assign(p, { end: 0, paused: false, left: 0 });
  save();
  keepAwake(false);
}
// Moves to a phase by hand (from the three buttons), stopping whatever runs.
export function setPomoMode(mode) {
  const p = pomo();
  if (!POMO_PHASES[mode]) return;
  Object.assign(p, { mode, end: 0, paused: false, left: 0 });
  save();
  keepAwake(false);
}
// The phase that follows the one just finished: a break after focus (a long one after a set),
// and focus after a break.
function pomoNext(p) {
  if (p.mode !== 'focus') return { mode: 'focus', round: p.mode === 'long' ? 1 : (p.round || 1) + 1 };
  const every = Math.max(2, p.every || 4);
  return { mode: (p.round || 1) % every === 0 ? 'long' : 'short', round: p.round || 1 };
}
// Ends the phase now and goes on to the next, as if its time had run out.
export function skipPomo() {
  const p = pomo();
  finishPomo(p, false, pomoRunning(p));
}
function finishPomo(p, rang = true, run = true) {
  const wasFocus = p.mode === 'focus';
  const ended = rang ? p.end : Date.now();
  pomoDay(p);
  // One that ended yesterday, the app being closed, is not of today's count.
  if (wasFocus && rang && today(new Date(ended)).key === p.day) {
    p.done = (p.done || 0) + 1;
    p.minutes = (p.minutes || 0) + pomoLength(p);
  }
  Object.assign(p, pomoNext(p), { end: 0, paused: false, left: 0 });
  // The next phase begins where this one ended; when that too is over (the app was closed), it waits.
  const next = ended + pomoLength(p) * 60000;
  if (p.auto && run && next > Date.now()) {
    p.end = next;
    keepAwake(true);
  } else keepAwake(false);
  save();
  if (!rang) return;
  chime(wasFocus ? [0, 0.3, 0.6, 1.2] : [0, 0.3]);
  toast(wasFocus ? `${POMO_PHASES[p.mode].name}: خذ نفساً، ولا تطل` : 'انتهت الاستراحة — ارجع إلى تركيزك', 'reminder');
}

// Called every second by the app: sounds and records whatever just finished.
export function checkTimers() {
  const t = tools();
  const now = Date.now();
  if (t.napEnd && now >= t.napEnd) {
    markWorship('qailulah', t.napEnd);
    t.napEnd = 0;
    save();
    keepAwake(false);
    chime([0, 0.3, 0.6, 1.5, 1.8, 2.1, 3, 3.3, 3.6]);
    toast('انتهت القيلولة — «الحمد لله الذي أحيانا»', 'reminder');
  }
  if (t.walk && !t.walk.paused && !t.walk.finished) {
    const s = walkState(t.walk);
    const phase = s.done ? 'done' : `r${s.round}${s.fast ? 'f' : 's'}`;
    if (phase !== t.walk.phase) {
      t.walk.phase = phase;
      if (s.done) {
        t.walk.finished = true;
        markWorship('walk', t.walk.startedAt + s.total * 1000);
        keepAwake(false);
        chime([0, 0.3, 0.6, 1.2, 1.5, 1.8]);
        toast('أحسنت! أتممت المشي الياباني ٣٠ دقيقة', 'reminder');
      } else {
        chime([0, 0.25]);
        toast(s.fast ? `الجولة ${num(s.round)}: مشي سريع` : 'مشي بطيء');
      }
      save();
    }
  }
  const p = t.pomo;
  if (p?.end && !p.paused && now >= p.end) finishPomo(p);
  const f = t.focus;
  if (f?.end && !f.paused && now >= f.end) {
    f.end = 0;
    f.count = (f.count || 0) + 1;
    f.total = (f.total || 0) + f.minutes;
    save();
    keepAwake(false);
    chime([0, 0.3, 0.6]);
    toast('أحسنت! هل تستمر عشر دقائق أخرى أم تأخذ استراحة؟', 'reminder');
  }
}

export const anyTimerRunning = () => {
  const t = tools();
  return !!(holds.size || t.napEnd || (t.walk && !t.walk.paused && !t.walk.finished) || (t.focus?.end && !t.focus.paused) || (t.pomo?.end && !t.pomo.paused));
};
