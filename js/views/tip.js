// «حاسبة البقشيش»: the tip on a bill, and the share of each person when it is split.

import { num, toLatin } from '../dates.js';
import { icon } from '../icons.js';
import { save, state } from '../store.js';
import { esc, haptic, openSheet, pageHeader } from '../ui.js';

const CURRENCIES = [
  ['SAR', 'ر.س', 'ريال سعودي'],
  ['AED', 'د.إ', 'درهم إماراتي'],
  ['KWD', 'د.ك', 'دينار كويتي'],
  ['QAR', 'ر.ق', 'ريال قطري'],
  ['BHD', 'د.ب', 'دينار بحريني'],
  ['OMR', 'ر.ع', 'ريال عماني'],
  ['EGP', 'ج.م', 'جنيه مصري'],
  ['JOD', 'د.أ', 'دينار أردني'],
  ['USD', '$', 'دولار أمريكي'],
  ['EUR', '€', 'يورو'],
  ['TRY', '₺', 'ليرة تركية'],
];
const PERCENTS = [10, 15, 18, 20];
const tip = () => (state.tools.tip ??= { currency: 'SAR', pct: 15, custom: 0, people: 1, bill: '' });
const money = (v) => num((Math.round(v * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const amount = (s) => Math.max(0, Number(toLatin(String(s)).replace(/[٬,\s]/g, '')) || 0);
const symbol = (id) => (CURRENCIES.find(([c]) => c === id) || CURRENCIES[0])[1];

export function render(view) {
  const t = tip();
  const sums = () => {
    const bill = amount(t.bill);
    const pct = t.custom > 0 ? t.custom : t.pct;
    const value = (bill * pct) / 100;
    const people = Math.max(1, t.people || 1);
    return { bill, pct, value, total: bill + value, each: (bill + value) / people, people };
  };
  const draw = () => {
    const s = sums();
    const cur = symbol(t.currency);
    view.innerHTML = `
      ${pageHeader('حاسبة البقشيش', { back: '#/tools', sub: 'احسب الإكرامية، وقسّم الفاتورة على الحاضرين' })}
      <section class="card tip-in">
        <label class="field"><span>قيمة الفاتورة</span>
          <span class="conv-row">
            <input data-bill inputmode="decimal" value="${esc(toLatin(t.bill))}" dir="ltr" placeholder="0.00">
            <button class="btn ghost conv-unit" data-cur>${cur} ${icon('chevron', 16, 'muted')}</button>
          </span></label>
      </section>

      <section class="card">
        <div class="card-head"><h2>نسبة البقشيش</h2><b class="tip-pct">${num(s.pct)}٪</b></div>
        <div class="chips centered">
          ${PERCENTS.map((p) => `<button class="chip-opt ${!t.custom && t.pct === p ? 'on' : ''}" data-pct="${p}">${num(p)}٪</button>`).join('')}
        </div>
        <div class="row">
          <span class="row-label">نسبة أخرى<small>اكتب النسبة التي تريدها</small></span>
          <span class="tip-custom"><input data-custom inputmode="decimal" dir="ltr" value="${t.custom || ''}" placeholder="0"><small>٪</small></span>
        </div>
        <div class="row">
          <span class="row-icon">${icon('f-person_heart', 20)}</span>
          <span class="row-label">عدد الأشخاص<small>لقسمة الفاتورة</small></span>
          <span class="stepper">
            <button data-people="-1" aria-label="إنقاص" ${s.people <= 1 ? 'disabled' : ''}>${icon('minus', 17)}</button>
            <b>${num(s.people)}</b>
            <button data-people="1" aria-label="زيادة" ${s.people >= 50 ? 'disabled' : ''}>${icon('plus', 17)}</button>
          </span>
        </div>
      </section>

      <section class="card tip-out">
        <div><small>البقشيش</small><b data-o="value">${money(s.value)}</b><i>${cur}</i></div>
        <div class="total"><small>الإجمالي</small><b data-o="total">${money(s.total)}</b><i>${cur}</i></div>
        <div class="each"><small>نصيب كل شخص</small><b data-o="each">${money(s.each)}</b><i>${cur}</i></div>
      </section>
      <p class="hint center">البقشيش عطيّة للعامل على حسن خدمته، لا تدخل في ثمن الطعام. وإن كانت الخدمة محسوبة في الفاتورة فلا يلزمك غيرها.</p>`;
  };
  // While typing, only the three sums and the percentage change.
  const update = () => {
    const s = sums();
    for (const [k, v] of Object.entries({ value: s.value, total: s.total, each: s.each })) {
      view.querySelector(`[data-o="${k}"]`).textContent = money(v);
    }
    view.querySelector('.tip-pct').textContent = `${num(s.pct)}٪`;
  };

  draw();
  view.oninput = (e) => {
    if (e.target.matches('[data-bill]')) t.bill = e.target.value;
    else if (e.target.matches('[data-custom]')) t.custom = Math.max(0, Math.min(100, amount(e.target.value)));
    else return;
    save();
    update();
    if (e.target.matches('[data-custom]')) view.querySelectorAll('[data-pct]').forEach((b) => b.classList.toggle('on', !t.custom && Number(b.dataset.pct) === t.pct));
  };
  view.onclick = (e) => {
    const p = e.target.closest('[data-pct]');
    if (p) {
      t.pct = Number(p.dataset.pct);
      t.custom = 0;
      save();
      haptic();
      return draw();
    }
    const n = e.target.closest('[data-people]');
    if (n) {
      t.people = Math.max(1, Math.min(50, Math.max(1, t.people || 1) + Number(n.dataset.people)));
      save();
      haptic();
      return draw();
    }
    if (!e.target.closest('[data-cur]')) return;
    haptic();
    openSheet(
      `<div class="pick-list">${CURRENCIES.map(
        ([id, sym, name]) => `<button class="row" data-c="${id}"><span class="row-label">${name}<small>${sym}</small></span>${
          id === t.currency ? icon('check', 18) : ''
        }</button>`
      ).join('')}</div>`,
      (sheet, close) => {
        sheet.onclick = (ev) => {
          const c = ev.target.closest('[data-c]');
          if (!c) return;
          t.currency = c.dataset.c;
          save();
          close();
          draw();
        };
      },
      { title: 'اختر العملة' }
    );
  };
  return { destroy: () => ((view.oninput = null), (view.onclick = null)) };
}
