// «تحويل الوقت»: one amount of time shown in every other unit at once, from milliseconds to
// years, each line copied with a tap.

import { amount, fieldNum, nounOf, num } from '../dates.js';
import { icon } from '../icons.js';
import { save, state } from '../store.js';
import { copyText, esc, haptic, openSheet, pageHeader } from '../ui.js';

// [id, name, its short name or its length, seconds in one, its name for two, for three to ten, from eleven]
export const UNITS = [
  ['ms', 'ميلي ثانية', 'جزء من الألف', 0.001],
  ['s', 'ثانية', 'ث', 1, 'ثانيتان', 'ثوانٍ', 'ثانية'],
  ['min', 'دقيقة', 'د', 60, 'دقيقتان', 'دقائق', 'دقيقة'],
  ['h', 'ساعة', 'س', 3600, 'ساعتان', 'ساعات', 'ساعة'],
  ['d', 'يوم', 'ي', 86400, 'يومان', 'أيام', 'يوماً'],
  ['wk', 'أسبوع', 'أس', 604800, 'أسبوعان', 'أسابيع', 'أسبوعاً'],
  ['mo', 'شهر', '30.44 يوماً', 2629800, 'شهران', 'أشهر', 'شهراً'], // the average month of a Gregorian year
  ['y', 'سنة', '365.25 يوماً', 31557600, 'سنتان', 'سنوات', 'سنة'],
];
const unit = (id) => UNITS.find(([u]) => u === id) || UNITS[3];
const conv = () => (state.tools.conv ??= { unit: 'h', value: '5' });

// Enough digits to be useful without a wall of zeros: large numbers grouped, small ones kept.
function show(v) {
  if (!isFinite(v)) return '—';
  if (v === 0) return num(0);
  const abs = Math.abs(v);
  const text =
    abs >= 1000 ? Math.round(v).toLocaleString('en-US') : abs >= 1 ? String(Math.round(v * 1000) / 1000) : v.toLocaleString('en-US', { maximumSignificantDigits: 4 });
  return num(text);
}

// An amount with its unit: «٥ ساعات», «١٫٥ ساعة».
function said(v, [, one, , , two, few, many]) {
  if (v === 1) return one;
  if (v === 2 && two) return two;
  return `${show(v)} ${two && Number.isInteger(v) ? nounOf(v, one, few, many) : one}`;
}

export function render(view) {
  const c = conv();
  // «ساعة تساوي»، «يوم يساوي»، «يومان يساويان»، «٥ أيام تساوي».
  const headText = () => {
    const v = amount(c.value);
    const u = unit(c.unit);
    const he = ['d', 'wk', 'mo'].includes(u[0]);
    const verb = v === 2 && u[4] ? (he ? 'يساويان' : 'تساويان') : he && (v === 1 || !Number.isInteger(v)) ? 'يساوي' : 'تساوي';
    return `${said(v, u)} ${verb}:`;
  };
  const draw = () => {
    const [, name, , secs] = unit(c.unit);
    const total = amount(c.value) * secs;
    view.innerHTML = `
      ${pageHeader('تحويل الوقت', { back: '#/tools', sub: 'اكتب المدة مرة، واقرأها بكل الوحدات' })}
      <section class="card conv-in">
        <label class="field"><span>المدة</span>
          <span class="conv-row">
            <input data-amount inputmode="decimal" maxlength="12" autocomplete="off" value="${esc(fieldNum(c.value))}" dir="ltr" placeholder="${num(0)}">
            <button class="btn ghost conv-unit" data-pick>${name} ${icon('chevron', 16, 'muted')}</button>
          </span></label>
        <p class="conv-head">${headText()}</p>
      </section>
      <section class="group list conv-out">
        ${UNITS.map(
          ([id, uname, short, us]) => `<div class="row ${id === c.unit ? 'on' : ''}">
            <span class="row-label">${uname}<small>${num(short)}</small></span>
            <b class="conv-v" dir="ltr">${show(total / us)}</b>
            <button class="icon-btn ghost" data-copy="${id}" aria-label="نسخ ${uname}">${icon('copy', 18)}</button>
          </div>`
        ).join('')}
      </section>
      <p class="hint center">الشهر والسنة هنا بمتوسطهما في التقويم الميلادي.</p>`;
  };
  // Only the numbers change while typing, so the field keeps its place.
  const update = () => {
    const total = amount(c.value) * unit(c.unit)[3];
    view.querySelectorAll('.conv-out .row').forEach((row, i) => (row.querySelector('.conv-v').textContent = show(total / UNITS[i][3])));
    view.querySelector('.conv-head').textContent = headText();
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
      const to = unit(copy.dataset.copy);
      haptic();
      return copyText(said((amount(c.value) * unit(c.unit)[3]) / to[3], to));
    }
    if (!e.target.closest('[data-pick]')) return;
    haptic();
    openSheet(
      `<div class="pick-list">${UNITS.map(
        ([id, uname, short]) => `<button class="row" data-u="${id}"><span class="row-label">${uname}<small>${num(short)}</small></span>${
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
