// Tools: the hub (with the khatma, the rawatib, debts and the date calculator, each in its own
// view), the qailulah (midday nap) calculator, the Japanese interval walk and the
// ten-minute rule, each with a timer that keeps going across the app (timers.js).

import { ordered } from '../order.js';
import { clockText, num } from '../dates.js';
import { icon } from '../icons.js';
import { PAGES, SURAHS } from '../quran-data.js';
import {
  pauseFocus,
  pauseWalk,
  resetFocus,
  resetWalk,
  resumeFocus,
  startFocus,
  startNap,
  startWalk,
  stopNap,
  WALK,
  walkState,
} from '../timers.js';
import { SAHW_CASES, SAHW_HADITH, SAHW_INTRO, SAHW_PLACE, SAHW_SCHOOLS } from '../sahw-data.js';
import { NAHY_HADITH, NAHY_RULINGS, NAHY_TIMES } from '../nahy-data.js';
import { QAILULAH_BEFORE, QAILULAH_BRIDGE, QAILULAH_GRADES, QAILULAH_MIDDAY, QAILULAH_SCIENCE } from '../qailulah-data.js';
import { save, state } from '../store.js';
import { today } from '../today.js';
import { $, esc, pageHeader, ring } from '../ui.js';

const tools = () => state.tools;
const mmss = (sec) => num(`${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`);

// `after`: the words follow «بعد» (ساعتين, not ساعتان).
function duration(min, after = false) {
  const m = Math.round(min);
  const h = Math.floor(m / 60);
  const r = m % 60;
  const part = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : n <= 10 ? `${num(n)} ${few}` : `${num(n)} ${many}`);
  const out = [];
  if (h) out.push(part(h, 'ساعة', after ? 'ساعتين' : 'ساعتان', 'ساعات', 'ساعة'));
  if (r || !h) out.push(part(r, 'دقيقة', after ? 'دقيقتين' : 'دقيقتان', 'دقائق', 'دقيقة'));
  return out.join(' و');
}

// ---- Hub ----

export const TOOLS = [
  ['#/mathur', 'الأذكار المأثورة', 'الصباح والمساء والنوم والاستيقاظ، والرقية وأدعية الكرب', 'f-book_star', 'amber'],
  ['#/vat', 'حاسبة الضريبة', 'ضريبة القيمة المضافة ١٥٪: إضافتها أو استخراجها', 'f-coin_multiple', 'amber'],
  ['#/stopwatch', 'مؤقت وعداد', 'مؤقت تنازلي بالساعات والدقائق، وعدّاد وقت باللفات', 'f-clock_alarm', 'indigo'],
  ['#/pomodoro', 'مؤقّت بومودورو', 'جلسات تركيز بينها استراحات، بخطط جاهزة أو مدة تختارها', 'f-lightbulb_filament', 'rose'],
  ['#/clock', 'الساعة', 'ساعة بملء الشاشة لمكتبك: ثلاثة أنماط وألوان وحجم', 'f-clock', 'teal'],
  ['#/timecalc', 'حاسبة الوقت', 'الفرق بين وقتين، والوقت بعد مدة أو قبلها', 'f-clock_alarm', 'teal'],
  ['#/timeconv', 'تحويل الوقت', 'من الثواني إلى السنين، بكل الوحدات دفعة واحدة', 'f-number_symbol_square', 'indigo'],
  ['#/tip', 'حاسبة البقشيش', 'الإكرامية بنسبتها، وقسمة الفاتورة على الحاضرين', 'f-coin_multiple', 'amber'],
  ['#/breathe', 'تمارين التنفّس', 'تنفّس ٥-٣-٧ و٤-٧-٨ — للاسترخاء قبل النوم أو عند القلق', 'f-breath', 'teal'],
  ['#/prayers', 'مواقيت الصلاة', 'مواقيت اليوم والأيام القادمة، والإقامة', 'f-clock', 'indigo'],
  ['#/ends', 'خروج الصلوات', 'متى ينتهي وقت كل صلاة، بأدلته من السنة', 'f-clock_alarm', 'amber'],
  ['#/khatma', 'ختماتي', 'موضعك في كل ختمة وما قرأت من ٦٠٤ صفحات', 'f-book_open', 'indigo'],
  ['#/rawatib', 'النوافل', 'ثنتا عشرة ركعة قبل الفرائض وبعدها', 'f-ribbon_star', 'teal'],
  ['#/subs', 'اشتراكاتي', 'ما تدفعه بانتظام: كلفته في الشهر والسنة ومتى يتجدد', 'f-calendar', 'violet'],
  ['#/debts', 'الديون', 'ما عليّ وما لي، وتواريخ الاستحقاق', 'f-coin_multiple', 'amber'],
  ['#/datecalc', 'حاسبة التاريخ', 'الفرق بين تاريخين، وتاريخ بعد أيام، هجري وميلادي', 'f-calendar_data_bar', 'indigo'],
  ['#/sahw', 'سجود السهو', 'ماذا تفعل إن زدت أو نقصت أو شككت، قبل السلام أو بعده', 'f-warning', 'indigo'],
  ['#/nahy', 'أوقات النهي', 'أوقاتها اليوم من شمس موقعك، وأحكامها من كتب العلماء', 'm-zawal', 'rose'],
  ['#/qailulah', 'القيلولة', 'حاسبة وقتها من شمس موقعك، بنصوص الفقهاء، ومؤقّت', 'f-beach', 'teal'],
  ['#/walk', 'المشي الياباني', '٥ جولات: ٣ دقائق سريع و٣ بطيء = ٣٠ دقيقة', 'f-sport', 'amber'],
  ['#/focus', 'قاعدة العشر دقائق', 'اكتب ما تسوّفه، والتزم به عشر دقائق فقط', 'f-lightbulb_filament', 'rose'],
  ['#/ahzab', 'تحزيب الصحابة', 'القرآن في سبعة أحزاب، حزب كل يوم: «فمي بشوق»', 'f-book_star', 'indigo'],
];

// The tools in five kinds; within each the user's order holds, and hidden ones are left out.
export const TOOL_GROUPS = [
  ['الأذكار', 'f-beads', ['#/mathur']],
  ['صلاتي', 'm-dhuhr', ['#/prayers', '#/ends', '#/nahy', '#/rawatib', '#/sahw']],
  ['القرآن', 'f-book_open', ['#/khatma', '#/ahzab']],
  ['حاسبات', 'f-calendar_data_bar', ['#/vat', '#/tip', '#/datecalc', '#/timecalc', '#/timeconv', '#/debts', '#/subs']],
  ['الوقت والإنجاز', 'f-clock_alarm', ['#/stopwatch', '#/pomodoro', '#/clock', '#/focus']],
  ['العافية', 'f-heart', ['#/breathe', '#/qailulah', '#/walk']],
];

export function renderTools(view) {
  const list = ordered('tools', TOOLS);
  const groups = TOOL_GROUPS.map(([title, ic, hrefs]) => [title, ic, list.filter((t) => hrefs.includes(t[0]))]).filter((g) => g[2].length);
  const rest = list.filter((t) => !TOOL_GROUPS.some((g) => g[2].includes(t[0])));
  if (rest.length) groups.push(['أخرى', 'f-toolbox', rest]);
  view.innerHTML = `
    ${pageHeader('الأدوات', { back: '#/home', actions: `<a class="icon-btn ghost" href="#/settings/order" aria-label="ترتيب الأدوات">${icon('grid', 21)}</a>` })}
    ${groups
      .map(
        ([title, ic, items]) => `<h3 class="section-title small tl-title">${icon(ic, 18)} ${title}<small>${num(items.length)}</small></h3>
      <section class="tl-grid">
        ${items
          .map(
            ([href, name, sub, tic, tone]) => `<a class="tl tone-${tone}" href="${href}">
              <span class="tl-ic">${icon(tic, 26)}</span><b>${name}</b><small>${sub}</small></a>`
          )
          .join('')}
      </section>`
      )
      .join('') || '<p class="hint center">كل الأدوات مخفية. أظهرها من «ترتيب الرئيسية والأدوات».</p>'}`;
}

// ---- Sujud al-sahw ----
// The two prostrations of forgetfulness: where they go, and what to do case by case, in the
// words of the scholars (sahw-data.js).

const WHEN = {
  before: ['before', 'قبل السلام'],
  after: ['after', 'بعد السلام'],
  follow: ['follow', 'مع الإمام'],
  none: ['none', 'لا سجود'],
};

export function renderSahw(view) {
  const src = (q) => `<a class="q-src" href="${q.url}" target="_blank" rel="noopener">${esc(q.src)} ${icon('chevron', 12)}</a>`;
  const quote = (q) => `<figure class="q"><blockquote>${esc(q.text)}</blockquote><figcaption>${src(q)}</figcaption></figure>`;
  const tile = ([title, sub]) => `<div><b>${esc(title)}</b><small>${esc(sub)}</small></div>`;
  view.innerHTML = `
    ${pageHeader('سجود السهو', { back: '#/tools', sub: 'أحكامه بنصوص العلماء من المكتبة الشاملة' })}
    <section class="card quotes">${quote(SAHW_INTRO)}</section>
    <section class="card sahw-place">
      <h4>${icon('info', 18)} متى يكون؟</h4>
      <div class="sahw-cols">
        <div class="sahw-col before"><span class="pill">قبل السلام</span>${SAHW_PLACE.before.map(tile).join('')}</div>
        <div class="sahw-col after"><span class="pill">بعد السلام</span>${SAHW_PLACE.after.map(tile).join('')}</div>
      </div>
      <p class="hint">${esc(SAHW_PLACE.note)} وهذا على ما رجّحه ابن عثيمين؛ وأقوال المذاهب في آخر الصفحة.</p>
      <details class="sahw-more"><summary>النص ${icon('chevron', 14)}</summary>${SAHW_PLACE.quotes.map(quote).join('')}</details>
    </section>
    <h3 class="section-title">${icon('rows', 18)} ماذا أفعل إن…</h3>
    <section class="sahw-cases">
      ${SAHW_CASES.map(
        (c) => `<details class="card sahw-case">
          <summary><b>${esc(c.title)}</b><span class="sahw-when ${WHEN[c.when][0]}">${WHEN[c.when][1]}</span>${icon('chevron', 16, 'muted')}</summary>
          <figure class="q"><blockquote>${esc(c.text)}</blockquote><figcaption>${src(c)}</figcaption></figure>
        </details>`
      ).join('')}
    </section>
    <section class="card quotes"><h4>${icon('book', 18)} الأدلة</h4>${SAHW_HADITH.map(quote).join('')}</section>
    <section class="card quotes"><h4>${icon('layers', 18)} قبل السلام أو بعده: أقوال المذاهب</h4>${SAHW_SCHOOLS.map(quote).join('')}</section>
    <p class="hint center">النصوص منقولة بألفاظها من كتب المكتبة الشاملة، ويفتح كل مصدر صفحته فيها. وفي بعض المسائل خلاف بين العلماء، فاسأل من تثق بعلمه.</p>`;
}

// ---- The prohibited times ----
// Today's five times from the prayer times: the two wide ones (after the Fajr and the Asr
// prayers) and the three narrow ones of the hadith of 'Uqbah. The narrow ones use the app's own
// margins: until Duha (sunrise + 20 minutes), from the end of Duha to Dhuhr, and the last ten
// minutes before sunset (the estimates the scholars quoted in the tool give).

const SUNSET_MIN = 10;

function nahyDay(info = today()) {
  const t = info.times;
  const at = (ms, ref) => ({ at: ms, hours: ref.hours + (ms - ref.at) / 3600000 });
  const dusk = at(t.maghrib.at - SUNSET_MIN * 60000, t.maghrib);
  return [
    { id: 'fajr', name: 'بعد صلاة الفجر حتى طلوع الشمس', kind: 'wide', from: t.fajr, to: t.sunrise, note: 'يبدأ لكل أحد بعد صلاته الفجر' },
    { id: 'sunrise', name: 'من طلوع الشمس حتى ترتفع قيد رمح', kind: 'narrow', from: t.sunrise, to: t.duha, note: 'وبعده يدخل وقت الضحى' },
    { id: 'zawal', name: 'حين يقوم قائم الظهيرة حتى تزول', kind: 'narrow', from: t.duhaEnd, to: t.dhuhr, note: 'قبيل أذان الظهر' },
    { id: 'asr', name: 'بعد صلاة العصر حتى تتهيأ الشمس للغروب', kind: 'wide', from: t.asr, to: dusk, note: 'يبدأ لكل أحد بعد صلاته العصر' },
    { id: 'sunset', name: 'حين تتضيّف الشمس للغروب حتى تغرب', kind: 'narrow', from: dusk, to: t.maghrib, note: `آخر ${num(SUNSET_MIN)} دقائق قبل المغرب تقريباً` },
  ];
}

export function renderNahy(view) {
  const h24 = state.settings.clock24;
  const T = (x) => `<span class="t">${clockText(x.hours, h24)}</span>`;
  const quote = (q) => `<figure class="q"><blockquote>${esc(q.text)}</blockquote><figcaption><a class="q-src" href="${q.url}" target="_blank" rel="noopener">${esc(q.src)} ${icon('chevron', 12)}</a></figcaption></figure>`;

  const status = () => {
    const info = today();
    const n = Date.now();
    const list = nahyDay(info);
    const now = list.find((w) => n >= w.from.at && n < w.to.at);
    if (now) return `<span class="pill ${now.kind === 'narrow' ? 'danger' : 'sun'}">الآن</span><span><b>وقت نهي:</b> ${esc(now.name)}. ينتهي بعد ${duration(Math.max(1, (now.to.at - n) / 60000), true)}، الساعة ${T(now.to)}.</span>`;
    const next = list.find((w) => w.from.at > n) || { name: nahyDay({ times: info.tomorrow })[0].name, from: info.tomorrow.fajr };
    return `<span class="pill ok">الآن</span><span><b>ليس وقت نهي.</b> القادم: ${esc(next.name)}، بعد ${duration((next.from.at - n) / 60000, true)}، الساعة ${T(next.from)}.</span>`;
  };

  const draw = () => {
    const n = Date.now();
    view.innerHTML = `
      ${pageHeader('أوقات النهي', { back: '#/tools', sub: 'أوقات النهي عن صلاة النافلة اليوم، وأحكامها' })}
      <section class="card nahy-now"><div class="nap-status" data-status>${status()}</div></section>
      <section class="card nahy-list">
        ${nahyDay()
          .map(
            (w) => `<div class="nahy-row ${w.kind} ${n >= w.from.at && n < w.to.at ? 'on' : ''} ${n >= w.to.at ? 'past' : ''}">
              <span class="nahy-dot"></span>
              <span class="nahy-text"><b>${esc(w.name)}</b><small>${w.kind === 'narrow' ? 'وقت مضيّق' : 'وقت موسّع'} • ${esc(w.note)}</small></span>
              <span class="nahy-time">${T(w.from)}<small>إلى ${T(w.to)}</small></span>
            </div>`
          )
          .join('')}
        <p class="hint">الأوقات تقريبية من حساب الشمس لموقعك. الموسّع يبدأ لكل أحد من صلاته هو، والمضيّق قصير.</p>
      </section>
      <section class="card quotes"><h4>${icon('book', 18)} الأدلة</h4>${NAHY_HADITH.map(quote).join('')}</section>
      <section class="card quotes"><h4>${icon('clock', 18)} مقدار كل وقت</h4>${NAHY_TIMES.map(quote).join('')}</section>
      ${NAHY_RULINGS.map((r) => `<section class="card quotes"><h4>${icon('info', 18)} ${esc(r.title)}</h4>${r.items.map(quote).join('')}</section>`).join('')}
      <p class="hint center">النصوص منقولة بألفاظها من كتب المكتبة الشاملة، ويفتح كل مصدر صفحته فيها. وفي المسائل خلاف بين العلماء، فاسأل من تثق بعلمه.</p>`;
  };
  draw();
  let minute = new Date().getMinutes();
  return {
    tick() {
      const m = new Date().getMinutes();
      if (m !== minute) {
        minute = m;
        draw();
      }
    },
  };
}

// ---- Qailulah ----

// Today's nap windows from the prayer times: the sixth seasonal hour before the zawal
// (the Hanbali text), and after the Dhuhr prayer until Asr (the common practice).
function napDay() {
  const info = today();
  const t = info.times;
  const s = state.settings;
  const zawal = { at: t.dhuhr.at - (s.offsets.dhuhr || 0) * 60000, hours: t.dhuhr.hours - (s.offsets.dhuhr || 0) / 60 };
  const dayLen = (t.maghrib.at - t.sunrise.at) / 60000;
  const hour = dayLen / 12;
  const a0 = { at: zawal.at - hour * 60000, hours: zawal.hours - hour / 60 };
  return { t, zawal, a0, dayLen, hour };
}

export function renderQailulah(view) {
  const h24 = state.settings.clock24;
  const T = (x) => `<span class="t">${clockText(x.hours, h24)}</span>`;
  const at = (ms, ref) => ({ at: ms, hours: ref.hours + (ms - ref.at) / 3600000 });

  const status = (d) => {
    const n = Date.now();
    const { t, zawal, a0 } = d;
    if (n < t.sunrise.at) return ['idle', `قبل الشروق. تبدأ نافذة ما قبل الزوال الساعة ${T(a0)}.`];
    if (n < a0.at) return ['idle', `تبدأ نافذة ما قبل الزوال بعد ${duration((a0.at - n) / 60000, true)}، الساعة ${T(a0)}.`];
    if (n < zawal.at) return ['sun', `أنت الآن في نافذة ما قبل الزوال. يبقى على الزوال ${duration((zawal.at - n) / 60000)}.`];
    if (n < t.asr.at) return ['shade', `مضى الزوال. أنت في نافذة ما بعد الظهر، ويبقى على العصر ${duration((t.asr.at - n) / 60000)}.`];
    if (n < t.maghrib.at) return ['idle', 'دخل وقت العصر؛ وقد كره الإمام أحمد النوم بعده.'];
    return ['idle', 'غربت الشمس. نافذتا الغد تظهران بعد منتصف الليل.'];
  };

  const draw = () => {
    const d = napDay();
    const { t, zawal, a0 } = d;
    const nap = tools().nap || 20;
    const aLatest = at(zawal.at - (5 + nap) * 60000, zawal);
    const bLatest = at(t.asr.at - (15 + nap) * 60000, t.asr);
    const [pill, text] = status(d);
    const running = tools().napEnd > Date.now();
    const quote = (q) => `<figure class="q"><blockquote>${esc(q.text)}</blockquote><figcaption>${esc(q.src)}</figcaption></figure>`;
    view.innerHTML = `
      ${pageHeader('القيلولة', { back: '#/tools', sub: 'من شمس موقعك، بنصوص الفقهاء وأدلتهم' })}
      <section class="card nap-dial">
        ${napArc(d)}
        <div class="nap-status"><span class="pill ${pill}">الآن</span><span>${text}</span></div>
        <div class="nap-times">
          <div><small>الشروق</small><b>${T(t.sunrise)}</b></div>
          <div class="z"><small>الزوال</small><b>${T(zawal)}</b></div>
          <div><small>العصر</small><b>${T(t.asr)}</b></div>
          <div><small>الغروب</small><b>${T(t.maghrib)}</b></div>
        </div>
        <p class="hint">طول النهار ${duration(d.dayLen)} • الساعة الزمانية ${duration(d.hour)}</p>
      </section>

      <div class="chips centered" data-nap>
        ${[10, 20, 30].map((m) => `<button class="chip-opt ${nap === m ? 'on' : ''}" data-m="${m}">${num(m)} دقيقة</button>`).join('')}
      </div>
      <section class="nap-windows">
        <article class="card nap-win a">
          <small><i></i>نصّ الحنابلة وبعض الشافعية</small>
          <h3>قبل الزوال</h3>
          <b class="nap-range">${T(a0)} – ${T(zawal)}</b>
          <p class="hint">الساعة الزمانية السادسة من النهار، وتنتهي بالزوال.</p>
          <p class="nap-act">${
            aLatest.at >= a0.at
              ? `لقيلولة ${num(nap)} دقيقة: استلقِ قبل ${T(aLatest)} لتستيقظ قبل الزوال بخمس دقائق، كما قال ابن الجوزي: «ويجتهد في الانتباه قبل الزوال».`
              : `الساعة الزمانية اليوم أقصر من ${num(nap)} دقيقة مع هامش الاستيقاظ؛ اختر مدة أقصر.`
          }</p>
        </article>
        <article class="card nap-win b">
          <small><i></i>العمل الشائع، ورجّحته فتوى للشبكة الإسلامية</small>
          <h3>بعد صلاة الظهر</h3>
          <b class="nap-range">${T(zawal)} – ${T(t.asr)}</b>
          <p class="hint">تبدأ بعد أداء صلاة الظهر، وحدّها العصر. توافق هبوط اليقظة المعتاد بعد الظهر.</p>
          <p class="nap-act">لقيلولة ${num(nap)} دقيقة: استلقِ بعد صلاتك وقبل ${T(bLatest)} لتستيقظ قبل العصر بربع ساعة.</p>
        </article>
      </section>
      <p class="hint">${esc(QAILULAH_BRIDGE.replace('النافذتين: ', 'النافذتين: «').replace(' (فيض', '» (فيض'))}</p>

      <section class="card nap-timer">
        ${
          running
            ? `<div><small>يبقى على التنبيه</small><b class="nap-left" data-left>${mmss(Math.ceil((tools().napEnd - Date.now()) / 1000))}</b></div>
               <button class="btn ghost" data-stop>إيقاف</button>`
            : `<div><b>مؤقّت القيلولة</b><small>ينبّهك بصوت بعد ${num(nap)} دقيقة ويُسجّلها في «متابعتي». منبّه الجوال أوثق إذا قُفلت الشاشة.</small></div>
               <button class="btn primary" data-start>${icon('moon', 18)} ابدأ قيلولة ${num(nap)} دقيقة</button>`
        }
      </section>

      <h3 class="section-title">${icon('book', 18)} النصوص والأدلة</h3>
      <p class="hint">النصوص منقولة بحروفها من مصادرها، مع الجزء والصفحة في المطبوع.</p>
      <section class="card quotes"><h4><i class="sw a"></i>القيلولة قبل الزوال</h4>${QAILULAH_BEFORE.map(quote).join('')}</section>
      <section class="card quotes"><h4><i class="sw b"></i>نصف النهار، قبل الزوال أو بعده</h4>${QAILULAH_MIDDAY.map(quote).join('')}</section>
      <section class="card quotes"><h4>درجة ما يُستشهد به</h4>
        ${QAILULAH_GRADES.map(
          (g) => `<div class="grade"><p class="grade-text">${esc(g.text)}</p><p class="hint"><span class="pill ${g.tone === 'ok' ? '' : 'warn'}">${esc(g.grade)}</span> ${esc(g.why)}</p></div>`
        ).join('')}
      </section>

      <h3 class="section-title">${icon('info', 18)} ما يقوله علم النوم</h3>
      <section class="nap-science">
        ${QAILULAH_SCIENCE.map((x) => `<article class="card"><small>${esc(x.k)}</small><b>${esc(x.h)}</b><p>${esc(x.p)}</p><small class="muted">${esc(x.src)}</small></article>`).join('')}
      </section>
      <p class="hint center">جعلُ «الساعة السادسة» نافذةً لما قبل الزوال تقريبٌ من الحاسبة؛ النصوص تقول «قبل الزوال» و«نصف النهار» ولا تحدد مدة. والزوال هنا لحظة توسّط الشمس لموقعك، والساعة الزمانية جزء من اثني عشر من النهار.</p>
      <p class="hint center hafs-line">﴿أَصۡحَٰبُ ٱلۡجَنَّةِ يَوۡمَئِذٍ خَيۡرٞ مُّسۡتَقَرّٗا وَأَحۡسَنُ مَقِيلٗا﴾ الفرقان: ٢٤</p>`;
  };
  draw();

  view.onclick = (e) => {
    const m = e.target.closest('[data-nap] [data-m]');
    if (m) {
      tools().nap = Number(m.dataset.m);
      save();
      return draw();
    }
    if (e.target.closest('[data-start]')) {
      startNap(tools().nap || 20);
      return draw();
    }
    if (e.target.closest('[data-stop]')) {
      stopNap();
      draw();
    }
  };
  let minute = new Date().getMinutes();
  return {
    tick() {
      // What is left of each window, and the sun's place, move with the minutes.
      const m = new Date().getMinutes();
      if (m !== minute) {
        minute = m;
        return draw();
      }
      const el = $('[data-left]', view);
      if (tools().napEnd > Date.now()) {
        if (el) el.textContent = mmss(Math.ceil((tools().napEnd - Date.now()) / 1000));
      } else if (el) draw();
    },
    destroy: () => (view.onclick = null),
  };
}

// The day as a sun arc from sunrise to sunset in twelve seasonal hours, with the two
// nap windows and the sun's place now.
function napArc(d) {
  const { t, zawal, a0, hour } = d;
  const rise = t.sunrise.at;
  const span = t.maghrib.at - rise;
  const cx = 210;
  const cy = 200;
  const R = 165;
  // Sunrise (east) on the right, sunset on the left, the sun climbing anticlockwise.
  const pos = (ms, r = R) => {
    const a = (Math.PI * (ms - rise)) / span;
    return [cx + r * Math.cos(a), cy - r * Math.sin(a)];
  };
  const f = (n) => n.toFixed(1);
  const arc = (m1, m2, r = R) => {
    const [x1, y1] = pos(Math.max(rise, m1), r);
    const [x2, y2] = pos(Math.min(t.maghrib.at, m2), r);
    return `M${f(x1)} ${f(y1)} A${r} ${r} 0 0 0 ${f(x2)} ${f(y2)}`;
  };
  let g = `<line class="horizon" x1="${cx - R - 20}" y1="${cy}" x2="${cx + R + 20}" y2="${cy}"/>`;
  g += `<path class="track" d="${arc(rise, t.maghrib.at)}"/>`;
  g += `<path class="band-b" d="${arc(zawal.at, t.asr.at)}"/>`;
  g += `<path class="band-a" d="${arc(a0.at, zawal.at)}"/>`;
  for (let i = 0; i <= 12; i++) {
    const ms = rise + i * hour * 60000;
    const [x1, y1] = pos(ms, R - 9);
    const [x2, y2] = pos(ms, R + 9);
    g += `<line class="tick ${i === 6 ? 'major' : ''}" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"/>`;
    if (i > 0) {
      const [lx, ly] = pos(rise + (i - 0.5) * hour * 60000, R - 24);
      g += `<text class="hnum" x="${f(lx)}" y="${f(ly + 4)}" text-anchor="middle">${num(i)}</text>`;
    }
  }
  const [zx, zy] = pos(zawal.at, R + 14);
  g += `<line class="meridian" x1="${cx}" y1="${cy}" x2="${f(zx)}" y2="${f(zy)}"/>`;
  g += `<text class="lbl" x="${f(zx)}" y="${f(zy - 6)}" text-anchor="middle">الزوال</text>`;
  g += `<text class="lbl-s" x="${cx + R}" y="${cy + 22}" text-anchor="middle">الشروق</text>`;
  g += `<text class="lbl-s" x="${cx - R}" y="${cy + 22}" text-anchor="middle">الغروب</text>`;
  g += `<text class="lbl-s" x="${cx}" y="${cy - 40}" text-anchor="middle">الساعات الزمانية</text>`;
  const n = Date.now();
  if (n > rise && n < t.maghrib.at) {
    const [sx, sy] = pos(n);
    g += `<circle class="halo" cx="${f(sx)}" cy="${f(sy)}" r="16"/><circle class="sunpt" cx="${f(sx)}" cy="${f(sy)}" r="8"/>`;
  }
  return `<svg class="nap-svg" viewBox="0 0 420 228" aria-hidden="true">${g}</svg>`;
}

// ---- Japanese interval walk ----

export function renderWalk(view) {
  const draw = () => {
    const w = tools().walk;
    const s = walkState(w);
    const running = w && !w.paused && !w.finished;
    const pct = Math.round((s.elapsed / s.total) * 100);
    view.innerHTML = `
      ${pageHeader('المشي الياباني', { back: '#/tools', sub: `${num(WALK.rounds)} جولات × ${num(6)} دقائق = ${num(30)} دقيقة` })}
      <section class="walk ${s.done && w ? 'done' : s.fast ? 'fast' : 'slow'}">
        <span class="walk-phase" data-phase>${s.done && w ? '🏁 انتهى التمرين!' : s.fast ? 'مشي سريع ⚡' : 'مشي بطيء 🧘'}</span>
        <div class="walk-ring"><span data-ring>${ring(1 - s.left / s.phaseLen, 220, 12)}</span><b data-left>${mmss(s.left)}</b></div>
        <p class="walk-round">الجولة <b data-round>${num(s.round)}</b> من ${num(WALK.rounds)}</p>
        <div class="walk-dots" data-dots>${dots(s)}</div>
        <div class="bar light"><i data-total style="width:${pct}%"></i></div>
        <small class="muted" data-pct>${num(pct)}٪ مكتمل</small>
        <div class="walk-actions">
          ${
            s.done && w
              ? `<button class="btn primary" data-reset>${icon('reset', 18)} تمرين جديد</button>`
              : running
                ? `<button class="btn ghost" data-pause>إيقاف مؤقت</button>`
                : `<button class="btn primary" data-start>${icon('play', 18)} ${w ? 'متابعة' : 'ابدأ'}</button>`
          }
          ${w && !(s.done && w) ? `<button class="btn ghost" data-reset aria-label="إعادة">${icon('reset', 18)}</button>` : ''}
        </div>
        <p class="hint center">ثلاث دقائق مشياً سريعاً تتسارع فيه الأنفاس، ثم ثلاث دقائق مشياً هادئاً، خمس مرات. ينبّهك بصوت عند تغيّر المرحلة، ويُسجَّل «المشي ٣٠ دقيقة» في متابعتي عند إتمامه.</p>
      </section>`;
  };
  const dots = (s) =>
    Array.from({ length: WALK.rounds }, (_, i) => `<i class="${i + 1 < s.round || s.done ? 'on' : i + 1 === s.round ? 'now' : ''}"></i>`).join('');
  draw();
  let phase = '';
  view.onclick = (e) => {
    if (e.target.closest('[data-start]')) startWalk();
    else if (e.target.closest('[data-pause]')) pauseWalk();
    else if (e.target.closest('[data-reset]')) resetWalk();
    else return;
    draw();
  };
  return {
    tick() {
      const w = tools().walk;
      const s = walkState(w);
      const now = `${s.round}${s.fast}${s.done}${!!w?.paused}${!!w}`;
      if (now !== phase) {
        phase = now;
        return draw();
      }
      $('[data-left]', view).textContent = mmss(s.left);
      $('[data-ring]', view).innerHTML = ring(1 - s.left / s.phaseLen, 220, 12);
      const pct = Math.round((s.elapsed / s.total) * 100);
      $('[data-total]', view).style.width = `${pct}%`;
      $('[data-pct]', view).textContent = `${num(pct)}٪ مكتمل`;
    },
    destroy: () => (view.onclick = null),
  };
}

// ---- Ten-minute rule ----

export function renderFocus(view) {
  const draw = () => {
    const f = tools().focus;
    const total = (f.minutes || 10) * 60;
    const left = f.end ? Math.max(0, Math.ceil(((f.paused ? Date.now() + f.left : f.end) - Date.now()) / 1000)) : total;
    view.innerHTML = `
      ${pageHeader('قاعدة العشر دقائق', { back: '#/tools', sub: 'ابدأ المهمة التي تؤجّلها عشر دقائق فقط' })}
      <section class="focus">
        <label class="field"><span>ما المهمة التي تسوّفها؟</span><input data-task maxlength="80" value="${esc(f.task || '')}" placeholder="مثال: مراجعة الحفظ، ترتيب المكتب…"></label>
        <div class="chips centered" data-mins>
          ${[5, 10, 15, 20].map((m) => `<button class="chip-opt ${f.minutes === m ? 'on' : ''}" data-m="${m}" ${f.end ? 'disabled' : ''}>${num(m)} د</button>`).join('')}
        </div>
        <div class="focus-ring"><span data-ring>${ring(1 - left / total, 220, 14)}</span><b data-left>${mmss(left)}</b></div>
        <div class="walk-actions">
          ${
            f.end && !f.paused
              ? `<button class="btn ghost" data-pause>إيقاف مؤقت</button>`
              : `<button class="btn primary" data-start>${icon('play', 18)} ${f.paused ? 'متابعة' : 'ابدأ'}</button>`
          }
          ${f.end ? `<button class="btn ghost" data-reset aria-label="إعادة">${icon('reset', 18)}</button>` : ''}
        </div>
        <div class="stats">
          <div><small>مهام منجزة</small><b>${num(f.count || 0)}</b></div>
          <div><small>دقائق تركيز</small><b>${num(f.total || 0)}</b></div>
        </div>
        <p class="hint center">أصعب ما في العمل أوله. التزم بعشر دقائق فقط، فإذا انتهت فإما أن تكمل وقد زال الثقل، وإما أن تستريح وقد أنجزت شيئاً.</p>
      </section>`;
  };
  draw();
  view.oninput = (e) => {
    if (!e.target.matches('[data-task]')) return;
    tools().focus.task = e.target.value;
    save();
  };
  view.onclick = (e) => {
    const f = tools().focus;
    const m = e.target.closest('[data-mins] [data-m]');
    if (m && !f.end) {
      f.minutes = Number(m.dataset.m);
      save();
    } else if (e.target.closest('[data-start]')) {
      if (f.paused) resumeFocus();
      else startFocus(f.minutes || 10, f.task || '');
    } else if (e.target.closest('[data-pause]')) pauseFocus();
    else if (e.target.closest('[data-reset]')) resetFocus();
    else return;
    draw();
  };
  let wasRunning = !!tools().focus.end;
  return {
    tick() {
      const f = tools().focus;
      if (!!f.end !== wasRunning) {
        wasRunning = !!f.end;
        return draw();
      }
      if (!f.end || f.paused) return;
      const total = (f.minutes || 10) * 60;
      const left = Math.max(0, Math.ceil((f.end - Date.now()) / 1000));
      $('[data-left]', view).textContent = mmss(left);
      $('[data-ring]', view).innerHTML = ring(1 - left / total, 220, 14);
    },
    destroy: () => (view.onclick = view.oninput = null),
  };
}

// ---- The Companions' ahzab ----

// The Companions' division of the Quran into seven ahzab, one a day for a weekly khatma
// (Aws ibn Hudhayfa, in Abu Dawud and Ibn Majah): 3, 5, 7, 9, 11 and 13 surahs after
// al-Fatiha, then al-Mufassal — remembered as «فمي بشوق».
const AHZAB_FIRST = [1, 5, 10, 17, 26, 37, 50];
const AHZAB = AHZAB_FIRST.map((first, i) => {
  const next = AHZAB_FIRST[i + 1];
  const last = next ? next - 1 : 114;
  return { n: i + 1, from: SURAHS[first - 1][1], to: next ? SURAHS[next - 1][1] : PAGES, name: `من ${SURAHS[first - 1][0]} إلى ${SURAHS[last - 1][0]}`, surahs: last - first + 1 };
});
const AHZAB_ORDINAL = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع'];

export function renderAhzab(view) {
  const a = (state.tools.ahzab ??= { start: '', done: {} });
  const dayNum = ({ y, m, d }) => Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  const keyDay = (k) => {
    const [y, m, d] = k.split('-').map(Number);
    return { y, m, d };
  };
  const draw = () => {
    const t = today();
    // The hizb of today in the weekly cycle that began on the start day.
    const idx = a.start ? (((dayNum(t.day) - dayNum(keyDay(a.start))) % 7) + 7) % 7 : -1;
    const read = AHZAB.filter((h) => a.done[h.n]).length;
    view.innerHTML = `
      ${pageHeader('تحزيب الصحابة', { back: '#/tools', sub: 'ختمة في أسبوع، حزب كل يوم' })}
      <section class="card khatma-intro">
        <div class="khatma-art">${icon('quran', 36)}</div>
        <h2>فمي بشوق</h2>
        <p>كان أصحاب النبي ﷺ يحزّبون القرآن سبعة أحزاب: ثلاث سور، ثم خمس، ثم سبع، ثم تسع، ثم إحدى عشرة، ثم ثلاث عشرة، ثم المفصّل من «ق» إلى آخر القرآن. (رواه أبو داود وابن ماجه)</p>
      </section>
      <section class="card">
        <div class="card-head"><h2>${icon('calendar', 18)} الأحزاب السبعة</h2><span class="link">${num(read)} من ${num(7)}</span></div>
        <ol class="ahzab">${AHZAB.map((h, i) => `<li class="${a.done[h.n] ? 'done' : ''} ${i === idx ? 'today' : ''}">
          <button class="ahzab-n" data-hizb="${h.n}" aria-label="تعليم الحزب ${AHZAB_ORDINAL[i]}">${a.done[h.n] ? icon('check', 16) : num(h.n)}</button>
          <div><b>الحزب ${AHZAB_ORDINAL[i]}${i === idx ? ' <em>اليوم</em>' : ''}</b><small>${h.name} • ص ${num(h.from)}–${num(h.to)} • ${num(h.surahs)} ${h.surahs <= 10 ? 'سور' : 'سورة'}</small></div></li>`).join('')}</ol>
        <div class="sheet-actions">
          ${a.start ? `<button class="btn ghost" data-reset>${icon('reset', 18)} بدء أسبوع جديد</button>` : `<button class="btn primary" data-start>${icon('check', 20)} ابدأ من اليوم</button>`}
        </div>
        <p class="hint">${a.start ? 'اضغط رقم الحزب لتعليمه مقروءاً. يتبدّل حزب اليوم تلقائياً كل يوم.' : 'ابدأ لتُعرَف حصة كل يوم، أو علّم ما قرأت متى شئت.'}</p>
      </section>`;
  };
  draw();
  view.onclick = (e) => {
    const h = e.target.closest('[data-hizb]');
    if (h) {
      const n = h.dataset.hizb;
      if (a.done[n]) delete a.done[n];
      else a.done[n] = true;
      save();
      return draw();
    }
    if (e.target.closest('[data-start]')) {
      a.start = today().key;
      a.done = {};
    } else if (e.target.closest('[data-reset]')) {
      a.start = today().key;
      a.done = {};
    } else return;
    save();
    draw();
  };
  return { destroy: () => (view.onclick = null) };
}
