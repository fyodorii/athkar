// «حاسبة التاريخ»: the difference between two dates, and a date some days before or after
// another, each in the Gregorian or the Hijri (Umm al-Qura) calendar.

import { amount, counted, fieldNum, fromHijri, gregText, hijri, HIJRI_MONTHS, hijriMonthLength, hijriText, num, weekday } from '../dates.js';
import { icon } from '../icons.js';
import { addDays, dayKey, daysBetween } from '../prayer.js';
import { state } from '../store.js';
import { today } from '../today.js';
import { $, pageHeader } from '../ui.js';

const ui = { day: '', tab: 'diff', from: null, to: null, base: null, cal: { from: 'g', to: 'g', base: 'g' }, days: 30, dir: 1 };

const daysWord = (n) => counted(n, 'يوم واحد', 'يومان', 'أيام', 'يوماً');
const monthsWord = (n) => counted(n, 'شهر واحد', 'شهران', 'أشهر', 'شهراً');
const yearsWord = (n) => counted(n, 'سنة واحدة', 'سنتان', 'سنوات', 'سنة');
const span = ({ y, m, d }) => [y && yearsWord(y), m && monthsWord(m), (d || (!y && !m)) && daysWord(d)].filter(Boolean).join(' و');

// Whole years, months and days from a to b (a ≤ b) on a calendar given by its month lengths. A day
// the month does not have (the 31st, a 30th) counts as that month's last day.
function breakdown(a, b, monthLen) {
  let months = (b.y - a.y) * 12 + b.m - a.m;
  let d = b.d - Math.min(a.d, monthLen(b.y, b.m));
  if (d < 0) {
    months--;
    const len = b.m === 1 ? monthLen(b.y - 1, 12) : monthLen(b.y, b.m - 1);
    d = b.d + len - Math.min(a.d, len);
  }
  return { y: Math.floor(months / 12), m: months % 12, d };
}
const gregLen = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const LABELS = { from: 'من', to: 'إلى', base: 'التاريخ' };
const iso = (day) => dayKey(day).padStart(10, '0'); // a date field wants four digits for the year
const opts = (n, sel, text = num) => Array.from({ length: n }, (_, i) => `<option value="${i + 1}" ${i + 1 === sel ? 'selected' : ''}>${text(i + 1)}</option>`).join('');

export function render(view) {
  const adj = state.settings.hijriAdjust;
  const { day: now, key } = today();
  // The dates chosen stay for the day; the next one starts from itself.
  if (ui.day !== key) Object.assign(ui, { day: key, from: now, to: addDays(now, 30), base: now });
  const H = (day) => {
    const h = hijri(day, adj);
    return { y: h.year, m: h.month, d: h.day };
  };

  const named = (id) => `${LABELS[id]} · ${weekday(ui[id])}`;
  const written = (id) => {
    const both = [gregText(ui[id]), hijriText(ui[id], adj)];
    if (ui.cal[id] === 'h') both.reverse();
    return `<b>${both[0]}</b><small>${both[1]}</small>`;
  };
  const dateCard = (id) => {
    const day = ui[id];
    const cal = ui.cal[id];
    const h = H(day);
    const years = Array.from({ length: 201 }, (_, i) => Math.max(1, h.y - 100) + i);
    return `<section class="card dc-date" data-date="${id}">
      <div class="dc-date-top">
        <small>${named(id)}</small>
        <div class="seg-mini" data-cal="${id}">
          <button class="${cal === 'g' ? 'on' : ''}" data-v="g">ميلادي</button>
          <button class="${cal === 'h' ? 'on' : ''}" data-v="h">هجري</button>
        </div>
      </div>
      <div class="dc-date-main">
        ${icon('calendar', 26)}
        <span>${written(id)}</span>
      </div>
      ${
        cal === 'g'
          ? `<label class="dc-edit">${icon('edit', 18)}<input type="date" max="9999-12-31" value="${iso(day)}" data-g="${id}" aria-label="التاريخ الميلادي"></label>`
          : `<div class="dc-edit hij" data-h="${id}">${icon('edit', 18)}
              <select name="d" aria-label="اليوم">${opts(hijriMonthLength(h.y, h.m, adj), h.d)}</select>
              <select name="m" aria-label="الشهر">${opts(12, h.m, (i) => HIJRI_MONTHS[i - 1])}</select>
              <select name="y" aria-label="السنة">${years.map((y) => `<option value="${y}" ${y === h.y ? 'selected' : ''}>${num(y)}</option>`).join('')}</select>
            </div>`
      }
    </section>`;
  };

  const diffOut = () => {
    const [a, b] = daysBetween(ui.from, ui.to) >= 0 ? [ui.from, ui.to] : [ui.to, ui.from];
    const n = daysBetween(a, b);
    const g = breakdown(a, b, gregLen);
    const hj = breakdown(H(a), H(b), (y, m) => hijriMonthLength(y, m, adj));
    return `<div><small>بالأيام</small><b class="big">${daysWord(n)}</b></div>
        <div><small>بالأسابيع</small><b>${n >= 7 ? `${counted(Math.floor(n / 7), 'أسبوع واحد', 'أسبوعان', 'أسابيع', 'أسبوعاً')}${n % 7 ? ` و${daysWord(n % 7)}` : ''}` : '—'}</b></div>
        <div><small>بالأشهر</small><b>${span(g)}</b></div>
        <div><small>بالتقويم الهجري</small><b>${span(hj)}</b></div>`;
  };
  const plusOut = () => {
    const out = addDays(ui.base, ui.dir * ui.days);
    return `<small>${weekday(out)}</small><b class="big">${gregText(out)}</b><span>${hijriText(out, adj)}</span>`;
  };
  const result = () => (ui.tab === 'diff' ? diffOut() : plusOut());

  const diff = () => `${dateCard('from')}${dateCard('to')}<section class="card dc-result" data-out>${result()}</section>`;
  const plus = () => `
      ${dateCard('base')}
      <div class="dc-days">
        <label class="field"><span>عدد الأيام</span><input inputmode="numeric" maxlength="7" autocomplete="off" value="${fieldNum(ui.days)}" data-days></label>
        <div class="seg-mini" data-dir>
          <button class="${ui.dir === 1 ? 'on' : ''}" data-v="1">بعد</button>
          <button class="${ui.dir === -1 ? 'on' : ''}" data-v="-1">قبل</button>
        </div>
      </div>
      <section class="card dc-result out" data-out>${result()}</section>`;

  const draw = () => {
    view.innerHTML = `
      ${pageHeader('حاسبة التاريخ', { back: '#/tools' })}
      <div class="w-tabs" role="tablist">
        ${[['diff', 'الفرق بين تاريخين'], ['plus', 'تاريخ + أيام']].map(([id, l]) => `<button role="tab" aria-selected="${ui.tab === id}" class="${ui.tab === id ? 'on' : ''}" data-seg="${id}">${l}</button>`).join('')}
      </div>
      ${ui.tab === 'diff' ? diff() : plus()}`;
  };
  draw();

  // A date changed by its own field: its words and the result follow in place. The field drawn again under the finger
  // would close the phone's calendar, and end the typing of a date at its first part.
  const show = (id) => {
    const card = $(`[data-date="${id}"]`, view);
    $('.dc-date-top small', card).textContent = named(id);
    $('.dc-date-main span', card).innerHTML = written(id);
    const box = $('[data-h]', card);
    if (box) {
      const h = H(ui[id]);
      const len = hijriMonthLength(h.y, h.m, adj);
      const days = $('[name=d]', box);
      if (days.options.length !== len) days.innerHTML = opts(len, h.d);
      for (const k of ['d', 'm', 'y']) $(`[name=${k}]`, box).value = h[k];
    }
    $('[data-out]', view).innerHTML = result();
  };

  view.onclick = (e) => {
    const tb = e.target.closest('[data-seg]');
    if (tb) {
      ui.tab = tb.dataset.seg;
      return draw();
    }
    const cal = e.target.closest('[data-cal] [data-v]');
    if (cal) {
      ui.cal[cal.closest('[data-cal]').dataset.cal] = cal.dataset.v;
      return draw();
    }
    const dir = e.target.closest('[data-dir] [data-v]');
    if (dir) {
      ui.dir = Number(dir.dataset.v);
      draw();
    }
  };
  view.onchange = (e) => {
    const t = e.target;
    // Not a year half typed (0002, 0020, 0202), nor one before the Hijra.
    if (t.matches('[data-g]') && t.value >= '0623') {
      const [y, m, d] = t.value.split('-').map(Number);
      ui[t.dataset.g] = { y, m, d };
      return show(t.dataset.g);
    }
    const box = t.closest('[data-h]');
    if (box) {
      const get = (n) => Number(box.querySelector(`[name=${n}]`).value);
      const [y, m] = [get('y'), get('m')];
      // A 30th carried into a month of 29 becomes its last day.
      const day = fromHijri(y, m, Math.min(get('d'), hijriMonthLength(y, m, adj)), adj);
      if (day) ui[box.dataset.h] = day;
      show(box.dataset.h);
    }
  };
  // A field left empty, or at a date that was not taken, shows the one that counts.
  const leave = (e) => e.target.matches('[data-g]') && (e.target.value = iso(ui[e.target.dataset.g]));
  view.addEventListener('focusout', leave);
  view.oninput = (e) => {
    if (!e.target.matches('[data-days]')) return;
    ui.days = Math.min(100000, Math.round(amount(e.target.value)));
    $('[data-out]', view).innerHTML = result();
  };
  return {
    destroy() {
      view.onclick = view.onchange = view.oninput = null;
      view.removeEventListener('focusout', leave);
    },
  };
}
