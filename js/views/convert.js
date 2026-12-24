// «تحويل الوقت»: one amount of time shown in every other unit at once, from microseconds to
// years, each line copied with a tap.

import { num, toLatin } from '../dates.js';
import { icon } from '../icons.js';
import { save, state } from '../store.js';
import { copyText, esc, haptic, openSheet, pageHeader } from '../ui.js';

// [id, name, short name, seconds in one]
export const UNITS = [
  ['ms', 'ميلي ثانية', 'جزء من الألف', 0.001],
  ['s', 'ثانية', 'ث', 1],
  ['min', 'دقيقة', 'د', 60],
  ['h', 'ساعة', 'س', 3600],
  ['d', 'يوم', 'ي', 86400],
  ['wk', 'أسبوع', 'أس', 604800],
  ['mo', 'شهر', 'شهر', 2629800], // the average month of a Gregorian year
  ['y', 'سنة', 'سنة', 31557600], // 365.25 days
];
const unit = (id) => UNITS.find(([u]) => u === id) || UNITS[3];
const conv = () => (state.tools.conv ??= { unit: 'h', value: '5' });

// What the user typed, in Arabic or Latin digits, with either decimal mark.
const amount = (s) => Number(toLatin(String(s)).replace(/[٬,\s]/g, '')) || 0;
// Enough digits to be useful without a wall of zeros: large numbers grouped, small ones kept.
function show(v) {
  if (!isFinite(v)) return '—';
  if (v === 0) return num(0);
  const abs = Math.abs(v);
  const text =
    abs >= 1000 ? Math.round(v).toLocaleString('en-US') : abs >= 1 ? String(Math.round(v * 1000) / 1000) : v.toLocaleString('en-US', { maximumSignificantDigits: 4 });
  return num(text);
}

export function render(view) {
  const c = conv();
  const draw = () => {
    const [, name, , secs] = unit(c.unit);
    const total = amount(c.value) * secs;
    view.innerHTML = `
      ${pageHeader('تحويل الوقت', { back: '#/tools', sub: 'اكتب المدة مرة، واقرأها بكل الوحدات' })}
      <section class="card conv-in">
        <label class="field"><span>المدة</span>
          <span class="conv-row">
            <input data-amount inputmode="decimal" value="${esc(toLatin(c.value))}" dir="ltr" placeholder="0">
            <button class="btn ghost conv-unit" data-pick>${name} ${icon('chevron', 16, 'muted')}</button>
          </span></label>
        <p class="conv-head">${show(amount(c.value))} ${name} تساوي:</p>
      </section>
      <section class="group list conv-out">
        ${UNITS.map(
          ([id, uname, short, us]) => `<div class="row ${id === c.unit ? 'on' : ''}">
            <span class="row-label">${uname}<small>${short}</small></span>
            <b class="conv-v" dir="ltr">${show(total / us)}</b>
            <button class="icon-btn ghost" data-copy="${id}" aria-label="نسخ ${uname}">${icon('copy', 18)}</button>
          </div>`
        ).join('')}
      </section>
      <p class="hint center">الشهر يُحسب وسطياً ثلاثين يوماً ونصف اليوم، والسنة ٣٦٥ يوماً وربعاً، كما في التقويم الميلادي.</p>`;
  };
  // Only the numbers change while typing, so the field keeps its place.
  const update = () => {
    const total = amount(c.value) * unit(c.unit)[3];
    view.querySelectorAll('.conv-out .row').forEach((row, i) => (row.querySelector('.conv-v').textContent = show(total / UNITS[i][3])));
    view.querySelector('.conv-head').textContent = `${show(amount(c.value))} ${unit(c.unit)[1]} تساوي:`;
  };

  draw();
  view.oninput = (e) => {
    if (!e.target.matches('[data-amount]')) return;
    c.value = e.target.value;
    save();
    update();
  };
  view.onclick = (e) => {
    const copy = e.target.closest('[data-copy]');
    if (copy) {
      const [, uname, , us] = unit(copy.dataset.copy);
      haptic();
      return copyText(`${show((amount(c.value) * unit(c.unit)[3]) / us)} ${uname}`);
    }
    if (!e.target.closest('[data-pick]')) return;
    haptic();
    openSheet(
      `<div class="pick-list">${UNITS.map(
        ([id, uname, short]) => `<button class="row" data-u="${id}"><span class="row-label">${uname}<small>${short}</small></span>${
          id === c.unit ? icon('check', 18) : ''
        }</button>`
      ).join('')}</div>`,
      (sheet, close) => {
        sheet.onclick = (ev) => {
          const u = ev.target.closest('[data-u]');
          if (!u) return;
          c.unit = u.dataset.u;
          save();
          close();
          draw();
        };
      },
      { title: 'اختر الوحدة' }
    );
  };
  return { destroy: () => ((view.oninput = null), (view.onclick = null)) };
}
