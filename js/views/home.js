// Home: Hijri and Gregorian dates, the next moment (a prayer, sunrise, Duha, midnight, the
// last third) with a countdown, the adhan and iqama line, and the day's times.

import { CATEGORY_BY_ID, DAILY } from '../adhkar-data.js';
import { wirdDone } from './adhkar.js';
import { ADVICE, AYAT, HADITH } from '../daily-data.js';
import { clock, clockText, countdown, counted, GREG_MONTHS, HIJRI_MONTHS, hijri, hijriText, lengthText, minutesText, num, weekday } from '../dates.js';
import { icon, PRAYER_ICONS } from '../icons.js';
import { addDays, dayKey, dayTimes, DUHA_END, DUHA_START } from '../prayer.js';
import { weekStrip } from './calendar.js';
import { firstKhatma, save, state } from '../store.js';
import { hoursAt, today } from '../today.js';
import { juzOf, khatmaInfo } from '../khatma.js';
import { $, copyText, esc, haptic, shareText } from '../ui.js';
import { dayScore } from './worship.js';
import { jumuahCard, jumuahKey } from './day.js';
import { jumuahSoon } from '../jumuah.js';
import { endLabel, endNow } from '../ends.js';
import { DAY, khuffNow, momentText } from '../khuff.js';
import { ramadanLeft, ramadanNow, ramadanPart, ramadanTitle } from '../ramadan.js';
import { ordered } from '../order.js';

// The home's sections, in the order the user can change (settings → «الترتيب والتخصيص»).
export const SECTIONS = [
  ['now', 'الوقت الآن', 'f-clock'],
  ['wudu', 'الوضوء', 'f-drop'],
  ['shortcuts', 'الاختصارات', 'f-toolbox'],
  ['khatma', 'ختمتي', 'f-book_open'],
  ['prayers', 'مواقيت الصلاة', 'm-dhuhr'],
  ['worship', 'متابعة العبادات', 'f-checkmark_circle'],
  ['week', 'التقويم', 'f-calendar'],
  ['moments', 'الشروق ومنتصف الليل', 'm-sunrise'],
  ['today', 'زاد اليوم', 'f-book_star'],
];
const nowClock = () => {
  const c = hoursAt();
  return clockText(c.h + c.m / 60, state.settings.clock24);
};

// The shortcuts, each with its icon.
export const QUICK = [
  ['#/adhkar/morning', 'أذكار الصباح', 'm-sunrise'],
  ['#/adhkar/evening', 'أذكار المساء', 'm-maghrib'],
  ['#/tasbeeh', 'السبحة', 'f-beads'],
  ['#/mine', 'دفتري', 'f-notebook'],
  ['#/ruqyah', 'الرقية', 'f-shield_checkmark'],
  ['#/karb', 'أدعية الكرب', 'f-person_heart'],
  ['#/breathe', 'التنفّس', 'f-breath'],
  ['#/baqarah', 'البقرة للرقية', 'f-book_star'],
  ['#/khatma', 'الختمات', 'f-book_open'],
  ['#/calendar', 'التقويم', 'f-calendar'],
  ['#/rawatib', 'النوافل', 'f-ribbon_star'],
  ['#/audio', 'الصوتيات', 'f-headphones'],
  ['#/tools', 'الأدوات', 'f-toolbox'],
  ['#/counter', 'العدّاد', 'f-number_symbol_square'],
  ['#/prayers', 'المواقيت', 'f-mosque'],
  ['#/ends', 'خروج الوقت', 'f-clock_alarm'],
];

// The day and the months as a calligrapher writes them: vowelled, the day drawn out.
// The font gives ة the small hamza Persian writes over it, so it is a ه here under two dots drawn in CSS (.teh).
const TEH = 'ه<i class="teh"></i>';
const TEH_ALONE = 'ه<i class="teh alone"></i>';
const DAY_HAND = ['الأَحَـــد', 'الاثْنَـــيْن', 'الثُّلَاثَـــاء', 'الأَرْبِعَـــاء', 'الخَمِيـــس', `الجُمُعَـــ${TEH}`, 'السَّبْـــت'];
const HIJRI_HAND = ['مُحَرَّم', 'صَفَر', 'رَبِيعٌ الأَوَّل', 'رَبِيعٌ الآخِر', 'جُمَادَىٰ الأُولَىٰ', `جُمَادَىٰ الآخِرَ${TEH_ALONE}`, 'رَجَب', 'شَعْبَان', 'رَمَضَان', 'شَوَّال', `ذُو القَعْدَ${TEH_ALONE}`, `ذُو الحِجَّ${TEH}`];
const GREG_HAND = ['يَنَايِـر', 'فِبرَايِـر', 'مَـارِس', 'أَبرِيـل', 'مَـايُو', 'يُونيُـو', 'يُوليُـو', 'أَغُسطُـس', 'سِبتَمبَـر', 'أُكتُوبَـر', 'نُوفَمبَـر', 'دِيسَمبَـر'];

let cardAt = 0; // the card «زاد اليوم» is at, kept when the screen is drawn again
let dayOffset = 0; // the day shown in the times card: 0 today, -1 yesterday, 1 tomorrow…
let offsetDay = ''; // the day it was picked on: a new day shows its own times

// The four moments shown under the prayers, in the order of the day.
const MOMENTS = ['sunrise', 'duha', 'midnight', 'lastThird'];
const MOMENT_NOTE = {
  fajr: 'يدخل وقت صلاة الفجر',
  dhuhr: 'يدخل وقت صلاة الظهر',
  asr: 'يدخل وقت صلاة العصر',
  maghrib: 'تغرب الشمس، ويدخل وقت المغرب',
  isha: 'يدخل وقت صلاة العشاء',
  sunrise: 'تطلع الشمس، وينتهي وقت الفجر',
  get duha() {
    return `بعد الشروق بـ${num(DUHA_START)} دقيقة إلى قبل الظهر بـ${num(DUHA_END)} دقيقة`;
  },
  midnight: 'نصف الليل بين المغرب والفجر',
  lastThird: 'وقت نزول ربنا واستجابة الدعاء',
};

export function render(view) {
  const s = state.settings;
  const info = today();
  let slot = cardSlot();
  let cards4 = cardsAt(slot);
  if (offsetDay !== info.key) {
    offsetDay = info.key;
    dayOffset = 0;
  }

  const h = hijri(info.day, s.hijriAdjust);
  const sectionHtml = (id) =>
    ({
      now: () => `<div data-period-tile>${nowTile(info)}</div>`,
      wudu: () => `<div data-wudu-wrap>${wuduCard()}</div>`,
      shortcuts: () => `<nav class="hx-grid" aria-label="اختصارات">${ordered('home', QUICK).map(([href, label, ic]) => `<a href="${href}"><span>${icon(ic, 21)}</span><b>${label}</b></a>`).join('')}</nav>`,
      khatma: () => khatmaCard(),
      prayers: () => prayersCard(info),
      worship: () => worshipCard(info),
      week: () => `<a class="card hx-week" href="#/calendar">
      <div class="hx-head"><h2>التقويم</h2><small>${GREG_MONTHS[info.day.m - 1]} ${num(info.day.y)} · ${HIJRI_MONTHS[h.month - 1]}</small></div>
      <ul>${weekStrip(info)}</ul>
    </a>`,
      moments: () => momentsCard(info),
      today: () => `<div><h3 class="section-title small h-title">${icon('stars', 16)} زاد اليوم</h3>
  <section class="today-cards" data-cards>
    ${CARDS.map(([kind, label, ic]) => todayCard(kind, label, ic, cards4[kind].html, cards4[kind].ref)).join('')}
  </section>
  <div class="dots" data-dots>${[0, 1, 2, 3].map((i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div></div>`,
    })[id]?.() || '';
  view.innerHTML = `
  <section class="hx-hero">
    <div class="hx-top">
      <button class="hx-btn" data-nav aria-label="القائمة" aria-controls="tabs" aria-expanded="false">${icon('rows', 19)}</button>
      ${s.topClock ? `<span class="hx-clock" data-clock>${nowClock()}</span>` : ''}
    </div>
    <div class="hx-day">
      <div><h1>${DAY_HAND[new Date(Date.UTC(info.day.y, info.day.m - 1, info.day.d)).getUTCDay()]}</h1><a href="#/settings/location">${esc(s.location.name)}</a></div>
    </div>
    <div class="hx-dates">
      <span><b><em>${num(h.day)}</em> ${HIJRI_HAND[h.month - 1]}</b><small>${num(h.year)} هـ</small></span>
      <span><b><em>${num(info.day.d)}</em> ${GREG_HAND[info.day.m - 1]}</b><small>${num(info.day.y)} م</small></span>
    </div>
    <div class="hx-pill"><span><b data-next-name>${esc(info.nextPrayer.name)}</b> بعد</span><strong data-countdown>${countdown(info.nextPrayer.at - Date.now())}</strong></div>
    <div class="h-leave hx-leave" data-leave>${leaveText(info)}</div>
  </section>

  ${info.isFriday ? `<div class="banner gold">${icon('stars', 22)}<div><b>جمعة مباركة</b><span>الإكثار من الصلاة على النبي ﷺ، وتحرّي ساعة الإجابة</span></div></div>` : ''}
  ${jumuahCard(jumuahSoon(info))}
  ${ramadanCard(info)}

  <div class="hx-body">
    ${ordered('sections', SECTIONS).map(([id]) => sectionHtml(id)).join('')}
  </div>`;

  let lastTile = nowTile(info);
  let lastWudu = wuduCard();
  let lastLeave = leaveLabel(info);
  view.addEventListener('click', onClick);
  const cards = $('[data-cards]', view);
  cards?.addEventListener('scroll', () => {
    cardAt = Math.round(Math.abs(cards.scrollLeft) / cards.clientWidth);
    [...$('[data-dots]', view).children].forEach((dot, j) => dot.classList.toggle('on', cardAt === j));
  }, { passive: true });
  // Right to left: the next cards are at negative places.
  if (cards && cardAt) cards.scrollTo({ left: -cardAt * cards.clientWidth, behavior: 'instant' });
  return {
    tick() {
      const info2 = today();
      // Redraw when the day, the next moment, or the kind of time changes.
      if (info2.key !== info.key || info2.next.at !== info.next.at || info2.nextPrayer.at !== info.nextPrayer.at || info2.period.key !== info.period.key) {
        return 'rerender';
      }
      const ck = $('[data-clock]', view);
      if (ck) ck.textContent = nowClock();
      $('[data-countdown]', view).textContent = countdown(info2.nextPrayer.at - Date.now());
      // Only its countdown moves each second: the link stays the same one under the finger.
      const leave = $('[data-leave]', view);
      const end = endNow(info2);
      if (leaveLabel(info2) !== lastLeave) {
        lastLeave = leaveLabel(info2);
        leave.innerHTML = leaveText(info2);
      } else if (end) $('b', leave).textContent = countdown(end.at - Date.now());
      if (jumuahKey(jumuahSoon(info2)) !== ($('[data-jumuah]', view)?.dataset.jumuah || '')) return 'rerender';
      const rm = $('[data-ramadan]', view);
      if (rm) {
        const r = ramadanNow(info2);
        if (`${r.phase} ${r.n}` !== rm.dataset.ramadan) return 'rerender';
        $('[data-rm-left]', rm).textContent = countdown(r.to.at - Date.now());
        $('[data-rm-part]', rm).style.setProperty('--p', `${ramadanPart(r)}%`);
      }
      const w = $('[data-wudu-wrap]', view);
      if (w) {
        const w2 = wuduCard();
        if (w2 !== lastWudu) w.innerHTML = lastWudu = w2;
      }
      const p2 = nowTile(info2);
      const pt = $('[data-period-tile]', view);
      if (p2 !== lastTile && pt) pt.innerHTML = lastTile = p2;
      if (cardSlot() !== slot) {
        slot = cardSlot();
        cards4 = cardsAt(slot);
        for (const [kind] of CARDS) {
          const card = $(`.tc-${kind}`, view);
          if (!card) continue;
          const p = $('.tc-text', card);
          p.innerHTML = cards4[kind].html;
          $('.tc-foot small', card).textContent = cards4[kind].ref;
          p.classList.remove('tc-new');
          void p.offsetWidth; // start the fade again
          p.classList.add('tc-new');
        }
      }
    },
    destroy() {
      view.removeEventListener('click', onClick);
      if (location.hash && location.hash !== '#/home') dayOffset = cardAt = 0; // left for another page: it opens on today again, at the first card
    },
  };

  function onClick(e) {
    const wd = e.target.closest('[data-wudu]');
    if (wd) {
      state.wudu = { at: wd.dataset.wudu === 'on' ? Date.now() : 0 };
      save();
      haptic(wd.dataset.wudu === 'on' ? 20 : 10);
      const w = $('[data-wudu-wrap]', view);
      if (w) w.innerHTML = lastWudu = wuduCard();
      return;
    }
    const nav = e.target.closest('[data-pday]');
    if (nav) {
      dayOffset = nav.dataset.pday === '0' ? 0 : dayOffset + Number(nav.dataset.pday);
      const now = today();
      const pc = $('[data-prayers]', view);
      if (pc) pc.outerHTML = prayersCard(now);
      const mc = $('[data-moments]', view);
      if (mc) mc.outerHTML = momentsCard(now);
      return;
    }
    const act = e.target.closest('[data-card-act]');
    if (act) {
      const [kind, what] = act.dataset.cardAct.split(':');
      return what === 'copy' ? copyText(cards4[kind].text) : shareText(cards4[kind].text);
    }
  }
}

// «الوضوء»: whether you are in wudu, kept by your own tap (the app cannot know what breaks it),
// with the time since; for the first minutes, the words to say after it (Muslim, 234).
const WUDU_FRESH = 10; // minutes the words after wudu stay on the card
const WUDU_LONG = 12 * 60; // after this long, a reminder to make sure of it
function wuduSince(at) {
  const mins = Math.max(0, Math.floor((Date.now() - at) / 60000));
  const d = new Date(at);
  const when = clockText(d.getHours() + d.getMinutes() / 60, state.settings.clock24);
  return mins < 1 ? `الآن · ${when}` : `منذ ${lengthText(Date.now() - at, true)} · ${when}`;
}
function wuduCard() {
  const at = state.wudu?.at || 0;
  if (!at) {
    return `<section class="wudu">
      <span class="wd-ic">${icon('drop', 22)}</span>
      <span class="wd-text"><b>لست على وضوء</b><small>إذا توضّأت فاضغط «توضّأت»</small></span>
      <button class="wd-btn primary" data-wudu="on">توضّأت</button>${khuffRow()}</section>`;
  }
  const mins = (Date.now() - at) / 60000;
  return `<section class="wudu on ${mins > WUDU_LONG ? 'long' : ''}">
    <span class="wd-ic">${icon('drop', 22)}<i>${icon('check', 11)}</i></span>
    <span class="wd-text"><b>أنت على وضوء</b><small>${wuduSince(at)}</small></span>
    <button class="wd-btn" data-wudu="off">انتقض</button>
    ${
      mins < WUDU_FRESH
        ? `<p class="wd-note">قل: «أشهد أن لا إله إلا الله وحده لا شريك له، وأشهد أن محمداً عبده ورسوله» <small>رواه مسلم</small></p>`
        : mins > WUDU_LONG
          ? `<p class="wd-note">مضى وقت طويل؛ إن نمت أو انتقض وضوؤك فاضغط «انتقض».</p>`
          : ''
    }${khuffRow()}
  </section>`;
}

// Under it, the wiping over the khuffs (views/khuff.js): when its time ends, or that it is over (said
// for a day, then the row is quiet again).
function khuffRow() {
  const k = khuffNow();
  const row = (text, cls = '') => `<a class="wd-khuff ${cls}" href="#/khuff">${icon('f-khuff', 22)}<span>${text}</span>${icon('chevron', 15)}</a>`;
  if (!k || k.left < -DAY) return row('<b>المسح على الخفين</b>');
  if (k.over) return row('<b>انتهت مدة المسح</b><small>انزع الخفين، واغسل رجليك في وضوئك القادم</small>', 'over');
  return row(`<b>المسح إلى ${momentText(k.end)}</b><small>باقي ${lengthText(k.left)}</small><i class="rm-bar"><u style="--p:${k.part.toFixed(1)}%"></u></i>`, 'on');
}

// «رمضان»: only in the month, from the Maghrib its first night begins with to that of its last day.
function ramadanCard(info) {
  const r = ramadanNow(info);
  if (r.phase !== 'day' && r.phase !== 'night') return '';
  const h24 = state.settings.clock24;
  const chip = !r.lastTen ? '' : r.phase === 'night' && r.odd ? 'ليلة وتر من العشر الأواخر' : 'العشر الأواخر';
  return `<a class="rm-card ${r.phase}" href="#/ramadan" data-ramadan="${r.phase} ${r.n}">
    <span class="rm-card-ic">${icon('f-lantern', 38)}</span>
    <span class="rm-card-text"><b>${ramadanTitle(r, num)}</b><small>${ramadanLeft(r)}</small></span>
    <strong data-rm-left>${countdown(r.to.at - Date.now())}</strong>
    <i class="rm-bar"><u data-rm-part style="--p:${ramadanPart(r)}%"></u></i>
    <span class="rm-card-foot"><span>الفجر <b>${clockText(r.fast.fajr.hours, h24)}</b></span>${chip ? `<em>${chip}</em>` : ''}<span>المغرب <b>${clockText(r.fast.maghrib.hours, h24)}</b></span></span>
  </a>`;
}

// The time now (wide: its name, or around a prayer its adhan and iqama; it opens the day's deeds), then two squares: the
// adhkar of this time, and the moment coming.
function nowTile(info) {
  const a = info.adhan;
  let wide;
  if (a) {
    const since = a.since === 0 ? `حان الآن أذان ${esc(a.name)}` : `مضى على أذان ${esc(a.name)} ${counted(a.since, 'دقيقة', 'دقيقتان', 'دقائق', 'دقيقة')}`;
    const iq = a.iqamaIn === null ? '' : a.iqamaIn > 0 ? `الإقامة بعد ${minutesText(a.iqamaIn)}` : a.iqamaIn === 0 ? 'حان وقت الإقامة' : `أُقيمت الصلاة منذ ${minutesText(-a.iqamaIn)}`;
    wide = `<a class="hx-now" href="#/day"><span class="hx-now-ic">${icon('mosque', 24)}</span><span class="hx-now-text"><b>${since}</b>${iq ? `<small>${iq}</small>` : ''}</span>${icon('chevron', 17, 'muted')}</a>`;
  } else {
    const p = info.period;
    wide = `<a class="hx-now" href="#/day"><span class="hx-now-ic">${icon(PERIOD_ICONS[p.key] || 'stars', 24)}</span>
      <span class="hx-now-text"><b>${esc(p.title)} <em>· الآن</em></b><small>${esc(p.sub)}</small></span>${icon('chevron', 17, 'muted')}</a>`;
  }
  const now = Date.now();
  const t = info.times;
  const id = now >= t.fajr.at && now < t.asr.at ? 'morning' : now >= t.asr.at && now < t.isha.at ? 'evening' : 'sleep';
  const cat = CATEGORY_BY_ID[id];
  const done = wirdDone(cat);
  const all = cat.items.length;
  const fin = done === all;
  const n = info.next;
  // «الآن» only within the time written under it: from sunrise to Asr the morning's adhkar still show, without it.
  const inTime = id === 'morning' ? now < t.sunrise.at : id === 'evening' ? now < t.maghrib.at : true;
  return `${wide}
    <div class="hx-sq2">
      <a class="hx-sq" href="#/adhkar/${id}">
        <span class="hx-sq-top">${icon(fin ? 'check' : cat.icon, 24)}<small>${fin ? 'تمّت' : inTime ? 'الآن' : ''}</small></span>
        <b>${esc(cat.title)}</b><small>${fin ? 'تقبّل الله منك' : done ? `قرأت ${num(done)} من ${num(all)}` : esc(cat.subtitle)}</small></a>
      <div class="hx-sq">
        <span class="hx-sq-top">${icon(PRAYER_ICONS[n.key] || 'clock', 24)}<small><b>${clockText(n.hours, state.settings.clock24)}</b> قريباً</small></span>
        <b>${esc(n.name)}</b><small>${esc(MOMENT_NOTE[n.key] || '')}</small></div>
    </div>`;
}

// When the time of the prayer now in its time runs out: Fajr at sunrise, Dhuhr at Asr, Asr at
// sunset, Maghrib at Isha, and Isha at the middle of the night (its chosen time).
function leaveText(info) {
  const now = Date.now();
  const e = endNow(info, now);
  if (!e) return '';
  return `<a href="#/ends">${icon('clock', 15)} ${esc(endLabel(e))}</a><b>${countdown(e.at - now)}</b>`;
}

// What it says, to see when it changes.
const leaveLabel = (info) => {
  const e = endNow(info);
  return e ? endLabel(e) : '';
};

const PERIOD_ICONS = { fajr: 'm-fajr', asr: 'm-asr', sunrise: 'm-sunrise', duha: 'm-duha', zawal: 'm-dhuhr', day: 'm-dhuhr', night: 'm-isha', midnight: 'm-midnight', qiyam: 'm-lastThird' };

// The day shown in the two time cards: today, or another day picked with the arrows.
function shownDay(info) {
  const s = state.settings;
  if (!dayOffset) return info;
  const day = addDays(info.day, dayOffset);
  return { day, times: dayTimes(day, s, hijri(day, s.hijriAdjust).month === 9), next: {}, other: true };
}

// The prayers of the day (and sunrise), each with its iqama; the arrows move to another day.
function prayersCard(info) {
  const s = state.settings;
  const shown = shownDay(info);
  const d = shown.day;
  const now = Date.now();
  const label = dayOffset === 0 ? 'اليوم' : dayOffset === 1 ? 'غداً' : dayOffset === -1 ? 'أمس' : weekday(d);
  const tiles = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].map((key) => {
    const t = shown.times[key];
    const c = clock(t.hours, s.clock24);
    const isNext = !shown.other && info.nextPrayer.at === t.at;
    const isNow = !shown.other && info.lastPrayer.at === t.at;
    const wait = s.iqama?.[key];
    const sub = key === 'sunrise' ? `الإشراق: ${clockText(shown.times.duha.hours, s.clock24)}` : wait ? `الإقامة: ${clockText(t.hours + wait / 60, s.clock24)}` : '';
    return `<li class="hx-pr ${isNext ? 'next' : ''} ${isNow ? 'now' : ''} ${!shown.other && t.at <= now && !isNow ? 'passed' : ''}">
      ${icon(PRAYER_ICONS[key], 20)}<b>${t.name}</b><strong>${c.time}<small>${c.period}</small></strong>${sub ? `<span>${sub}</span>` : ''}</li>`;
  }).join('');
  return `<section class="card hx-times" data-prayers>
    <div class="hx-head"><h2><a href="#/prayers">مواقيت الصلاة ${icon('chevron', 16)}</a></h2><a class="link" href="#/settings/method">أم القرى</a></div>
    <div class="pday">
      <button class="icon-btn ghost sm flip" data-pday="-1" aria-label="اليوم السابق">${icon('chevron', 20)}</button>
      <button class="pday-label ${dayOffset ? 'other' : ''}" data-pday="0"><b>${label}</b><small>${weekday(d)}، ${num(d.d)} ${GREG_MONTHS[d.m - 1]} • ${hijriText(d, s.hijriAdjust)}</small></button>
      <button class="icon-btn ghost sm" data-pday="1" aria-label="اليوم التالي">${icon('chevron', 20)}</button>
    </div>
    <ul class="hx-prayers">${tiles}</ul>
  </section>`;
}

// Sunrise, Duha, the middle of the night and its last third, for the same day.
function momentsCard(info) {
  const h24 = state.settings.clock24;
  const shown = shownDay(info);
  const now = Date.now();
  // Before Fajr the night still running is yesterday's: its middle and its last third.
  const early = !shown.other && now < info.times.fajr.at;
  const tiles = MOMENTS.map((key) => {
    const t = (early && (key === 'midnight' || key === 'lastThird') ? info.yesterday : shown.times)[key];
    const c = clock(t.hours, h24);
    const isNext = !shown.other && info.next.key === key && info.next.at === t.at;
    const ends = key === 'duha' ? shown.times.duhaEnd.at : t.at;
    const passed = !shown.other && ends <= now && !isNext && (key === 'sunrise' || key === 'duha');
    const sub = key === 'duha' ? `إلى ${clockText(shown.times.duhaEnd.hours, h24)}، قبل الظهر بـ${num(DUHA_END)} دقيقة` : MOMENT_NOTE[key];
    return `<li class="h-tile ${isNext ? 'next' : ''} ${passed ? 'passed' : ''}">
      <span class="h-tile-head">${icon(PRAYER_ICONS[key] || 'sun', 18)}<b>${t.name}</b>${isNext ? '<em>القادم</em>' : ''}</span>
      <span class="h-tile-time">${c.time}<small>${c.period}</small></span>
      <small class="h-tile-note">${sub}</small>
    </li>`;
  }).join('');
  return `<section class="card h-times" data-moments>
    <div class="card-head"><h2>${icon('clock', 18)} أوقات النهار والليل</h2>${dayOffset ? `<small class="muted">${weekday(shown.day)}</small>` : ''}</div>
    <ul class="h-tiles">${tiles}</ul>
  </section>`;
}

// Where the khatma has reached, as a dark card.
function khatmaCard() {
  const k = firstKhatma();
  if (!k) {
    return `<a class="hx-dark" href="#/khatma">
      <div class="hx-dark-head">${icon('quran', 22)}<h2>الختمة</h2></div>
      <div class="hx-dark-tile"><small>ورد يومي من القرآن</small><b>ابدأ ختمة جديدة</b></div></a>`;
  }
  const i = khatmaInfo(k);
  const pct = Math.round((i.read / i.total) * 100);
  return `<a class="hx-dark" href="#/khatma">
    <div class="hx-dark-head">${icon('quran', 22)}<h2>${esc(k.name)}</h2></div>
    <div class="hx-dark-tile"><small>${i.done ? 'أتممت الختمة' : `ورد اليوم · الجزء ${num(juzOf(i.pos))}`}</small><b>${i.done ? 'تقبّل الله منك' : i.pos === i.wirdTo ? `صفحة ${num(i.pos)}` : `من صفحة ${num(i.pos)} إلى ${num(i.wirdTo)}`}</b></div>
    <div class="hx-dark-bar"><span>${num(i.read)} / ${num(i.total)}</span><i style="--p:${pct}%"></i></div></a>`;
}

// Today's follow-up and the average of the last seven days, as a dark card.
function worshipCard(info) {
  const sc = dayScore(info.key);
  let sum = 0;
  for (let i = 0; i < 7; i++) sum += dayScore(dayKey(addDays(info.day, -i))).fraction;
  const pct = (f) => `${num(Math.round(f * 100))}٪`;
  return `<a class="hx-dark hx-score" href="#/worship">
    <div class="hx-score-row">
      <span><small>إنجاز اليوم</small><b>${pct(sc.fraction)}</b></span>
      <span><small>معدل آخر سبعة أيام</small><b>${pct(sum / 7)}</b></span>
      <i class="hx-score-go">${icon('chevron', 20)}</i>
    </div>
    <small class="hx-score-sub">متابعة · ${num(sc.done)} من ${num(sc.total)} اليوم</small>
    <div class="hx-dark-bar"><i style="--p:${Math.round(sc.fraction * 100)}%"></i></div></a>`;
}

// «زاد اليوم»: four cards that move on every three minutes.
export const CARDS = [
  ['ayah', 'آية', 'quran'],
  ['hadith', 'حديث', 'quote'],
  ['advice', 'نصيحة', 'heart'],
  ['dhikr', 'ذكر', 'beads'],
];
const CARD_MS = 3 * 60 * 1000;
const cardSlot = () => Math.floor(Date.now() / CARD_MS);

const cardVerse = (text) => `<span class="hafs ayah"><span class="ayah-br">﴿</span>${esc(text)}<span class="ayah-br">﴾</span></span>`;
// The entry `i` of a card's list: its content, its source line, and the text to copy or share.
const ENTRY = {
  ayah(i) {
    const [text, , ref] = AYAT[i];
    return { html: cardVerse(text), ref, text: `﴿${text}﴾ [${ref}]` };
  },
  hadith(i) {
    const [text, ref] = HADITH[i];
    // Only the Prophet's own words take «قال رسول الله ﷺ»; the others name their speaker.
    return { html: esc(text), ref, text: `${text.startsWith('«') ? 'قال رسول الله ﷺ: ' : ''}${text} ${ref}` };
  },
  advice: (i) => ({ html: esc(ADVICE[i]), ref: '', text: ADVICE[i] }),
  dhikr(i) {
    const { quran, text, note } = DAILY[i];
    const [ref, ...extra] = note.split(' — ');
    return { html: quran ? cardVerse(text) : esc(text), ref: note, text: quran ? [`﴿${text}﴾ [${ref}]`, ...extra].join(' — ') : `${text} — ${note}` };
  },
};
export const cardEntry = (kind, i) => ENTRY[kind](i);

// The four of a slot. Each list moves on by one, so everyone sees the same ones at the same moment.
const cardsAt = (slot) => ({
  ayah: ENTRY.ayah(slot % AYAT.length),
  hadith: ENTRY.hadith((slot + 7) % HADITH.length),
  advice: ENTRY.advice((slot + 13) % ADVICE.length),
  dhikr: ENTRY.dhikr(slot % DAILY.length),
});

function todayCard(kind, label, ic, html, ref) {
  return `<article class="today-card tc-${kind}">
    <div class="tc-head">${icon(ic, 17)}<span>${label}</span></div>
    <p class="tc-text">${html}</p>
    <div class="tc-foot">
      <small>${esc(ref)}</small>
      <div>
        <button class="icon-btn ghost sm" data-card-act="${kind}:copy" aria-label="نسخ">${icon('copy', 18)}</button>
        <button class="icon-btn ghost sm" data-card-act="${kind}:share" aria-label="مشاركة">${icon('share', 18)}</button>
      </div>
    </div>
  </article>`;
}

