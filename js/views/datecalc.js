// «حاسبة التاريخ»: the difference between two dates, and a date some days before or after
// another, each in the Gregorian or the Hijri (Umm al-Qura) calendar.

import { amount, counted, fieldNum, fromHijri, gregText, hijri, HIJRI_MONTHS, hijriMonthLength, hijriText, num, weekday } from '../dates.js';
import { icon } from '../icons.js';
import { addDays, dayKey } from '../prayer.js';
import { daysBetween } from '../occasions.js';
import { state } from '../store.js';
import { today } from '../today.js';
import { pageHeader } from '../ui.js';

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

export function render(view) {
  const adj = state.settings.hijriAdjust;
  const { day: now, key } = today();
  // The dates chosen stay for the day; the next one starts from itself.
  if (ui.day !== key) Object.assign(ui, { day: key, from: now, to: addDays(now, 30), base: now });
  const H = (day) => {
    const h = hijri(day, adj);
    return { y: h.year, m: h.month, d: h.day };
  };

  const dateCard = (id, label) => {
    const day = ui[id];
    const cal = ui.cal[id];
    const h = H(day);
    const opts = (n, sel, text = (i) => num(i)) => Array.from({ length: n }, (_, i) => `<option value="${i + 1}" ${i + 1 === sel ? 'selected' : ''}>${text(i + 1)}</option>`).join('');
    const years = Array.from({ length: 201 }, (_, i) => h.y - 100 + i);
    return `<section class="card dc-date">
      <div class="dc-date-top">
        <small>${label} · ${weekday(day)}</small>
        <div class="seg-mini" data-cal="${id}">
          <button class="${cal === 'g' ? 'on' : ''}" data-v="g">ميلادي</button>
          <button class="${cal === 'h' ? 'on' : ''}" data-v="h">هجري</button>
        </div>
      </div>
      <div class="dc-date-main">
        ${icon('calendar', 26)}
        <span><b>${cal === 'g' ? gregText(day) : hijriText(day, adj)}</b><small>${cal === 'g' ? hijriText(day, adj) : gregText(day)}</small></span>
      </div>
      ${
        cal === 'g'
          ? `<label class="dc-edit">${icon('edit', 18)}<input type="date" value="${dayKey(day)}" data-g="${id}" aria-label="التاريخ الميلادي"></label>`
          : `<div class="dc-edit hij" data-h="${id}">${icon('edit', 18)}
              <select name="d" aria-label="اليوم">${opts(hijriMonthLength(h.y, h.m, adj), h.d)}</select>
              <select name="m" aria-label="الشهر">${opts(12, h.m, (i) => HIJRI_MONTHS[i - 1])}</select>
              <select name="y" aria-label="السنة">${years.map((y) => `<option value="${y}" ${y === h.y ? 'selected' : ''}>${num(y)}</option>`).join('')}</select>
            </div>`
      }
    </section>`;
  };

  const diff = () => {
    const [a, b] = daysBetween(ui.from, ui.to) >= 0 ? [ui.from, ui.to] : [ui.to, ui.from];
    const n = daysBetween(a, b);
    const g = breakdown(a, b, gregLen);
    const hj = breakdown(H(a), H(b), (y, m) => hijriMonthLength(y, m, adj));
    return `
      ${dateCard('from', 'من')}
      ${dateCard('to', 'إلى')}
      <section class="card dc-result">
        <div><small>بالأيام</small><b class="big">${daysWord(n)}</b></div>
        <div><small>بالأسابيع</small><b>${n >= 7 ? `${counted(Math.floor(n / 7), 'أسبوع واحد', 'أسبوعان', 'أسابيع', 'أسبوعاً')}${n % 7 ? ` و${daysWord(n % 7)}` : ''}` : '—'}</b></div>
        <div><small>بالأشهر</small><b>${span(g)}</b></div>
        <div><small>بالتقويم الهجري</small><b>${span(hj)}</b></div>
      </section>`;
  };

  const plus = () => {
    const out = addDays(ui.base, ui.dir * ui.days);
    return `
      ${dateCard('base', 'التاريخ')}
      <div class="dc-days">
        <label class="field"><span>عدد الأيام</span><input inputmode="numeric" maxlength="7" autocomplete="off" value="${fieldNum(ui.days)}" data-days></label>
        <div class="seg-mini" data-dir>
          <button class="${ui.dir === 1 ? 'on' : ''}" data-v="1">بعد</button>
          <button class="${ui.dir === -1 ? 'on' : ''}" data-v="-1">قبل</button>
        </div>
      </div>
      <section class="card dc-result out" data-out>
        <small>${weekday(out)}</small>
        <b class="big">${gregText(out)}</b>
        <span>${hijriText(out, adj)}</span>
      </section>`;
  };

  const draw = () => {
    view.innerHTML = `
      ${pageHeader('حاسبة التاريخ', { back: '#/tools' })}
      <div class="w-tabs" role="tablist">
        <button class="${ui.tab === 'diff' ? 'on' : ''}" data-seg="diff" role="tab">الفرق بين تاريخين</button>
        <button class="${ui.tab === 'plus' ? 'on' : ''}" data-seg="plus" role="tab">تاريخ + أيام</button>
      </div>
      ${ui.tab === 'diff' ? diff() : plus()}`;
  };
  draw();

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
    if (t.matches('[data-g]') && /^\d{4}-\d\d-\d\d$/.test(t.value)) {
      const [y, m, d] = t.value.split('-').map(Number);
      ui[t.dataset.g] = { y, m, d };
      return draw();
    }
    const box = t.closest('[data-h]');
    if (box) {
      const get = (n) => Number(box.querySelector(`[name=${n}]`).value);
      const [y, m] = [get('y'), get('m')];
      // A 30th carried into a month of 29 becomes its last day.
      const day = fromHijri(y, m, Math.min(get('d'), hijriMonthLength(y, m, adj)), adj);
      if (day) ui[box.dataset.h] = day;
      draw();
    }
  };
  view.oninput = (e) => {
    if (!e.target.matches('[data-days]')) return;
    ui.days = Math.min(100000, Math.round(amount(e.target.value)));
    const out = addDays(ui.base, ui.dir * ui.days);
    view.querySelector('[data-out]').innerHTML = `<small>${weekday(out)}</small><b class="big">${gregText(out)}</b><span>${hijriText(out, adj)}</span>`;
  };
  return { destroy: () => (view.onclick = view.onchange = view.oninput = null) };
}
