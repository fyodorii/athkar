// Hijri (Umm al-Qura) and Gregorian dates, times and digits in Arabic.

export const HIJRI_MONTHS = [
  'محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
  'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة',
];
export const GREG_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];
export const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

let digitStyle = 'arab';
export const toLatin = (s) => String(s).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').replace(/٬/g, ',').replace(/٪/g, '%');
// The number typed in a field, in either kind of digits; 0 for what is not a number, or is below zero.
// A comma parts the thousands («20,000»), or is the decimal mark: the keypads of many countries have no
// other («5,5»، «1.250,75»).
export function amount(s) {
  let t = toLatin(s ?? '').replace(/\s/g, '');
  const comma = t.lastIndexOf(',');
  const decimal = comma > t.lastIndexOf('.') && comma === t.indexOf(',') && !/^[1-9]\d{0,2},\d{3}$/.test(t);
  t = decimal ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  const v = Number(t);
  return Number.isFinite(v) && v > 0 ? v : 0;
}
// An amount of money to its hundredth, a half rounded up (14.925 is held as 14.92499…).
export const money = (v) => num((Math.round(v * 100 + 1e-6) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
// The same, without the hundredths of a whole amount: «١٬٢٥٠»، «١٢٫٥٠».
export const price = (v) => money(v).replace(/\D(00|٠٠)$/, '');
export const latinDigits = () => digitStyle === 'latn';
export function setDigits(style) {
  digitStyle = style;
}

// Shows numbers in Arabic-Indic digits (٠١٢…) unless Latin digits are chosen. Their marks go with them:
// «١٬٢٥٠٫٥٠», since a point beside these digits reads as a zero («١٠٠.٠٠»).
export function num(value) {
  const s = String(value);
  if (digitStyle !== 'arab') return toLatin(s);
  return s.replace(/([0-9])([.,])(?=[0-9])/g, (m, d, mark) => d + (mark === '.' ? '٫' : '٬')).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
}

// What a number field shows: what was typed or kept in it, in the digits chosen. Read back with `amount`.
export const fieldNum = (v) => num(toLatin(v ?? ''));

let umalqura;
try {
  umalqura = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
  if (umalqura.resolvedOptions().calendar !== 'islamic-umalqura') umalqura = null;
} catch (e) {
  umalqura = null;
}

// Tabular Islamic calendar, used only where the browser lacks Umm al-Qura.
function tabularHijri(y, m, d) {
  const jd =
    Math.floor((1461 * (y + 4800 + Math.floor((m - 14) / 12))) / 4) +
    Math.floor((367 * (m - 2 - 12 * Math.floor((m - 14) / 12))) / 12) -
    Math.floor((3 * Math.floor((y + 4900 + Math.floor((m - 14) / 12)) / 100)) / 4) +
    d - 32075;
  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  const month = Math.floor((24 * l) / 709);
  return { day: l - Math.floor((709 * month) / 24), month, year: 30 * n + j - 30 };
}

// Hijri date for a calendar day ({ y, m, d }), shifted by the user's correction in days.
export function hijri(day, adjust = 0) {
  const t = new Date(Date.UTC(day.y, day.m - 1, day.d + adjust));
  if (umalqura) {
    const parts = umalqura.formatToParts(t);
    const get = (type) => Number(parts.find((p) => p.type === type).value);
    return { day: get('day'), month: get('month'), year: get('year') };
  }
  return tabularHijri(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

export function weekday(day) {
  return WEEKDAYS[new Date(Date.UTC(day.y, day.m - 1, day.d)).getUTCDay()];
}

export function hijriText(day, adjust) {
  const h = hijri(day, adjust);
  return `${num(h.day)} ${HIJRI_MONTHS[h.month - 1]} ${num(h.year)} هـ`;
}

export function gregText(day) {
  return `${num(day.d)} ${GREG_MONTHS[day.m - 1]} ${num(day.y)} م`;
}

// "4:58" + "ص" from decimal hours.
export function clock(hours, h24 = false) {
  const total = Math.round((((hours % 24) + 24) % 24) * 60) % 1440;
  const h = Math.floor(total / 60);
  const m = String(total % 60).padStart(2, '0');
  if (h24) return { time: num(`${String(h).padStart(2, '0')}:${m}`), period: '' };
  return { time: num(`${h % 12 || 12}:${m}`), period: h < 12 ? 'ص' : 'م' };
}

// The time and its period in one text, never parted at a line's end (a no-break space).
export function clockText(hours, h24) {
  const c = clock(hours, h24);
  return c.period ? `${c.time}\u00a0${c.period}` : c.time;
}

// "01:23:45" until a moment.
export function countdown(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const p = (n) => String(n).padStart(2, '0');
  return num(`${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`);
}

// "بعد ساعتين و١٠ دقائق"-style phrase for notifications and labels.
export function minutesText(n) {
  if (n === 1) return 'دقيقة';
  if (n === 2) return 'دقيقتين';
  if (n >= 3 && n <= 10) return `${num(n)} دقائق`;
  return `${num(n)} دقيقة`;
}

// A count with its noun: «يوم»، «يومان»، «٣ أيام»، «١١ يوماً»، «١٠٠ يوم» (by its last two digits).
// `one` may be «يوم واحد»: after a number it is «يوم» alone.
export function counted(n, one, two, few, many) {
  return n === 1 ? one : n === 2 ? two : `${num(n)} ${nounOf(n, one.replace(/ واحدة?$/, ''), few, many)}`;
}
// The noun alone, as it stands after the number.
export function nounOf(n, one, few, many) {
  const r = n % 100;
  return r >= 3 && r <= 10 ? few : r >= 11 ? many : one;
}
// `after`: the words follow «بعد» or «منذ» (يومين, not يومان).
export const daysText = (n, after = false) => counted(n, 'يوم', after ? 'يومين' : 'يومان', 'أيام', 'يوماً');

// A length of time in its two largest units: «يومان و٣ ساعات»، «١٩ ساعة و٢٠ دقيقة».
export function lengthText(ms, after = false) {
  const min = Math.max(0, Math.floor(ms / 60000));
  const [d, h, m] = [Math.floor(min / 1440), Math.floor((min % 1440) / 60), min % 60];
  const parts = [
    d && daysText(d, after),
    h && counted(h, 'ساعة', after ? 'ساعتين' : 'ساعتان', 'ساعات', 'ساعة'),
    m && counted(m, 'دقيقة', after ? 'دقيقتين' : 'دقيقتان', 'دقائق', 'دقيقة'),
  ].filter(Boolean);
  return parts.slice(0, 2).join(' و') || 'أقل من دقيقة';
}

// The Gregorian day ({ y, m, d }) of a Hijri date under the same correction, or null when
// that month has no such day (a 30th in a month of 29).
export function fromHijri(hy, hm, hd, adjust = 0) {
  const jd = Math.floor((11 * hy + 3) / 30) + 354 * hy + 30 * hm - Math.floor((hm - 1) / 2) + hd + 1948440 - 385;
  const guess = Date.UTC(2000, 0, 1) + (jd - 2451545) * 86400000;
  for (const off of [0, -1, 1, -2, 2, -3, 3, -4, 4]) {
    const t = new Date(guess + off * 86400000);
    const day = { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
    const h = hijri(day, adjust);
    if (h.year === hy && h.month === hm && h.day === hd) return day;
  }
  return null;
}

// 29 or 30: the length of a Hijri month.
export const hijriMonthLength = (hy, hm, adjust = 0) => (fromHijri(hy, hm, 30, adjust) ? 30 : 29);
