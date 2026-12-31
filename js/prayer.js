// Prayer times computed on the device from the sun's position (the method used by
// praytimes.org), so they work offline and need no server.

// The app follows the Umm al-Qura calendar alone: Fajr at the sun 18.5° below the horizon, Isha an
// hour and a half after Maghrib (two hours in Ramadan), Asr when a thing's shadow equals its length.
export const METHODS = {
  umm_al_qura: { name: 'تقويم أم القرى', fajr: 18.5, ishaMinutes: 90, ramadanIshaMinutes: 120 },
};

export const PRAYER_NAMES = {
  fajr: 'الفجر',
  sunrise: 'الشروق',
  duha: 'الضحى',
  duhaEnd: 'نهاية الضحى',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
  midnight: 'منتصف الليل',
  firstThird: 'ثلث الليل الأول',
  lastThird: 'الثلث الأخير',
  yellow: 'مصير ظل الشيء مثليه',
  shafaq: 'غياب الشفق',
};

// Duha: minutes after sunrise, and minutes before Dhuhr.
export const DUHA_START = 20;
export const DUHA_END = 15;

// Times for one day as decimal hours in the location's time zone.
// opts: { fajr, isha | ishaMinutes, asr (1 = majority, 2 = Hanafi) }
export function solarTimes(year, month, day, lat, lng, tz, opts) {
  const R = Math.PI / 180;
  const sin = (d) => Math.sin(d * R);
  const cos = (d) => Math.cos(d * R);
  const tan = (d) => Math.tan(d * R);
  const asin = (x) => Math.asin(x) / R;
  const acos = (x) => Math.acos(x) / R;
  const atan2 = (y, x) => Math.atan2(y, x) / R;
  const acot = (x) => Math.atan(1 / x) / R;
  const fixAngle = (a) => a - 360 * Math.floor(a / 360);
  const fixHour = (h) => h - 24 * Math.floor(h / 24);
  const diff = (a, b) => fixHour(b - a);

  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  const jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
  const jDate = jd - lng / (15 * 24);

  const sun = (t) => {
    const D = jDate + t - 2451545.0;
    const g = fixAngle(357.529 + 0.98560028 * D);
    const q = fixAngle(280.459 + 0.98564736 * D);
    const L = fixAngle(q + 1.915 * sin(g) + 0.02 * sin(2 * g));
    const e = 23.439 - 0.00000036 * D;
    const ra = atan2(cos(e) * sin(L), cos(L)) / 15;
    return { decl: asin(sin(e) * sin(L)), eqt: q / 15 - fixHour(ra) };
  };
  const midDay = (t) => fixHour(12 - sun(t).eqt);
  const angleTime = (angle, t, before) => {
    const decl = sun(t).decl;
    const T = acos((-sin(angle) - sin(decl) * sin(lat)) / (cos(decl) * cos(lat))) / 15;
    return midDay(t) + (before ? -T : T);
  };
  const asrTime = (factor, t) => {
    const decl = sun(t).decl;
    return angleTime(-acot(factor + tan(Math.abs(lat - decl))), t);
  };

  // Each time is computed twice: first at a rough guess of its hour, then again at the hour found,
  // since the sun's declination and the equation of time move during the day (as praytimes.org does).
  const at = (g, k, d) => (isNaN(g?.[k]) ? d : g[k]) / 24;
  const pass = (g) => ({
    fajr: angleTime(opts.fajr, at(g, 'fajr', 5), true),
    sunrise: angleTime(0.833, at(g, 'sunrise', 6), true),
    dhuhr: midDay(at(g, 'dhuhr', 12)),
    asr: asrTime(opts.asr || 1, at(g, 'asr', 13)),
    maghrib: angleTime(0.833, at(g, 'maghrib', 18)),
    isha: opts.ishaMinutes ? 0 : angleTime(opts.isha, at(g, 'isha', 18)),
    // The ends of Asr's chosen time and of Maghrib's: the shadow twice the thing's length (the
    // second day of Jibril's prayers), and the red twilight gone (the sun about 17° down).
    yellow: asrTime(2, at(g, 'yellow', 14)),
    shafaq: angleTime(17, at(g, 'shafaq', 18)),
  });
  const t = pass(pass(null));
  // Near the poles, on days when the sun does not rise or does not set, every time is taken from
  // latitude 45 (قرار المجمع الفقهي الإسلامي، الدورة التاسعة، القرار السادس).
  if ((isNaN(t.sunrise) || isNaN(t.maghrib) || isNaN(t.asr)) && Math.abs(lat) > 45) return solarTimes(year, month, day, Math.sign(lat) * 45, lng, tz, opts);
  for (const k in t) t[k] += tz - lng / 15;
  if (opts.ishaMinutes) t.isha = t.maghrib + opts.ishaMinutes / 60;

  // Far from the equator the sun may not sink to the Fajr/Isha angle; cap those
  // times at a share of the night proportional to the angle ("angle-based").
  const night = diff(t.maghrib, t.sunrise);
  const fajrPart = (opts.fajr / 60) * night;
  if (isNaN(t.fajr) || diff(t.fajr, t.sunrise) > fajrPart) t.fajr = t.sunrise - fajrPart;
  if (!opts.ishaMinutes) {
    const ishaPart = (opts.isha / 60) * night;
    if (isNaN(t.isha) || diff(t.maghrib, t.isha) > ishaPart) t.isha = t.maghrib + ishaPart;
  }
  if (isNaN(t.shafaq) || diff(t.maghrib, t.shafaq) > (17 / 60) * night) t.shafaq = t.maghrib + (17 / 60) * night;

  // The night runs from Maghrib to the next Fajr.
  const nightLen = diff(t.maghrib, t.fajr);
  t.midnight = t.maghrib + nightLen / 2;
  t.firstThird = t.maghrib + nightLen / 3;
  t.lastThird = t.maghrib + (nightLen * 2) / 3;
  return t;
}

// Hours ahead of UTC for an IANA zone (e.g. "Asia/Riyadh") at a moment; null = this device.
const zones = new Map(); // a formatter for each zone asked for: making one is far slower than using it
function zone(tzName) {
  let f = zones.get(tzName);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tzName,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    });
    zones.set(tzName, f);
  }
  return f;
}
export function tzOffset(tzName, date) {
  if (!tzName) return -date.getTimezoneOffset() / 60;
  try {
    const parts = zone(tzName).formatToParts(date);
    const get = (type) => Number(parts.find((p) => p.type === type).value);
    const asUTC = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'));
    return Math.round((asUTC - Math.floor(date.getTime() / 60000) * 60000) / 900000) / 4;
  } catch (e) {
    return -date.getTimezoneOffset() / 60;
  }
}

// The calendar date at a location ({ y, m, d }), which may differ from the device's.
export function dateAt(tzName, date = new Date()) {
  const shifted = new Date(date.getTime() + tzOffset(tzName, date) * 3600000);
  return { y: shifted.getUTCFullYear(), m: shifted.getUTCMonth() + 1, d: shifted.getUTCDate() };
}

export function addDays({ y, m, d }, n) {
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

export const dayKey = ({ y, m, d }) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

// The days from one date to another.
export const daysBetween = (a, b) => Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86400000);

// Full day of times for the app: every entry has `hours` (for display in the
// location's time) and `at` (an exact moment, for countdowns).
const ROUND_UP = new Set(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'lastThird']);
const ROUND_DOWN = new Set(['sunrise', 'yellow', 'shafaq', 'midnight', 'firstThird']);

export function dayTimes(day, settings, isRamadan = false) {
  const { location, offsets = {} } = settings;
  const m = METHODS.umm_al_qura;
  const asr = 1; // the shadow equal to the thing, as Umm al-Qura
  const noonUTC = new Date(Date.UTC(day.y, day.m - 1, day.d, 12));
  const tz = tzOffset(location.tz, noonUTC);
  const opts = {
    fajr: m.fajr,
    isha: m.isha,
    ishaMinutes: isRamadan && m.ramadanIshaMinutes ? m.ramadanIshaMinutes : m.ishaMinutes,
    asr,
  };
  const raw = solarTimes(day.y, day.m, day.d, location.lat, location.lng, tz, opts);
  const base = Date.UTC(day.y, day.m - 1, day.d);
  const out = {};
  for (const k of Object.keys(raw)) {
    // To the minute, after any manual correction, as the Umm al-Qura tables do: a prayer's time (and
    // the night's last third) is never shown before it has come (rounded up), sunrise and the end of
    // a time (the shadow twice the length, the twilight, the middle and the first third of the night) never after it.
    // Isha a fixed time after Maghrib moves with Maghrib's correction too.
    const follow = k === 'isha' && opts.ishaMinutes ? offsets.maghrib || 0 : 0;
    const exact = raw[k] * 60 + (offsets[k] || 0) + follow;
    const minutes = ROUND_UP.has(k) ? Math.ceil(exact - 1e-6) : ROUND_DOWN.has(k) ? Math.floor(exact + 1e-6) : Math.round(exact);
    out[k] = { key: k, name: PRAYER_NAMES[k], hours: minutes / 60, at: base + (minutes - tz * 60) * 60000 };
  }
  // Duha begins once the sun has risen about a spear's length, 20 minutes after sunrise, and
  // ends 15 minutes before Dhuhr, ahead of the sun's zenith (a time when prayer is forbidden).
  const shift = (t, min) => ({ hours: t.hours + min / 60, at: t.at + min * 60000 });
  out.duha = { key: 'duha', name: PRAYER_NAMES.duha, ...shift(out.sunrise, DUHA_START) };
  out.duhaEnd = { key: 'duhaEnd', name: PRAYER_NAMES.duhaEnd, ...shift(out.dhuhr, -DUHA_END) };
  return out;
}
