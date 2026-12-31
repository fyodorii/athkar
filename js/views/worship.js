// «متابعة العبادات»: the five prayers, adhkar, Quran, voluntary prayers and habits of each day,
// with the week at a glance and streaks: the days in a row each one has been kept.

import { CATEGORY_BY_ID } from '../adhkar-data.js';
import { amount, clock, counted, daysText, fieldNum, hijri, num, WEEKDAYS } from '../dates.js';
import { icon, PRAYER_ICONS } from '../icons.js';
import { addDays, dayKey, PRAYER_NAMES } from '../prayer.js';
import { save, state, uid } from '../store.js';
import { PRAYERS, today } from '../today.js';
import { confirmSheet, esc, haptic, openSheet, pageHeader, ring, toast } from '../ui.js';

// type: check, or count (with a daily goal, or an open count with goal 0 that is done from
// the first one). `opens` is the time of the day before which the item cannot be ticked today.
const GROUPS = [
  {
    id: 'prayers',
    title: 'الصلوات',
    items: PRAYERS.map((k) => ({ id: `p-${k}`, name: PRAYER_NAMES[k], type: 'check', prayer: k, opens: k })),
  },
  {
    id: 'adhkar',
    title: 'الأذكار',
    items: [
      { id: 'morning', name: 'أذكار الصباح', type: 'check', auto: 'morning', icon: 'sunrise', opens: 'fajr', href: '#/adhkar/morning' },
      { id: 'evening', name: 'أذكار المساء', type: 'check', auto: 'evening', icon: 'sunset', opens: 'asr', href: '#/adhkar/evening' },
      { id: 'sleep', name: 'أذكار النوم', type: 'check', auto: 'sleep', icon: 'moon', opens: 'isha', href: '#/adhkar/sleep' },
      { id: 'istighfar', name: 'الاستغفار', type: 'count', goal: 0, step: 1, open: true, icon: 'beads' },
    ],
  },
  {
    id: 'quran',
    title: 'القرآن الكريم',
    items: [
      { id: 'quran', name: 'ورد التلاوة', sub: 'ورد يومي من القرآن الكريم', type: 'count', goal: 'quranGoal', step: 1, unit: 'صفحة', few: 'صفحات', icon: 'quran' },
      { id: 'hifz', name: 'ورد الحفظ', sub: 'حفظ جديد أو مراجعة', type: 'check', icon: 'bookmark' },
      { id: 'baqarah', name: 'سورة البقرة', type: 'count', goal: 1, step: 1, unit: 'مرة', few: 'مرات', icon: 'book' },
      { id: 'kahf', name: 'سورة الكهف', sub: 'يوم الجمعة', type: 'check', icon: 'book', friday: true },
      { id: 'mulk', name: 'سورة الملك', sub: 'قبل النوم', type: 'check', icon: 'book' },
    ],
  },
  {
    id: 'daily',
    title: 'عبادات يومية',
    items: [
      { id: 'duha', name: 'صلاة الضحى', sub: 'من ٢ إلى ٨ ركعات بعد ارتفاع الشمس', type: 'check', icon: 'sun', opens: 'duha' },
      { id: 'witr', name: 'صلاة الوتر', sub: 'بعد العشاء إلى الفجر', type: 'check', icon: 'moonStar', opens: 'isha' },
      { id: 'sadaqa', name: 'الصدقة', sub: 'ولو بالقليل', type: 'check', icon: 'gift' },
    ],
  },
  {
    id: 'fasting',
    title: 'الصيام',
    // Not every day is a fast: it counts in the day's score once kept (or in Ramadan).
    items: [{ id: 'fast', name: 'هل صمت اليوم؟', type: 'check', icon: 'foodOff', bonus: true, subFor: (key) => fastNote(key).sub }],
  },
  {
    id: 'rawatib',
    title: 'سنن رواتب',
    link: ['#/rawatib', 'الجدول'],
    items: [
      { id: 'fajrSunnah', name: 'سنة الفجر', sub: 'ركعتان قبل صلاة الفجر', type: 'check', icon: 'mosque', opens: 'fajr' },
      { id: 'sDhuhrB', name: 'سنة الظهر القبلية', sub: '٤ ركعات قبل صلاة الظهر', type: 'check', icon: 'mosque', opens: 'dhuhr' },
      { id: 'sDhuhrA', name: 'سنة الظهر البعدية', sub: 'ركعتان بعد صلاة الظهر', type: 'check', icon: 'mosque', opens: 'dhuhr' },
      { id: 'sMaghrib', name: 'سنة المغرب', sub: 'ركعتان بعد صلاة المغرب', type: 'check', icon: 'mosque', opens: 'maghrib' },
      { id: 'sIsha', name: 'سنة العشاء', sub: 'ركعتان بعد صلاة العشاء', type: 'check', icon: 'mosque', opens: 'isha' },
    ],
  },
  {
    id: 'habits',
    title: 'عاداتي اليومية',
    items: [
      { id: 'gym', name: 'التمارين / النادي', type: 'check', icon: 'dumbbell' },
      { id: 'walk', name: 'المشي ٣٠ دقيقة', type: 'check', icon: 'walk' },
      { id: 'reading', name: 'القراءة ٣٠ دقيقة', type: 'check', icon: 'bookOpen' },
      { id: 'puzzles', name: 'الألغاز والتمارين الذهنية', type: 'check', icon: 'puzzle' },
      { id: 'qailulah', name: 'القيلولة', type: 'check', icon: 'bed' },
    ],
  },
];

// What the day is for fasting, from the Hijri date and the weekday (the sunnah days in the
// hadith: Monday and Thursday, the 13th–15th, the day of ʿArafah, ʿAshura, six of Shawwal).
function fastNote(key) {
  const d = keyDay(key);
  const h = hijri(d, state.settings.hijriAdjust);
  const wd = weekdayNo(d);
  if (h.month === 9) return { sub: 'صيام رمضان', ramadan: true };
  if (h.month === 12 && h.day === 9) return { sub: 'يوم عرفة', sunnah: true };
  if (h.month === 1 && h.day === 10) return { sub: 'يوم عاشوراء', sunnah: true };
  if (h.month === 10 && h.day === 1) return { sub: 'يوم عيد الفطر', eid: true };
  if (h.month === 12 && h.day === 10) return { sub: 'يوم عيد الأضحى', eid: true };
  // «لم يُرخَّص في أيام التشريق أن يُصَمن إلا لمن لم يجد الهدي» (صحيح البخاري): also the 13th, though a white day.
  if (h.month === 12 && h.day >= 11 && h.day <= 13) return { sub: 'أيام التشريق: لا تُصام إلا لحاج لم يجد الهدي' };
  const parts = [];
  if (h.day >= 13 && h.day <= 15) parts.push('من الأيام البيض');
  if (wd === 1 || wd === 4) parts.push(`يوم ${wd === 1 ? 'الاثنين' : 'الخميس'}`);
  if (h.month === 10) parts.push('الست من شوال');
  return parts.length ? { sub: `يُسنّ صيامه: ${parts.join('، ')}`, sunnah: true } : { sub: 'فرضاً أو نفلاً' };
}

const goalOf = (item) => (item.goal === 'quranGoal' ? state.settings.quranGoal || 5 : item.goal);

const record = (key) => (state.worship[key] ??= {});

// Morning, evening and sleep adhkar count as done once finished in their counter today.
function autoShare(item, key) {
  if (!item.auto || state.progress.day !== key) return 0;
  const c = state.progress.counts;
  const items = CATEGORY_BY_ID[item.auto].items;
  return items.filter((x) => (c[x.id] || 0) >= x.count).length / items.length;
}
const autoDone = (item, key) => autoShare(item, key) >= 1;

const value = (item, key) => {
  const v = state.worship[key]?.[item.id] || 0;
  return item.type === 'check' && !v && autoDone(item, key) ? 1 : v;
};

const isDone = (item, key) => {
  const v = value(item, key);
  return item.type === 'count' && goalOf(item) ? v >= goalOf(item) : v > 0;
};

const customItems = () => state.worshipCustom.map((c) => ({ id: c.id, name: c.name, type: 'check', custom: true, icon: 'stars' }));

const keyDay = (k) => {
  const [y, m, d] = k.split('-').map(Number);
  return { y, m, d };
};
const weekdayNo = (d) => new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay();
const weekdayOf = (d) => WEEKDAYS[weekdayNo(d)];
const pad = (n) => String(n).padStart(2, '0');

// What belongs to a day: al-Kahf is there on Fridays only.
const onDay = (x, key) => !x.friday || weekdayNo(keyDay(key)) === 5;
const groupItems = (g, key) => g.items.filter((x) => onDay(x, key));

function allItems(key) {
  return [...GROUPS.flatMap((g) => groupItems(g, key)), ...customItems()];
}

// The five prayers are half of the day's percentage, a tenth each; everything else shares the
// other half.
export function dayScore(key) {
  // A fast counts once kept, or in Ramadan; on other days it is not a missed item.
  const items = allItems(key).filter((x) => !x.bonus || isDone(x, key) || fastNote(key).ramadan);
  const done = items.filter((x) => isDone(x, key)).length;
  const share = (list) => (list.length ? list.filter((x) => isDone(x, key)).length / list.length : 0);
  const fraction = (share(items.filter((x) => x.prayer)) + share(items.filter((x) => !x.prayer))) / 2;
  return { done, total: items.length, fraction };
}

// Days in a row, ending today (or yesterday while today is still open), on which `kept(key)`
// holds. A day the item does not belong to (al-Kahf off Fridays) neither counts nor breaks it.
function streak(day, kept, belongs = () => true) {
  let n = 0;
  for (let i = 0; i < 500; i++) {
    const k = dayKey(addDays(day, -i));
    if (!belongs(k)) continue;
    if (kept(k)) n++;
    else if (i) break;
  }
  return n;
}

let selected = null; // dayKey shown in the tracker
let seenDay = null; // the day it was when the tracker was last drawn

export function render(view) {
  const t = today();
  // A new day opens on itself, not on the day left selected before it.
  if (!selected || seenDay !== t.key) selected = t.key;
  seenDay = t.key;

  // Today, what belongs to a later time of the day waits for it.
  // Not yet its time today; and no fast on the two Eids.
  const locked = (x) => (x.bonus && fastNote(selected).eid) || (selected === t.key && x.opens && Date.now() < t.times[x.opens].at);

  const dayCard = () => {
    const sel = keyDay(selected);
    const h = hijri(sel, state.settings.hijriAdjust);
    const week = Array.from({ length: 7 }, (_, i) => addDays(t.day, i - 6));
    const score = dayScore(selected);
    // The big streak: days on which at least a quarter of the list was kept.
    const days = streak(t.day, (k) => dayScore(k).fraction >= 0.25);
    return `<section class="w-day">
      <div class="w-day-top">
        <div>
          <b>${weekdayOf(sel)}</b>
          <em class="w-streak ${days ? 'on' : ''}">${icon('flame', 16)} ${days ? `سلسلة ${daysText(days, true)}` : 'ابدأ سلسلتك اليوم'}</em>
          <small>${icon('calendar', 15)} <span dir="ltr">${num(`${h.year}-${pad(h.month)}-${pad(h.day)}`)}</span> · <span dir="ltr">${num(`${sel.y}-${pad(sel.m)}-${pad(sel.d)}`)}</span></small>
        </div>
        <span class="w-day-ring">${ring(score.fraction, 64, 5)}<b>${num(Math.round(score.fraction * 100))}٪</b></span>
      </div>
      <div class="w-week">
        ${week
          .map((d) => {
            const k = dayKey(d);
            return `<button class="${k === selected ? 'on' : ''}" data-day="${k}">
              <small>${weekdayOf(d).replace('ال', '')}</small>
              <span>${ring(dayScore(k).fraction, 26, 3)}</span>
              <b>${num(d.d)}</b>
            </button>`;
          })
          .join('')}
      </div>
    </section>`;
  };

  const head = (g, items = groupItems(g, selected)) => {
    const done = items.filter((x) => isDone(x, selected)).length;
    return `<div class="w-head"><h2>${esc(g.title)}${g.id === 'prayers' ? ` <small>${num(50)}٪ من إنجاز اليوم</small>` : ''}</h2>${g.link ? `<a class="link" href="${g.link[0]}">${g.link[1]}</a>` : ''}
      <span>${done === items.length && items.length ? icon('check', 18) : num(`${done}/${items.length}`)}</span></div>`;
  };

  const prayerCards = (g) => `${head(g)}
    <div class="w-prayers">
      ${g.items
        .map((x) => {
          const pt = (selected === t.key ? t.times : null)?.[x.prayer];
          const c = pt ? clock(pt.hours, state.settings.clock24) : null;
          const done = isDone(x, selected);
          const lock = locked(x);
          const now = selected === t.key && t.lastPrayer.key === x.prayer && t.lastPrayer.at === pt?.at;
          return `<button class="w-prayer ${done ? 'done' : ''} ${lock ? 'locked' : ''} ${now ? 'now' : ''}" data-check="${x.id}" aria-pressed="${done}">
            <b>${x.name}</b>${icon(done ? 'check' : PRAYER_ICONS[x.prayer], 24)}<span>${c ? c.time : done ? 'صلّيت' : '—'}</span></button>`;
        })
        .join('')}
    </div>`;

  const flame = (x) => {
    const n = streak(t.day, (k) => isDone(x, k), (k) => onDay(x, k));
    return n >= 2 ? `<em class="w-flame">${icon('flame', 13)}${num(n)}</em>` : '';
  };

  const itemRow = (x) => {
    const v = value(x, selected);
    const done = isDone(x, selected);
    const lock = locked(x) && !done;
    const ic = `<span class="w-ic ${done ? 'done' : ''}">${icon(x.icon || 'check', 24)}${done ? `<i>${icon('check', 11)}</i>` : ''}</span>`;
    if (x.open) {
      return `<div class="w-item">${ic}
        <span class="w-text"><b>${esc(x.name)}${flame(x)}</b><small>عدد مفتوح — ${timesText(v)} • <a href="#" data-enter="${x.id}">إدخال العدد</a></small></span>
        <div class="stepper ${done ? 'done' : ''}" data-count="${x.id}" data-step="${x.step}"><button data-d="-1" aria-label="إنقاص ${esc(x.name)}">−</button><b data-enter="${x.id}">${num(v)}</b><button data-d="1" aria-label="زيادة ${esc(x.name)}">+</button></div></div>`;
    }
    if (x.type === 'count') {
      const goal = goalOf(x);
      return `<div class="w-item">${ic}
        <span class="w-text"><b>${esc(x.name)}${flame(x)}</b><small>${num(v)} / ${num(goal)} ${goal >= 3 && goal <= 10 ? x.few : x.unit}${x.id === 'quran' ? ' — <a href="#" data-goal>الهدف</a> • <a href="#/khatma">الختمات</a>' : ''}</small></span>
        <div class="stepper ${done ? 'done' : ''}" data-count="${x.id}" data-step="${x.step}"><button data-d="-1" aria-label="إنقاص ${esc(x.name)}">−</button><b>${num(v)}</b><button data-d="1" aria-label="زيادة ${esc(x.name)}">+</button></div></div>`;
    }
    const share = x.auto ? Math.max(done ? 1 : 0, autoShare(x, selected)) : done ? 1 : 0;
    const end = lock
      ? `<span class="w-lock">${icon('lock', 16)}</span>`
      : x.auto
        ? `<span class="w-ring ${done ? 'done' : ''}">${ring(share, 44, 4)}<b>${num(Math.round(share * 100))}</b></span>`
        : x.custom
          ? `<button class="icon-btn ghost sm" data-del="${x.id}" aria-label="حذف ${esc(x.name)}">${icon('trash', 17)}</button><span class="tick-box ${done ? 'p1' : ''}">${done ? icon('check', 18) : ''}</span>`
          : `<span class="tick-box ${done ? 'p1' : ''}">${done ? icon('check', 18) : ''}</span>`;
    // The whole row is its button; a link or another button in the row stands above it.
    const why = lock ? `، ${x.bonus ? 'لا صيام يوم العيد' : 'لم يدخل وقتها بعد'}` : '';
    return `<div class="w-item ${lock ? 'locked' : ''} ${done ? 'done' : ''}" data-check="${x.id}"><button class="w-hit" aria-pressed="${done}" aria-label="${esc(x.name)}${why}"></button>${ic}
      <span class="w-text"><b>${esc(x.name)}${flame(x)}</b>${x.href && !done && selected === t.key ? `<small>${lock ? `بعد ${PRAYER_NAMES[x.opens]}` : `<a href="${x.href}">اقرأها الآن</a>`}</small>` : x.subFor ? `<small class="${fastNote(selected).sunnah ? 'w-sunnah' : ''}">${esc(x.subFor(selected))}</small>` : x.sub ? `<small>${esc(x.sub)}</small>` : ''}</span>${end}</div>`;
  };

  const section = (g, items = groupItems(g, selected), extra = '') =>
    g.id === 'prayers' ? prayerCards(g) : `${head(g, items)}<div class="w-list">${items.map(itemRow).join('')}${extra}</div>`;

  const track = () => `
    ${dayCard()}
    ${GROUPS.map((g) => section(g)).join('')}
    ${section({ id: 'custom', title: 'متابعاتي الخاصة' }, customItems(), `<button class="btn ghost wide" data-add-habit>${icon('plus', 18)} أضف عبادة تتابعها</button>`)}
    <p class="hint center">اضغط على العبادة لتسجيلها. الصلوات الخمس نصف إنجاز اليوم (${num(10)}٪ لكل صلاة)، وبقية العبادات نصفه الآخر. السلسلة أيام متتالية حافظت فيها على العبادة، وسلسلة اليوم ببلوغ ${num(25)}٪ فأكثر.</p>`;

  const draw = () => {
    view.innerHTML = `
      ${pageHeader('متابعة', {})}
      ${track()}`;
  };

  draw();

  view.onclick = async (e) => {
    const day = e.target.closest('[data-day]');
    if (day) {
      selected = day.dataset.day;
      return draw();
    }
    const del = e.target.closest('[data-del]');
    if (del) {
      e.stopPropagation();
      if (await confirmSheet('حذف هذه العبادة من المتابعة؟')) {
        state.worshipCustom = state.worshipCustom.filter((c) => c.id !== del.dataset.del);
        save();
        draw();
      }
      return;
    }
    const en = e.target.closest('[data-enter]');
    if (en) {
      e.preventDefault();
      return enterCount(selected, en.dataset.enter, draw);
    }
    if (e.target.closest('[data-goal]')) {
      e.preventDefault();
      return quranGoal(draw);
    }
    if (e.target.closest('a[href]')) return; // a link inside a row
    const c = e.target.closest('[data-check]');
    if (c) {
      const item = allItems(selected).find((x) => x.id === c.dataset.check);
      const r = record(selected);
      if (!r[item.id] && autoDone(item, selected)) return toast('سُجّلت تلقائياً لأنك أتممتها في عدّاد الأذكار');
      if (!r[item.id] && locked(item)) return toast(item.bonus ? 'لا صيام يوم العيد' : `${icon('lock', 18)} لم يدخل وقتها بعد`);
      r[item.id] = r[item.id] ? 0 : 1;
      save();
      haptic();
      return draw();
    }
    const s = e.target.closest('[data-count] [data-d]');
    if (s) {
      const box = s.closest('[data-count]');
      const r = record(selected);
      const id = box.dataset.count;
      const max = allItems(selected).find((x) => x.id === id)?.open ? OPEN_MAX : 999;
      r[id] = Math.max(0, Math.min(max, (r[id] || 0) + Number(s.dataset.d) * Number(box.dataset.step)));
      save();
      haptic();
      return draw();
    }
    if (e.target.closest('[data-add-habit]')) addHabit(draw);
  };
  // What waits for its time opens with it, while the page is on the screen: drawn again at each prayer and at Duha.
  const stage = () => {
    const n = today();
    return `${n.key} ${n.lastPrayer.at} ${Date.now() >= n.times.duha.at}`;
  };
  const drawnAt = stage();
  return {
    tick: () => (stage() === drawnAt ? undefined : 'rerender'),
    destroy() {
      view.onclick = null;
    },
  };
}

const OPEN_MAX = 1000000;
const timesText = (v) => (v === 0 ? 'لم تبدأ' : counted(v, 'مرة واحدة', 'مرتان', 'مرات', 'مرة'));

// Types the day's count of an open-count item (istighfar), or adds to it in big steps.
function enterCount(key, id, redraw) {
  const r = record(key);
  const adds = [10, 33, 100, 1000];
  openSheet(
    `<form class="form">
       <label class="field"><span>العدد</span><input name="n" inputmode="numeric" dir="ltr" maxlength="9" autocomplete="off" value="${fieldNum(r[id] || 0)}"></label>
       <div class="chips centered">${adds.map((n) => `<button type="button" class="chip-opt" data-add="${n}">+${num(n)}</button>`).join('')}</div>
       <div class="sheet-actions"><button class="btn primary" type="submit">حفظ</button><button class="btn ghost" type="button" data-close>إلغاء</button></div>
     </form>`,
    (el, close) => {
      const form = el.querySelector('form');
      form.addEventListener('click', (e) => {
        const b = e.target.closest('[data-add]');
        if (b) form.n.value = num(Math.round(amount(form.n.value)) + Number(b.dataset.add));
      });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        r[id] = Math.min(OPEN_MAX, Math.round(amount(form.n.value)));
        save();
        close();
        redraw();
      });
    },
    { title: 'الاستغفار — عدد مفتوح' }
  );
}

function quranGoal(redraw) {
  const goals = [1, 2, 5, 10, 20];
  openSheet(
    `<div class="chips centered">${goals.map((g) => `<button class="chip-opt ${(state.settings.quranGoal || 5) === g ? 'on' : ''}" data-g="${g}">${counted(g, 'صفحة واحدة', 'صفحتان', 'صفحات', 'صفحة')}${g === 20 ? ' (جزء)' : ''}</button>`).join('')}</div>
     <p class="hint center">ختمة كل شهر تقريباً = ٢٠ صفحة في اليوم.</p>`,
    (el, close) =>
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-g]');
        if (!b) return;
        state.settings.quranGoal = Number(b.dataset.g);
        save();
        close();
        redraw();
      }),
    { title: 'هدفك اليومي من القرآن' }
  );
}

function addHabit(redraw) {
  openSheet(
    `<form class="form">
       <label class="field"><span>اسم العبادة</span><input name="name" maxlength="40" required placeholder="مثال: سورة السجدة، صلاة التراويح، زيارة مريض"></label>
       <div class="sheet-actions"><button class="btn primary" type="submit">إضافة</button><button class="btn ghost" type="button" data-close>إلغاء</button></div>
     </form>`,
    (el, close) => {
      const form = el.querySelector('form');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = form.name.value.trim();
        if (!name) return;
        state.worshipCustom.push({ id: 'c' + uid(), name });
        save();
        close();
        redraw();
      });
      setTimeout(() => form.name.focus(), 300);
    },
    { title: 'عبادة جديدة' }
  );
}
