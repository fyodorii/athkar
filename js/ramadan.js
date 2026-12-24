// رمضان: where a moment stands in the month, for the card on the home screen and for its page. The
// Hijri day begins at sunset, so from Maghrib on it is the next day's date that counts. The phases:
//   day     a day of the fast, from Fajr to Maghrib: how long to the iftar
//   night   a night of Ramadan, from Maghrib to the Fajr of its day: how long the suhoor is open
//   eid     the night of 1 Shawwal and its day, to Maghrib
//   before  the rest of the year: `days` to the first day of the next Ramadan

import { fromHijri, hijri, hijriMonthLength } from './dates.js';
import { daysBetween } from './occasions.js';
import { addDays, dayTimes } from './prayer.js';
import { state } from './store.js';
import { today } from './today.js';

export function ramadanNow(info = today(), now = Date.now()) {
  const adj = state.settings.hijriAdjust;
  const { day, times, tomorrow, yesterday } = info;
  const sunset = now >= times.maghrib.at;
  const h = hijri(sunset ? addDays(day, 1) : day, adj);
  if (h.month === 9) {
    const dawn = now < times.fajr.at;
    const month = ramadanMonth(h.year);
    // `n`: the day of the month (the night of 21 is the one its fast of 21 follows); `fast`: the times of that day.
    const r = { ...month, n: h.day, lastTen: h.day > 20, odd: h.day > 20 && h.day % 2 === 1, fast: sunset ? tomorrow : times };
    if (!sunset && !dawn) return { ...r, phase: 'day', from: times.fajr, to: times.maghrib };
    return { ...r, phase: 'night', from: sunset ? times.maghrib : yesterday.maghrib, to: sunset ? tomorrow.fajr : times.fajr };
  }
  if (h.month === 10 && h.day === 1) return { ...ramadanMonth(h.year), phase: 'eid', prayer: sunset ? tomorrow.duha : times.duha };
  const month = ramadanMonth(h.month < 9 ? h.year : h.year + 1);
  return { ...month, phase: 'before', days: daysBetween(day, month.first) };
}

// The Ramadan of a Hijri year: its first day in the Gregorian calendar and its length (29 or 30),
// by the Umm al-Qura calendar with the user's correction. Kept, as the page asks for it every second.
let kept = {};
export function ramadanMonth(year) {
  const adj = state.settings.hijriAdjust;
  if (kept.year !== year || kept.adj !== adj) kept = { year, adj, first: fromHijri(year, 9, 1, adj), length: hijriMonthLength(year, 9, adj) };
  const { first, length } = kept;
  return { year, first, length };
}

// The evening a night of the month begins: the Gregorian day before its fast.
export const nightOf = (r, n) => addDays(r.first, n - 2);

// Fajr and Maghrib of every day of it.
export function ramadanTimes(r) {
  return Array.from({ length: r.length }, (_, i) => {
    const day = addDays(r.first, i);
    const t = dayTimes(day, state.settings, true);
    return { n: i + 1, day, fajr: t.fajr, maghrib: t.maghrib };
  });
}

// How far the countdown has come, from 0 to 100.
export const ramadanPart = (r, now = Date.now()) => Math.min(100, Math.max(0, ((now - r.from.at) / (r.to.at - r.from.at)) * 100));

export const ramadanTitle = (r, num) => (r.phase === 'day' ? `اليوم ${num(r.n)} من رمضان` : `ليلة ${num(r.n)} رمضان`);
export const ramadanLeft = (r) => (r.phase === 'day' ? 'باقي على الإفطار' : 'باقي على نهاية السحور');
