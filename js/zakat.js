// «حاسبة الزكاة»: the reckoning, away from its screen (js/views/zakat.js).
//
// Gold has its nisab in pure grams (85), silver in grams (595), and money the lower in value of the
// two. What each kind has reached of its own nisab is added up (gold, silver, money and goods of trade
// are joined, as most scholars hold), and once the parts make a whole nisab a quarter of a tenth is due
// on all of it. A metal whose price was not typed is reckoned in grams.

import { amount, fromHijri, hijri, hijriMonthLength } from './dates.js';
import { daysBetween } from './occasions.js';

export const NISAB = { gold: 85, silver: 595 };
export const RATE = 0.025;
export const KARATS = [24, 22, 21, 18];
const METALS = ['gold', 'silver'];

// `status`: 'empty' (nothing typed), 'price' (it takes a price to know), 'less' (under the nisab),
// 'debt' (the debts take all of it) or 'due'.
export function reckon(z) {
  const price = { money: 1, gold: amount(z.gold), silver: amount(z.silver) };
  const own = {
    money: amount(z.cash) + amount(z.trade) + amount(z.lent),
    gold: KARATS.reduce((sum, k) => sum + (amount(z[`g${k}`]) * k) / 24, 0),
    silver: amount(z.s),
  };
  const worth = { gold: price.gold * NISAB.gold, silver: price.silver * NISAB.silver };
  const nisab = Math.min(worth.gold || Infinity, worth.silver || Infinity);
  const known = Number.isFinite(nisab); // a price was typed

  // The debts are taken from the money, then from the metals by their price.
  const debt = z.deduct ? amount(z.debt) : 0;
  const rest = { ...own };
  let owed = debt;
  for (const k of ['money', ...METALS]) {
    if (!owed || !rest[k] || !price[k]) continue;
    const taken = Math.min(owed, rest[k] * price[k]);
    owed -= taken;
    rest[k] = taken === rest[k] * price[k] ? 0 : rest[k] - taken / price[k];
  }

  const metals = rest.gold / NISAB.gold + rest.silver / NISAB.silver;
  let part = metals + (known ? rest.money / nisab : 0);
  if ((owed && metals) || (rest.money && !known && metals < 1)) part = null;

  const out = { price, own, rest, debt, worth, nisab: known ? nisab : 0, by: !known ? '' : nisab === worth.silver ? 'silver' : 'gold', part };
  // In money what has a price, in grams what has none.
  out.total = rest.money + rest.gold * price.gold + rest.silver * price.silver;
  out.grams = { gold: price.gold ? 0 : rest.gold, silver: price.silver ? 0 : rest.silver };
  if (!own.money && !own.gold && !own.silver) out.status = 'empty';
  else if (part === null) out.status = 'price';
  else if (!rest.money && !metals) out.status = 'debt';
  else out.status = part >= 1 - 1e-9 ? 'due' : 'less';
  if (out.status === 'due') out.due = { money: out.total * RATE, gold: out.grams.gold * RATE, silver: out.grams.silver * RATE };
  // What is missing: in grams when all there is is one metal, else in money.
  if (out.status === 'less') {
    const one = rest.money ? '' : !rest.silver ? 'gold' : !rest.gold ? 'silver' : '';
    if (one) out.missing = { [one]: (1 - part) * NISAB[one] };
    else if (known) out.missing = { money: (1 - part) * nisab };
  }
  return out;
}

// The hawl: a Hijri year from the day the nisab was reached. `due` is its next end; `passed` how many
// years have ended by `today`, and `last` the day the latest of them did.
export function hawl(start, today, adjust = 0) {
  const h = hijri(start, adjust);
  const end = (i) => fromHijri(h.year + i, h.month, Math.min(h.day, hijriMonthLength(h.year + i, h.month, adjust)), adjust);
  let passed = 0;
  while (passed < 200 && daysBetween(end(passed + 1), today) >= 0) passed++;
  const from = passed ? end(passed) : start;
  const due = end(passed + 1);
  const part = (daysBetween(from, today) / daysBetween(from, due)) * 100;
  return { passed, last: passed ? from : null, due, left: daysBetween(today, due), part: Math.min(100, Math.max(0, part)) };
}
