// «المسح على الخفين»: a timer from the first wipe to the end of its time, for a resident or a
// traveller, and the rulings of the scholars. The wudu card of the home screen shows it too.

import { countdown, lengthText, num } from '../dates.js';
import { icon } from '../icons.js';
import { DAY, dayGap, khuffNow, momentText } from '../khuff.js';
import { KHUFF_HADITH, KHUFF_QUESTIONS, KHUFF_TERMS } from '../khuff-data.js';
import { quote, QUOTES_NOTE, questions } from '../quotes.js';
import { save, state } from '../store.js';
import { $, confirmSheet, esc, haptic, openSheet, pageHeader } from '../ui.js';

const pad = (n) => String(n).padStart(2, '0');
const ALLOWED = ['يوم وليلة', 'ثلاثة أيام بلياليها'];

export function render(view) {
  let over = null; // whether the page shows the time as over

  const who = (travel) => `<div class="seg-mini wide kf-who" role="group" aria-label="الحال">
    <button class="${travel ? '' : 'on'}" data-travel="0" aria-pressed="${!travel}">مقيم<small>${ALLOWED[0]}</small></button>
    <button class="${travel ? 'on' : ''}" data-travel="1" aria-pressed="${!!travel}">مسافر<small>${ALLOWED[1]}</small></button>
  </div>`;

  const timer = () => {
    const k = khuffNow();
    if (!k) {
      return `<section class="card kf-start">
        <span class="kf-ic">${icon('f-khuff', 58)}</span>
        <p>إذا لبستهما على طهارة ثم توضأت ومسحت أول مرة، فاضغط الزر ليحسب لك المدة.</p>
        ${who(state.khuff.travel)}
        <button class="btn primary wide" data-now>${icon('check', 18)} مسحت الآن</button>
        <button class="btn ghost wide" data-edit>${icon('clock', 18)} مسحت قبل ذلك</button>
      </section>`;
    }
    const rows = `<section class="card kf-set">
      <div class="row"><span class="row-label">أول مسح<small>${momentText(k.from)}</small></span><button class="btn ghost sm" data-edit>${icon('edit', 15)} تعديل</button></div>
      ${who(k.travel)}
      ${k.over ? `<button class="btn primary wide" data-now>${icon('reset', 18)} بدأت مسحاً جديداً الآن</button>` : ''}
      <button class="btn ghost wide" data-end>${icon('close', 18)} ${k.over ? 'إنهاء المؤقّت' : 'خلعت الخفين'}</button>
    </section>`;
    if (k.over) {
      return `<section class="pt-hero need kf-hero">
        <small>${icon('f-khuff', 20)} انتهت ${momentText(k.end)}</small>
        <b>انتهت مدة المسح</b>
        <span>انزعهما، واغسل رجليك في وضوئك القادم</span>
      </section>${rows}`;
    }
    return `<section class="pt-hero kf-hero">
      <small>${icon('f-khuff', 20)} ${k.travel ? 'مسافر' : 'مقيم'}: ${ALLOWED[Number(k.travel)]}</small>
      <b>باقي على انتهاء المسح</b>
      <strong data-left>${countdown(k.left)}</strong>
      <span>تنتهي المدة ${momentText(k.end)}</span>
      <i class="rm-bar"><u data-part style="--p:${k.part}%"></u></i>
    </section>${rows}`;
  };

  const draw = () => {
    over = khuffNow()?.over ?? null;
    $('[data-timer]', view).innerHTML = timer();
  };

  view.innerHTML = `
    ${pageHeader('المسح على الخفين', { back: '#/tools', sub: 'متى تنتهي المدة، وأحكامه بنصوص العلماء' })}
    <div data-timer></div>
    <section class="card kf-terms">
      <h4 class="rl-head">${icon('check', 18)} شروط المسح</h4>
      <ol>${KHUFF_TERMS.list.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
      <details class="sahw-more"><summary>النص ${icon('chevron', 14)}</summary><div class="rl-texts">${KHUFF_TERMS.items.map(quote).join('')}</div></details>
    </section>
    ${questions('أسئلة المسح', KHUFF_QUESTIONS)}
    <section class="card quotes"><h4>${icon('book', 18)} الأدلة</h4>${KHUFF_HADITH.map(quote).join('')}</section>
    <a class="card pt-link" href="#/safar">${icon('f-plane', 24)}<span><b>السفر</b><small>القصر والجمع، ودعاء السفر</small></span>${icon('chevron', 18)}</a>
    ${QUOTES_NOTE}`;
  draw();

  const set = (from, travel = state.khuff.travel) => {
    state.khuff = { from, travel };
    save();
    haptic(from ? 20 : 10);
    draw();
  };

  // The first wipe at an earlier time: the day (as far back as the time allowed goes) and the hour.
  const edit = () => {
    const now = new Date();
    const { travel } = state.khuff;
    const start = new Date(state.khuff.from || now);
    const back = travel ? 3 : 1;
    let gap = Math.min(back, Math.max(0, -dayGap(start)));
    let time = `${pad(start.getHours())}:${pad(start.getMinutes())}`;
    const names = ['اليوم', 'أمس', 'قبل يومين', `قبل ${num(3)} أيام`].slice(0, back + 1);
    const at = () => {
      const [h, m] = time.split(':').map(Number);
      return time ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - gap, h, m).getTime() : NaN;
    };
    openSheet(
      `<div class="chips centered">${names.map((n, i) => `<button class="chip-opt ${i === gap ? 'on' : ''}" data-gap="${i}">${n}</button>`).join('')}</div>
      <label class="field kf-time"><span>ساعة أول مسح</span><input type="time" value="${time}"></label>
      <p class="hint center" data-say></p>
      <div class="sheet-actions"><button class="btn primary wide" data-ok>حفظ</button></div>`,
      (sheet, close) => {
        const say = () => {
          const t = at();
          const bad = !t || t > Date.now();
          const end = t + (travel ? 3 : 1) * DAY;
          $('[data-ok]', sheet).disabled = bad;
          $('[data-say]', sheet).textContent = !t ? 'اختر الساعة.' : bad ? 'هذا الوقت لم يأتِ بعد.' : end <= Date.now() ? `انتهت المدة ${momentText(end)}.` : `تنتهي المدة ${momentText(end)}، بعد ${lengthText(end - Date.now(), true)}.`;
        };
        say();
        sheet.oninput = (e) => {
          if (!e.target.matches('input')) return;
          time = e.target.value;
          say();
        };
        sheet.onclick = (e) => {
          const g = e.target.closest('[data-gap]');
          if (g) {
            gap = Number(g.dataset.gap);
            for (const b of sheet.querySelectorAll('[data-gap]')) b.classList.toggle('on', b === g);
            return say();
          }
          if (!e.target.closest('[data-ok]')) return;
          const t = at();
          if (!t || t > Date.now()) return say();
          close();
          set(t);
        };
      },
      { title: 'متى مسحت أول مرة؟' }
    );
  };

  view.onclick = async (e) => {
    const t = e.target.closest('[data-travel]');
    if (t) return set(state.khuff.from, t.dataset.travel === '1');
    if (e.target.closest('[data-now]')) return set(Date.now());
    if (e.target.closest('[data-edit]')) return edit();
    if (!e.target.closest('[data-end]')) return;
    if (khuffNow()?.over || (await confirmSheet('هل خلعت الخفين؟ يتوقف حساب المدة.', { ok: 'نعم، خلعتهما', danger: false }))) set(0);
  };

  return {
    tick() {
      const k = khuffNow();
      if ((k?.over ?? null) !== over) return draw();
      if (!k || k.over) return;
      $('[data-left]', view).textContent = countdown(k.left);
      $('[data-part]', view).style.setProperty('--p', `${k.part}%`);
    },
  };
}
