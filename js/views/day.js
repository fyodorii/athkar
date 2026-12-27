// «أعمال اليوم والليلة»: the prayers beside the five, the adhkar and the forbidden times, in the order of the
// day with the hours of each at the location, and those of now marked. «ساعات الجمعة»: its five hours.
// The texts are in js/day-data.js.

import { CATEGORY_BY_ID } from '../adhkar-data.js';
import { clock, clockText, daysText, gregText, hijriText, lengthText, num } from '../dates.js';
import { DEEDS, JUMUAH_HADITH, JUMUAH_RECKONING } from '../day-data.js';
import { icon } from '../icons.js';
import { jumuahDay } from '../jumuah.js';
import { DUHA_END, DUHA_START, PRAYER_NAMES } from '../prayer.js';
import { dua, duaTap, quote, QUOTES_NOTE, source } from '../quotes.js';
import { state } from '../store.js';
import { today } from '../today.js';
import { $, esc, haptic, pageHeader, showAt } from '../ui.js';
import { wirdDone } from './adhkar.js';

const T = (x) => `<span class="t">${clockText(x.hours, state.settings.clock24)}</span>`;

// ---- The day ----

const PARTS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
// How long after the adhan its prayer is taken to be prayed, when no iqama is set for it.
const PRAYED = 20;

// The deeds of the day, each with `when` (in words), `clock` (its hours) and `from`–`to` (it is now between them).
function deeds(info = today()) {
  const t = info.times;
  // Before Fajr the night still running is yesterday's.
  const early = Date.now() < t.fajr.at;
  const [isha, dawn, night] = early ? [info.yesterday.isha, t.fajr, info.yesterday] : [t.isha, info.tomorrow.fajr, t];
  const prayed = (p) => p.at + (state.settings.iqama?.[p.key] || PRAYED) * 60000;
  const range = (a, b) => `${T(a)} – ${T(b)}`;
  const until = (x) => `حتى ${T(x)}`;
  const between = (a, b) => ({ clock: range(a, b), from: a.at, to: b.at });
  const before = (k) => ({ when: `قبل صلاة ${PRAYER_NAMES[k]}`, clock: `الأذان ${T(t[k])}`, from: t[k].at, to: prayed(t[k]) });
  const after = (k, end) => ({ when: `بعد صلاة ${PRAYER_NAMES[k]}`, clock: until(end), from: prayed(t[k]), to: end.at });
  const inNight = { from: prayed(isha), to: dawn.at };
  // Far to the north in summer Isha comes after the middle of the night: then until Fajr.
  const half = night.midnight.at > prayed(isha) ? night.midnight : dawn;
  const TIMES = {
    fajr2: before('fajr'),
    morning: after('fajr', t.sunrise),
    nahy1: { ...after('fajr', t.duha), when: `بعد صلاة الفجر إلى بعد الشروق بـ${num(DUHA_START)} دقيقة` },
    duha: { when: `بعد الشروق بـ${num(DUHA_START)} دقيقة إلى قبل الظهر بـ${num(DUHA_END)} دقيقة`, ...between(t.duha, t.duhaEnd) },
    early: { when: 'من طلوع الشمس إلى خروج الإمام', ...between(t.sunrise, t.dhuhr) },
    nahy2: { when: `قبل الظهر بـ${num(DUHA_END)} دقيقة إلى دخول وقت الظهر`, ...between(t.duhaEnd, t.dhuhr) },
    dhuhr4: before('dhuhr'),
    dhuhr2: after('dhuhr', t.asr),
    jumuah4: { ...after('dhuhr', t.asr), when: 'بعد صلاة الجمعة' },
    asr4: before('asr'),
    evening: after('asr', t.maghrib),
    nahy3: { ...after('asr', t.maghrib), when: 'بعد صلاة العصر إلى غروب الشمس' },
    maghrib2: after('maghrib', t.isha),
    isha2: { when: 'بعد صلاة العشاء', clock: until(half), from: inNight.from, to: half.at },
    sleep: { when: 'قبل النوم', clock: '', ...inNight },
    qiyam: { when: 'بعد صلاة العشاء إلى الفجر', clock: `الثلث الأخير ${T(night.lastThird)}`, ...inNight },
    witr: { when: 'بعد صلاة العشاء إلى الفجر', clock: until(dawn), ...inNight },
  };
  const friday = info.weekday === 5;
  return DEEDS.filter((d) => d.friday === undefined || d.friday === friday).map((d) => ({ ...d, ...TIMES[d.id] }));
}

const isNow = (d, now = Date.now()) => now >= d.from && now < d.to;

// The words of a card: of the hadith of the twelve rak'at, its own part stands out.
const words = (d) => (d.q.parts ? d.q.parts.map(([id, text]) => (id === d.id ? `<mark>${esc(text)}</mark>` : esc(text))).join('') : esc(d.q.text));

function progress(d) {
  const cat = d.href?.startsWith('#/adhkar/') && CATEGORY_BY_ID[d.id];
  const done = cat ? wirdDone(cat) : 0;
  if (!done) return '';
  return done === cat.items.length ? `<span class="dd-done">${icon('check', 13)} تمّت</span>` : `<span class="dd-done">قرأت ${num(done)} من ${num(cat.items.length)}</span>`;
}

function card(d) {
  const on = isNow(d);
  const head = `<span class="dd-ic">${icon(d.icon, 26)}</span>
    <span class="dd-name"><b>${esc(d.title)}</b><small>${esc(d.when)}</small></span>
    ${on ? '<span class="dd-now">الآن</span>' : ''}${d.href ? icon('chevron', 17, 'muted') : ''}`;
  return `<article class="card dd tone-${d.tone} ${on ? 'on' : ''}" data-deed="${d.id}">
    ${d.href ? `<a class="dd-head" href="${d.href}">${head}</a>` : `<div class="dd-head">${head}</div>`}
    ${d.clock || progress(d) ? `<p class="dd-clock">${d.clock ? `<span>${icon('clock', 14)} <span>${d.clock}</span></span>` : ''}${progress(d)}</p>` : ''}
    <figure class="q"><blockquote>${words(d)}</blockquote><figcaption>${source(d.q)}</figcaption></figure>
    ${d.q.note ? `<p class="dd-note">${esc(d.q.note)}</p>` : ''}
  </article>`;
}

// What is now (each word leads to its card), and what is next with the time left to it.
function status(info, list) {
  const now = Date.now();
  const on = list.filter((d) => isNow(d, now));
  const next = list.filter((d) => d.from > now).sort((a, b) => a.from - b.from)[0];
  const [name, at] = next ? [next.title, next.from] : [DEEDS[0].title, info.tomorrow.fajr.at];
  const a = info.adhan;
  const what = on.length
    ? on.map((d) => `<button class="dd-chip tone-${d.tone}" data-go="${d.id}">${icon(d.icon, 18)} ${esc(d.title)}</button>`).join('')
    : `<b>${a && now < info.lastPrayer.at + (state.settings.iqama?.[a.key] || PRAYED) * 60000 ? `وقت صلاة ${esc(a.key === 'dhuhr' && info.weekday === 5 ? 'الجمعة' : a.name)}` : 'وقت مفتوح للذكر والدعاء'}</b>`;
  return `<div class="dd-status"><span class="pill ok">الآن</span><div class="dd-chips">${what}</div></div>
    <p class="dd-next">${icon('clock', 15)} <span>القادم: <b>${esc(name)}</b> بعد ${lengthText(Math.max(60000, at - now), true)}</span></p>`;
}

export function render(view) {
  view.innerHTML = `
    ${pageHeader('أعمال اليوم والليلة', { back: '#/tools', sub: 'السنن والأذكار مرتّبة على ساعات يومك في موقعك' })}
    <section class="card dd-top" data-part></section>
    ${PARTS.map(() => '<div data-part></div>').join('')}
    ${QUOTES_NOTE}`;
  const draw = parts(view, () => {
    const info = today();
    const list = deeds(info);
    const friday = info.weekday === 5;
    const part = (k) => {
      const name = k === 'dhuhr' && friday ? 'الجمعة' : k === 'fajr' ? 'الفجر والضحى' : k === 'isha' ? 'العشاء والليل' : PRAYER_NAMES[k];
      return `<h3 class="section-title small dd-title">${icon(`m-${k}`, 20)} ${name}<small>${T(info.times[k])}</small></h3>
        <section class="dd-list">${list.filter((d) => d.part === k).map(card).join('')}</section>`;
    };
    return [status(info, list), ...PARTS.map(part)];
  });
  view.onclick = (e) => {
    const go = e.target.closest('[data-go]');
    if (!go) return;
    haptic();
    showAt($(`[data-deed="${go.dataset.go}"]`, view));
  };
  return { tick: everyMinute(draw) };
}

// Fills the page's `data-part` boxes, and again only those that changed: a text being selected in another stays so.
function parts(view, html) {
  const boxes = [...view.querySelectorAll('[data-part]')];
  const last = [];
  const draw = () => html().forEach((h, i) => h !== last[i] && (boxes[i].innerHTML = last[i] = h));
  draw();
  return draw;
}

// Draws again as the minute changes.
function everyMinute(draw) {
  let minute = Math.floor(Date.now() / 60000);
  return () => {
    const m = Math.floor(Date.now() / 60000);
    if (m === minute) return;
    minute = m;
    draw();
  };
}

// ---- Friday's hours ----

const hourName = (h) => `الساعة ${h.name}`;

// Its card on the home (js/views/home.js), from Friday's own evening until the imam comes.
export const jumuahKey = (j) => (j ? `${j.left} ${j.now?.n || 0}` : '');
export function jumuahCard(j) {
  if (!j) return '';
  const line = j.now
    ? `أنت في ${hourName(j.now)}، ومن راح فيها فكأنما قرّب ${j.now.like}`
    : `${j.left ? 'غداً الجمعة' : 'اليوم الجمعة'}، والساعة الأولى من طلوع الشمس`;
  return `<a class="card jm-card" href="#/jumuah" data-jumuah="${jumuahKey(j)}">
    <span class="jm-head">${icon('f-calendar_clock', 26)}<b>ساعات الجمعة</b>${icon('chevron', 17, 'muted')}</span>
    <span class="jm-cols">${j.hours.map((h) => `<span class="${h === j.now ? 'on' : ''}"><small>${h.name}</small><b class="t">${clock(h.from.hours, state.settings.clock24).time}</b></span>`).join('')}</span>
    <small class="jm-line">${line}</small>
  </a>`;
}

export function renderJumuah(view) {
  view.innerHTML = `
    ${pageHeader('ساعات الجمعة', { back: '#/tools', sub: 'متى تبدأ كل ساعة من ساعات التبكير في موقعك' })}
    <section class="card nahy-now" data-part></section>
    <section class="card jm-list" data-part></section>
    ${dua(JUMUAH_HADITH)}
    <section class="card quotes"><h4>${icon('clock', 18)} كيف تُحسب الساعات؟</h4>${JUMUAH_RECKONING.map(quote).join('')}</section>
    ${QUOTES_NOTE}`;
  const draw = parts(view, () => {
    const now = Date.now();
    const j = jumuahDay();
    const [first, last] = [j.hours[0], j.hours.at(-1)];
    const left = (ms) => lengthText(Math.max(60000, ms - now), true);
    const [pill, text] = j.now
      ? ['ok', `<b>أنت في ${hourName(j.now)}.</b> تنتهي بعد ${left(j.now.to.at)}، ويخرج الإمام ${T(last.to)}.`]
      : j.phase === 'past'
        ? ['idle', '<b>انتهت ساعات التبكير لهذه الجمعة.</b> تظهر ساعات الجمعة القادمة بعد المغرب.']
        : ['idle', `تبدأ الساعة الأولى بعد ${left(first.from.at)}، مع طلوع الشمس ${T(first.from)}.`];
    const day = j.left === 0 ? 'اليوم' : j.left === 1 ? 'غداً' : `بعد ${daysText(j.left, true)}`;
    const row = (h) => `<div class="jm-row ${h === j.now ? 'on' : ''} ${now >= h.to.at ? 'past' : ''}">
        <span class="jm-n">${num(h.n)}</span>
        <span class="jm-text"><b>${hourName(h)}</b><small>كأنما قرّب ${h.like}</small></span>
        <span class="jm-time">${T(h.from)}<small>إلى ${T(h.to)}</small></span>
      </div>`;
    return [
      `<div class="nap-status"><span class="pill ${pill}">${j.now ? 'الآن' : day}</span><span>${text}</span></div>`,
      `<h4 class="rl-head">${icon('calendar', 18)} الجمعة <small>${hijriText(j.day, state.settings.hijriAdjust)} · ${gregText(j.day)}</small></h4>
        ${j.hours.map(row).join('')}
        <p class="hint">خمسة أقسام متساوية من طلوع الشمس إلى دخول وقت الظهر، كل قسم منها ${lengthText(first.to.at - first.from.at)}. وإن كان إمامك يخرج قبل ذلك أو بعده تغيّرت قليلاً.</p>`,
    ];
  });
  view.onclick = (e) => void duaTap(e, [JUMUAH_HADITH]); // its «false» would stop the page's links
  return { tick: everyMinute(draw) };
}
