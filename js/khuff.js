// «المسح على الخفين»: how long the wiping is allowed, from the first wipe after the wudu was broken: a
// day and a night for a resident, three days with their nights for a traveller. The start and the
// state are the user's own taps (state.khuff), on the device's clock.

import { clockText, WEEKDAYS } from './dates.js';
import { state } from './store.js';

export const DAY = 24 * 3600 * 1000;

// Null when no wiping is being counted; `left` is negative once it is over.
export function khuffNow(now = Date.now()) {
  const { from, travel } = state.khuff;
  if (!from) return null;
  const length = (travel ? 3 : 1) * DAY;
  const end = from + length;
  return { from, travel, end, left: end - now, over: now >= end, part: Math.min(100, Math.max(0, ((now - from) / length) * 100)) };
}

// How many days a moment is from today (-1: yesterday).
export const dayGap = (at, now = Date.now()) => Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY);

// «اليوم ٥:٢٠ م»، «غداً ٥:٢٠ ص»، «السبت ٥:٢٠ ص».
export function momentText(at, now = Date.now()) {
  const d = new Date(at);
  const day = { '-1': 'أمس', 0: 'اليوم', 1: 'غداً' }[dayGap(at, now)] ?? WEEKDAYS[d.getDay()];
  return `${day} ${clockText(d.getHours() + d.getMinutes() / 60, state.settings.clock24)}`;
}
