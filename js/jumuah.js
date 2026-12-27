// «ساعات الجمعة»: the hours of the hadith of coming early, as five equal parts from sunrise to the coming
// of the imam (Dhuhr's time), for the Friday that is today or the next one.

import { JUMUAH_HOURS } from './day-data.js';
import { addDays } from './prayer.js';
import { timesFor, today } from './today.js';

// { left: days until it, day, hours: [{ n, name, like, from, to }], now: the hour it is, phase }.
// `phase`: 'before' its first hour, 'on', or 'past'; its evening is the next day, so from Maghrib the next one shows.
export function jumuahDay(info = today()) {
  const t = Date.now();
  let left = (5 - info.weekday + 7) % 7;
  if (!left && t >= info.times.maghrib.at) left = 7;
  const day = addDays(info.day, left);
  const { sunrise, dhuhr } = left ? timesFor(day) : info.times;
  const part = (dhuhr.at - sunrise.at) / JUMUAH_HOURS.length;
  const at = (i) => ({ at: sunrise.at + part * i, hours: sunrise.hours + (part * i) / 3600000 });
  const hours = JUMUAH_HOURS.map(([name, like], i) => ({ n: i + 1, name, like, from: at(i), to: at(i + 1) }));
  const now = hours.find((h) => t >= h.from.at && t < h.to.at) || null;
  return { left, day, hours, now, phase: now ? 'on' : t < sunrise.at ? 'before' : 'past' };
}

// On the home: from the evening before (Friday's own night) until the imam comes.
export function jumuahSoon(info = today()) {
  const j = jumuahDay(info);
  return j.phase !== 'past' && (j.left === 0 || (j.left === 1 && Date.now() >= info.times.maghrib.at)) ? j : null;
}
