// «مؤقّت بومودورو»: focus sessions with a short break after each and a long one after a set,
// and the screen that sets how long each of the three is (a custom timer, or a ready plan).
// The countdown itself lives in js/timers.js, so it keeps running around the app.

import { counted, nounOf, num } from '../dates.js';
import { icon } from '../icons.js';
import { save } from '../store.js';
import {
  pausePomo,
  pomo,
  pomoLeft,
  pomoLength,
  pomoRunning,
  pomoToday,
  POMO_DEFAULTS,
  POMO_PHASES,
  POMO_PLANS,
  resetPomo,
  setPomoMode,
  skipPomo,
  startPomo,
  unlockAudio,
} from '../timers.js';
import { haptic, pageHeader, ring, toast, toggle } from '../ui.js';

const mmss = (sec) => num(`${Math.floor(Math.max(0, sec) / 60)}:${String(Math.max(0, sec) % 60).padStart(2, '0')}`);
// The lengths the user can set: [key, name, icon, least, most].
const LENGTHS = [
  ['focus', 'تركيز', 'brain', 5, 120],
  ['short', 'استراحة قصيرة', 'cup', 1, 30],
  ['long', 'استراحة طويلة', 'leaf', 5, 60],
];
// The plan whose three lengths are the ones set now, if any.
const currentPlan = (p) => POMO_PLANS.find(([, , v]) => v.focus === p.focus && v.short === p.short && v.long === p.long);

// ---- The timer ----

export function render(view) {
  const draw = () => {
    const p = pomo();
    const left = pomoLeft(p);
    const running = pomoRunning(p);
    const total = pomoLength(p) * 60;
    const phase = POMO_PHASES[p.mode];
    const t = pomoToday();
    const started = !!(p.end || p.paused);
    const say = running
      ? p.mode === 'focus'
        ? 'شيء واحد حتى ينتهي الوقت'
        : 'استرح، ثم ارجع'
      : p.paused
        ? 'المؤقّت متوقف'
        : p.mode === 'focus'
          ? 'جاهز للتركيز'
          : 'جاهز للاستراحة';
    view.innerHTML = `
      ${pageHeader('مؤقّت بومودورو', {
        back: '#/tools',
        sub: 'اعمل بتركيز مدةً معلومة، ثم استرح',
        actions: `<a class="icon-btn ghost" href="#/pomodoro/time" aria-label="مدة المؤقّت">${icon('clock', 22)}</a>`,
      })}
      <section class="pomo mode-${p.mode}">
        <span class="pomo-phase">${icon(phase.icon, 20)} ${phase.name}<small>${running ? 'يعمل' : p.paused ? 'متوقف' : 'جاهز'}</small></span>
        <div class="pomo-ring">
          <span data-ring>${ring(1 - left / total, 232, 12)}</span>
          <b data-left>${mmss(left)}</b>
          <small data-say>${say}</small>
        </div>
        <div class="pomo-dots" aria-hidden="true">${dots(p)}</div>
        <div class="walk-actions">
          <button class="btn ghost" data-reset aria-label="إعادة" ${started ? '' : 'disabled'}>${icon('reset', 18)}</button>
          <button class="btn primary" data-go>${icon(running ? 'pause' : 'play', 18)} ${running ? 'إيقاف مؤقت' : p.paused ? 'متابعة' : p.mode === 'focus' ? 'ابدأ التركيز' : 'ابدأ الاستراحة'}</button>
          <button class="btn ghost" data-skip aria-label="تخطّي المرحلة">${icon('next', 18)}</button>
        </div>
      </section>

      <h3 class="section-title">${icon('layers', 18)} وضع المؤقّت
        <a class="link" href="#/pomodoro/time">${icon('gear', 15)} المدة</a></h3>
      <div class="pomo-modes">
        ${Object.entries(POMO_PHASES)
          .map(
            ([k, m]) => `<button class="pomo-mode ${p.mode === k ? 'on' : ''}" data-mode="${k}">
              <span class="pomo-mode-ic">${icon(m.icon, 22)}</span>
              <b>${m.name}</b><small>${counted(p[m.len], 'دقيقة واحدة', 'دقيقتان', 'دقائق', 'دقيقة')}</small></button>`
          )
          .join('')}
      </div>

      <div class="pomo-stats">
        <div><small>${icon('check', 15)} جلسات اليوم</small><b data-done>${num(t.done)}</b></div>
        <div><small>${icon('clock', 15)} دقائق التركيز</small><b data-min>${num(t.minutes)}</b></div>
      </div>
      <p class="hint center">افعل شيئاً واحداً حتى ينتهي الوقت، ثم استرح. وبعد ${counted(Math.max(2, p.every || 4), 'جلسة', 'جلستي', 'جلسات', 'جلسة')} تركيز تأتي استراحة طويلة.
        والمؤقّت يمضي وأنت تتنقّل في التطبيق.</p>`;
  };
  // One dot for every focus session of the set; the one being worked on is bigger.
  const dots = (p) => {
    const every = Math.max(2, p.every || 4);
    const at = ((p.round || 1) - 1) % every;
    return Array.from({ length: every }, (_, i) => `<i class="${i < at ? 'on' : i === at ? 'now' : ''}"></i>`).join('');
  };
  draw();

  let shape = '';
  view.onclick = (e) => {
    const m = e.target.closest('[data-mode]');
    if (m) {
      haptic();
      setPomoMode(m.dataset.mode);
      return draw();
    }
    if (e.target.closest('[data-go]')) {
      unlockAudio();
      haptic();
      pomoRunning() ? pausePomo() : startPomo();
      return draw();
    }
    if (e.target.closest('[data-reset]')) {
      haptic();
      resetPomo();
      return draw();
    }
    if (e.target.closest('[data-skip]')) {
      haptic();
      skipPomo();
      return draw();
    }
  };
  return {
    tick() {
      const p = pomo();
      const now = `${p.mode}${p.end}${p.paused}${p.round}`;
      if (now !== shape) {
        shape = now;
        return draw();
      }
      const left = pomoLeft(p);
      view.querySelector('[data-left]').textContent = mmss(left);
      view.querySelector('[data-ring]').innerHTML = ring(1 - left / (pomoLength(p) * 60), 232, 12);
    },
    destroy: () => (view.onclick = null),
  };
}

// ---- Its lengths ----

export function renderDuration(view) {
  const limit = (key, v) => {
    if (key === 'every') return Math.max(2, Math.min(8, v));
    const [, , , lo, hi] = LENGTHS.find(([k]) => k === key);
    return Math.max(lo, Math.min(hi, v));
  };
  const stepper = (key, label, value, unit, lo, hi) => `<span class="stepper">
      <button data-step="-1" data-key="${key}" aria-label="إنقاص ${label}" ${value <= lo ? 'disabled' : ''}>${icon('minus', 17)}</button>
      <b>${num(value)}</b><small>${unit}</small>
      <button data-step="1" data-key="${key}" aria-label="زيادة ${label}" ${value >= hi ? 'disabled' : ''}>${icon('plus', 17)}</button>
    </span>`;
  const draw = () => {
    const p = pomo();
    const plan = currentPlan(p);
    view.innerHTML = `
      ${pageHeader('مدة المؤقّت', { back: '#/pomodoro', sub: 'اضبط مدة التركيز والاستراحة على إيقاعك' })}
      <div class="group pomo-set">
        <h4>مؤقّت مخصص</h4>
        ${LENGTHS.map(
          ([key, name, ic, lo, hi]) => `<div class="row">
            <span class="row-icon">${icon(ic, 20)}</span>
            <span class="row-label">${name}</span>
            ${stepper(key, name, p[key], nounOf(p[key], 'دقيقة', 'دقائق', 'دقيقة'), lo, hi)}
          </div>`
        ).join('')}
        <div class="row">
          <span class="row-icon">${icon('layers', 20)}</span>
          <span class="row-label">الاستراحة الطويلة بعد</span>
          ${stepper('every', 'عدد الجلسات', Math.max(2, p.every || 4), nounOf(Math.max(2, p.every || 4), 'جلسة', 'جلسات', 'جلسة'), 2, 8)}
        </div>
        <div class="row">
          <span class="row-icon">${icon('play', 20)}</span>
          <span class="row-label">بدء المرحلة التالية تلقائياً<small>تبدأ الاستراحة بعد التركيز بلا ضغط زر</small></span>
          ${toggle('auto', p.auto !== false, 'بدء المرحلة التالية تلقائياً')}
        </div>
      </div>

      <h3 class="section-title">${icon('bookmark', 18)} خطط جاهزة</h3>
      <section class="cat-grid">
        ${POMO_PLANS.map(
          ([id, name, v]) => `<button class="cat plan tone-indigo ${plan && plan[0] === id ? 'on' : ''}" data-plan="${id}">
            <div class="cat-text"><b>${name}</b><span>تركيز ${num(v.focus)} · استراحة ${num(v.short)} · استراحة طويلة ${num(v.long)} (بالدقائق)</span></div>
            ${plan && plan[0] === id ? `<span class="plan-on">${icon('check', 16)}</span>` : icon('chevron', 18, 'muted')}</button>`
        ).join('')}
      </section>
      <button class="btn ghost wide" data-restore>${icon('reset', 18)} استعادة المدة الافتراضية</button>
      <p class="hint center">المدة تُحفظ على جهازك، وتُطبَّق على المرحلة القادمة. والمرحلة التي لم تبدأ بعد تأخذ المدة الجديدة فوراً.</p>`;
  };
  draw();

  view.onclick = (e) => {
    const p = pomo();
    const step = e.target.closest('[data-step]');
    if (step) {
      const key = step.dataset.key;
      p[key] = limit(key, (key === 'every' ? Math.max(2, p.every || 4) : p[key]) + Number(step.dataset.step));
      // A phase that has not started shows its new length at once.
      if (!p.end && !p.paused) resetPomo();
      save();
      haptic();
      return draw();
    }
    const plan = e.target.closest('[data-plan]');
    if (plan) {
      const found = POMO_PLANS.find(([id]) => id === plan.dataset.plan);
      if (!found) return;
      Object.assign(p, found[2]);
      if (!p.end && !p.paused) resetPomo();
      save();
      haptic();
      toast(`${icon('check', 18)} ${found[1]}`);
      return draw();
    }
    if (e.target.closest('[data-restore]')) {
      Object.assign(p, POMO_DEFAULTS, { every: 4 });
      if (!p.end && !p.paused) resetPomo();
      save();
      haptic();
      toast(`${icon('reset', 18)} عادت المدة الافتراضية`);
      return draw();
    }
  };
  view.onchange = (e) => {
    if (!e.target.matches('[name="auto"]')) return;
    pomo().auto = e.target.checked;
    save();
  };
  return { destroy: () => ((view.onclick = null), (view.onchange = null)) };
}
