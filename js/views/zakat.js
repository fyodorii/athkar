// «حاسبة الزكاة»: the zakat of money, gold, silver and goods of trade by the prices the user types, the
// Hijri year (الحول) from the day the nisab was reached, and the rulings with their texts. The
// reckoning itself is in js/zakat.js.

import { amount, counted, daysText, fieldNum, fromHijri, GREG_MONTHS, gregText, hijri, HIJRI_MONTHS, hijriMonthLength, hijriText, money, num, weekday } from '../dates.js';
import { icon } from '../icons.js';
import { dayKey } from '../prayer.js';
import { quote, QUOTES_NOTE, questions } from '../quotes.js';
import { save, state } from '../store.js';
import { today } from '../today.js';
import { $, confirmSheet, esc, haptic, openSheet, pageHeader, toast, toggle } from '../ui.js';
import { hawl, KARATS, NISAB, reckon } from '../zakat.js';
import { ZAKAT_PROOFS, ZAKAT_QUESTIONS, ZAKAT_TO } from '../zakat-data.js';
import { CURRENCIES, symbol } from './tip.js';

const METAL = { gold: 'الذهب', silver: 'الفضة' };
const OWNED = ['cash', 'g24', 'g22', 'g21', 'g18', 's', 'trade', 'lent', 'debt'];
const parse = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return { y, m, d };
};
// Grams, to a hundredth: «٨٧٫٥».
const fine = (v) => num((Math.round(v * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }));
const grams = (v, metal) => `${fine(v)} غ ${metal === 'gold' ? 'ذهباً خالصاً' : 'فضة'}`;

let calendar = 'h'; // the calendar the start of the hawl is picked in

export function render(view) {
  const z = state.tools.zakat;
  const adj = state.settings.hijriAdjust;
  const cur = () => symbol(z.currency);
  const cash = (v) => `${money(v)} <small>${cur()}</small>`;
  const year = () => (z.hawl ? hawl(parse(z.hawl), today().day, adj) : null);

  const input = (key, label, unit, hint = '') => `<label class="row zk-row">
    <span class="row-label">${label}${hint ? `<small>${hint}</small>` : ''}</span>
    <span class="zk-in"><input data-k="${key}" inputmode="decimal" dir="ltr" maxlength="18" autocomplete="off" value="${esc(fieldNum(z[key]))}" placeholder="${num(0)}"><i>${unit}</i></span>
  </label>`;

  // Always in sight under the header: what is due, or what is missing of the nisab.
  const sum = () => {
    const r = reckon(z);
    const y = year();
    const line = (small, big, note, cls = '') => `<div class="zk-sum ${cls}"><span><small>${small}</small><b>${big}</b></span>${note ? `<em>${note}</em>` : ''}</div>`;
    if (r.status === 'empty') return line('الزكاة ربع العشر', 'اكتب ما تملكه', '');
    if (r.status === 'price') return line('لمعرفة النصاب', r.debt && (r.own.gold || r.own.silver) ? 'اكتب سعر الذهب والفضة' : 'اكتب سعر الفضة أو الذهب', '');
    if (r.status === 'debt') return line('لا زكاة الآن', 'الدين يستغرق المال', '');
    if (r.status === 'less') {
      const [k, v] = Object.entries(r.missing || {})[0] || [];
      return line('لا زكاة الآن', 'لم يبلغ النصاب', k ? `بقي ${k === 'money' ? `${money(v)} ${cur()}` : grams(v, k)}` : '');
    }
    const parts = [r.due.money && cash(r.due.money), r.due.gold && grams(r.due.gold, 'gold'), r.due.silver && grams(r.due.silver, 'silver')].filter(Boolean);
    const when = !y ? 'إذا تمّ عليه الحول' : y.passed ? 'تمّ الحول، فأخرجها' : `موعدها ${num(hijri(y.due, adj).day)} ${HIJRI_MONTHS[hijri(y.due, adj).month - 1]}`;
    return line('زكاة مالك', parts.join(' و'), when, 'due');
  };

  const nisab = () => {
    const r = reckon(z);
    const tile = (k) => `<div class="${r.by === k ? 'on' : ''}"><small>نصاب ${METAL[k]}</small><b>${r.price[k] ? money(r.worth[k]) : '—'}</b><i>${num(NISAB[k])} غراماً${r.price[k] ? ` · ${cur()}` : ''}</i></div>`;
    const missing = r.price.gold && !r.price.silver ? 'silver' : r.price.silver && !r.price.gold ? 'gold' : '';
    const old = z.priced && z.priced !== today().key ? parse(z.priced) : null;
    return `<div class="tc-ends zk-nisab">${tile('gold')}${tile('silver')}</div>
      <p class="hint">${
        !r.by
          ? 'التطبيق لا يجلب الأسعار من الإنترنت. اكتب سعر غرام الذهب عيار ٢٤ وغرام الفضة الخالصة كما هو اليوم.'
          : `نصاب النقود الآن ${money(r.nisab)} ${cur()}، ${missing ? `بحساب ${METAL[r.by]} وحده${r.by === 'silver' ? 'ا' : ''}. اكتب سعر ${METAL[missing]} أيضاً، فالعبرة بالأقل.` : `وهو نصاب ${METAL[r.by]} لأنه الأقل.`}`
      }${old && r.by ? ` <b class="zk-old">هذا سعر ${num(old.d)} ${GREG_MONTHS[old.m - 1]}، فحدّثه يوم الإخراج.</b>` : ''}</p>`;
  };

  const pure = () => {
    const { own } = reckon(z);
    const other = KARATS.slice(1).some((k) => amount(z[`g${k}`]));
    return own.gold ? `الخالص منه ${fine(own.gold)} غ${other ? '، والوزن محوّل من العيارات' : ''}` : 'اكتب وزن كل عيار بالغرام';
  };

  // Every kind with its value and its zakat.
  const details = () => {
    const r = reckon(z);
    if (r.status !== 'due') return '';
    const rows = [];
    const add = (name, v) => v && rows.push(`<tr><td>${name}</td><td>${money(v)}</td><td>${money(Math.abs(v) / 40)}</td></tr>`);
    const inGrams = (name, v) => v && rows.push(`<tr><td>${name}</td><td>${fine(v)} غ</td><td>${fine(v / 40)} غ</td></tr>`);
    add('النقود', amount(z.cash));
    for (const k of ['gold', 'silver']) {
      if (r.price[k]) add(`${METAL[k]} <small>${fine(r.own[k])} غ</small>`, r.own[k] * r.price[k]);
      else inGrams(METAL[k], r.own[k]);
    }
    add('البضاعة', amount(z.trade));
    add('دين لك', amount(z.lent));
    if (r.debt) rows.push(`<tr class="minus"><td>دين عليك</td><td>− ${money(r.debt)}</td><td>− ${money(r.debt / 40)}</td></tr>`);
    const total = [r.total && money(r.total), r.grams.gold && `${fine(r.grams.gold)} غ ذهباً`, r.grams.silver && `${fine(r.grams.silver)} غ فضة`].filter(Boolean).join(' و');
    const due = [r.due.money && money(r.due.money), r.due.gold && `${fine(r.due.gold)} غ ذهباً`, r.due.silver && `${fine(r.due.silver)} غ فضة`].filter(Boolean).join(' و');
    const unpriced = ['gold', 'silver'].filter((k) => r.grams[k]);
    return `<section class="card zk-table">
      <h4 class="rl-head">${icon('receipt', 18)} التفصيل<small>المبالغ بـ${esc(CURRENCIES.find(([c]) => c === z.currency)?.[2] || cur())}</small></h4>
      <table><thead><tr><th>المال</th><th>قيمته</th><th>زكاته</th></tr></thead><tbody>${rows.join('')}</tbody>
      <tfoot><tr><td>المجموع</td><td>${total}</td><td>${due}</td></tr></tfoot></table>
      ${unpriced.length ? `<p class="hint">اكتب سعر ${unpriced.map((k) => METAL[k]).join(' و')} لتظهر الزكاة كلها نقداً، أو أخرجها بالوزن.</p>` : ''}
    </section>`;
  };

  const hawlLabel = () => {
    const day = parse(z.hawl);
    return `بلغ مالك النصاب يوم ${weekday(day)}، ${calendar === 'h' ? gregText(day) : hijriText(day, adj)}`;
  };
  // The end of the year that began that day, or the one the zakat is due at next.
  const hawlDue = () => {
    const y = year();
    const future = y.left > 356;
    return y.passed
      ? `<div class="zk-due done"><small>تمّ الحول يوم ${weekday(y.last)}</small><b>${hijriText(y.last, adj)}</b><span>${gregText(y.last)}</span>
          ${y.passed > 1 ? `<p>مضت على هذا التاريخ ${counted(y.passed, 'سنة', 'سنتان هجريتان', 'سنوات هجرية', 'سنة هجرية')}. إن كنت أخرجت زكاتها فاضغط الزر ليبدأ الحول من آخرها.</p>` : ''}
          <button class="btn primary wide" data-hawl="paid">${icon('check', 18)} أخرجت الزكاة</button></div>`
      : `<div class="zk-due"><small>${future ? 'هذا اليوم لم يأتِ بعد. موعد الزكاة بعده بسنة' : 'موعد الزكاة'}</small><b>${hijriText(y.due, adj)}</b><span>${weekday(y.due)}، ${gregText(y.due)}</span>
          ${future ? '' : `<i class="rm-bar"><u style="--p:${y.part}%"></u></i>`}<em>باقي ${daysText(y.left)}</em></div>`;
  };
  const opts = (n, sel, text = num) => Array.from({ length: n }, (_, i) => `<option value="${i + 1}" ${i + 1 === sel ? 'selected' : ''}>${text(i + 1)}</option>`).join('');
  const hawlCard = () => {
    const now = today().day;
    if (!z.hawl) {
      return `<h4 class="rl-head">${icon('calendar', 18)} الحول</h4>
        <p class="hint">متى بلغ مالك النصاب أول مرة؟ تجب زكاته إذا مرّت عليه سنة هجرية كاملة من ذلك اليوم.</p>
        <button class="btn primary wide" data-hawl="now">${icon('calendar', 18)} حدّد اليوم</button>`;
    }
    const h = hijri(parse(z.hawl), adj);
    const last = Math.max(h.year, hijri(now, adj).year);
    const years = Array.from({ length: Math.max(30, last - h.year + 5) }, (_, i) => last - i);
    return `<div class="dc-date-top"><h4 class="rl-head">${icon('calendar', 18)} الحول</h4>
        <div class="seg-mini" role="group" aria-label="التقويم"><button class="${calendar === 'h' ? 'on' : ''}" data-cal="h">هجري</button><button class="${calendar === 'g' ? 'on' : ''}" data-cal="g">ميلادي</button></div></div>
      <small class="zk-lab">${hawlLabel()}</small>
      ${
        calendar === 'g'
          ? `<label class="dc-edit">${icon('edit', 18)}<input type="date" value="${z.hawl}" max="${dayKey(now)}" data-start aria-label="يوم بلوغ النصاب"></label>`
          : `<div class="dc-edit hij" data-start-h>${icon('edit', 18)}
              <select name="d" aria-label="اليوم">${opts(hijriMonthLength(h.year, h.month, adj), h.day)}</select>
              <select name="m" aria-label="الشهر">${opts(12, h.month, (i) => HIJRI_MONTHS[i - 1])}</select>
              <select name="y" aria-label="السنة">${years.map((v) => `<option value="${v}" ${v === h.year ? 'selected' : ''}>${num(v)}</option>`).join('')}</select>
            </div>`
      }
      ${hawlDue()}
      <button class="link zk-clear" data-hawl="off">إلغاء حساب الحول</button>`;
  };

  // The parts that follow the typing; the fields themselves are never drawn again under the finger.
  const shown = {};
  const update = () => {
    for (const [k, html] of Object.entries({ sum: sum(), nisab: nisab(), pure: pure(), details: details() })) {
      if (shown[k] !== html) $(`[data-out="${k}"]`, view).innerHTML = shown[k] = html;
    }
  };
  const drawHawl = () => ($('[data-hawl-card]', view).innerHTML = hawlCard());
  // The day chosen in its own field, which is not drawn again: that would close the phone's calendar, and end the
  // typing of a date at its first part.
  const showHawl = () => {
    const card = $('[data-hawl-card]', view);
    const box = $('[data-start-h]', card);
    if (box) {
      const h = hijri(parse(z.hawl), adj);
      const len = hijriMonthLength(h.year, h.month, adj);
      const days = $('[name="d"]', box);
      if (days.options.length !== len) days.innerHTML = opts(len, h.day);
      for (const [k, v] of [['d', h.day], ['m', h.month], ['y', h.year]]) $(`[name="${k}"]`, box).value = v;
    }
    $('.zk-lab', card).textContent = hawlLabel();
    $('.zk-due', card).outerHTML = hawlDue();
  };

  const draw = () => {
    for (const k of Object.keys(shown)) delete shown[k];
    view.innerHTML = `
      ${pageHeader('حاسبة الزكاة', { back: '#/tools', sub: 'المال والذهب والفضة، وموعد الحول' })}
      <div class="zk-top" data-out="sum" aria-live="polite"></div>

      <section class="card zk-card">
        <h4 class="rl-head">${icon('f-zakat', 22)} سعر اليوم<button class="btn ghost sm" data-cur>${cur()} ${icon('chevron', 14, 'muted')}</button></h4>
        ${input('gold', 'غرام الذهب', cur(), 'عيار ٢٤')}
        ${input('silver', 'غرام الفضة', cur(), 'الخالصة')}
        <div data-out="nisab"></div>
      </section>

      <section class="card zk-card">
        <h4 class="rl-head">${icon('wallet', 18)} ما تملكه</h4>
        ${input('cash', 'النقود', cur(), 'ما عندك وما في البنك')}
        <div class="zk-gold"><span class="row-label">الذهب<small data-out="pure"></small></span>
          <div>${KARATS.map((k) => `<label><small>عيار ${num(k)}</small><input data-k="g${k}" inputmode="decimal" dir="ltr" maxlength="12" autocomplete="off" value="${esc(fieldNum(z[`g${k}`]))}" placeholder="${num(0)}" aria-label="وزن الذهب عيار ${num(k)} بالغرام"></label>`).join('')}</div></div>
        ${input('s', 'الفضة', 'غرام', 'وزن الخالص منها')}
        ${input('trade', 'البضاعة', cur(), 'ما أعددته للبيع، بسعر بيعه اليوم')}
        ${input('lent', 'دين لك', cur(), 'على غني يسدّد إذا طلبته')}
      </section>

      <section class="card zk-card">
        <h4 class="rl-head">${icon('receipt', 18)} ما عليك</h4>
        ${input('debt', 'دين عليك', cur(), 'ما حلّ منه')}
        <div class="row"><span class="row-label">اطرح الدين من المال<small>فيه خلاف، والأصل هنا أنه لا يُطرح</small></span>${toggle('deduct', z.deduct, 'اطرح الدين من المال', 'data-deduct')}</div>
      </section>

      <div data-out="details"></div>
      <section class="card zk-hawl" data-hawl-card></section>

      <section class="card quotes"><h4>${icon('gift', 18)} لمن تُعطى الزكاة؟</h4>${quote(ZAKAT_TO)}</section>
      ${questions('أسئلة الزكاة', ZAKAT_QUESTIONS)}
      <section class="card quotes"><h4>${icon('book', 18)} الأدلة</h4>${ZAKAT_PROOFS.map(quote).join('')}</section>
      ${QUOTES_NOTE}
      <button class="btn ghost wide zk-reset" data-reset>${icon('reset', 18)} مسح ما كتبته</button>`;
    update();
    drawHawl();
  };
  draw();

  const setStart = (day, show = drawHawl) => {
    z.hawl = dayKey(day);
    save();
    show();
    update();
  };

  view.oninput = (e) => {
    const k = e.target.dataset?.k;
    if (!k) return;
    z[k] = e.target.value;
    if (k === 'gold' || k === 'silver') z.priced = today().key;
    save();
    update();
  };
  view.onchange = (e) => {
    if (e.target.matches('[data-deduct]')) {
      z.deduct = e.target.checked;
      haptic();
      save();
      return update();
    }
    if (e.target.matches('[data-start]')) {
      if (e.target.value >= '1900') setStart(parse(e.target.value), showHawl); // not a year half typed
      return;
    }
    const box = e.target.closest('[data-start-h]');
    if (!box) return;
    const [d, m, y] = ['d', 'm', 'y'].map((n) => Number($(`[name="${n}"]`, box).value));
    const day = fromHijri(y, m, Math.min(d, hijriMonthLength(y, m, adj)), adj);
    if (day) setStart(day, showHawl);
  };
  // The day's field left empty shows the day that counts.
  const leave = (e) => e.target.matches('[data-start]') && (e.target.value = z.hawl);
  view.addEventListener('focusout', leave);
  view.onclick = async (e) => {
    const cal = e.target.closest('[data-cal]');
    if (cal) {
      calendar = cal.dataset.cal;
      return drawHawl();
    }
    const act = e.target.closest('[data-hawl]')?.dataset.hawl;
    if (act === 'now') return setStart(today().day);
    if (act === 'paid') {
      haptic(20);
      setStart(year().last);
      return toast('تقبّل الله منك. بدأ حول جديد');
    }
    if (act === 'off') {
      z.hawl = '';
      save();
      drawHawl();
      return update();
    }
    if (e.target.closest('[data-reset]')) {
      if (!(await confirmSheet('مسح المبالغ والأوزان والديون؟ تبقى الأسعار وتاريخ الحول.', { ok: 'مسح' }))) return;
      for (const k of OWNED) z[k] = '';
      z.deduct = false;
      save();
      if (view.contains(e.target)) draw();
      return;
    }
    if (!e.target.closest('[data-cur]')) return;
    haptic();
    openSheet(
      `<div class="pick-list">${CURRENCIES.map(([id, sym, name]) => `<button class="row" data-c="${id}"><span class="row-label">${name}<small>${sym}</small></span>${id === z.currency ? icon('check', 18) : ''}</button>`).join('')}</div>`,
      (sheet, close) => {
        sheet.onclick = (ev) => {
          const c = ev.target.closest('[data-c]');
          if (!c) return;
          z.currency = c.dataset.c;
          save();
          close();
          draw();
        };
      },
      { title: 'اختر العملة' }
    );
  };
  return { destroy: () => view.removeEventListener('focusout', leave) };
}
