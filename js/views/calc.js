// Two everyday tools: the Saudi VAT calculator (15%) and a stopwatch with a countdown timer.

import { amount, fieldNum, money, num } from '../dates.js';
import { icon } from '../icons.js';
import { save, state } from '../store.js';
import { chime, holdAwake, unlockAudio } from '../timers.js';
import { esc, haptic, pageHeader, toast } from '../ui.js';

const RATE = 0.15;

// «حاسبة ضريبة القيمة المضافة»: add 15% to a price, or take it out of a price that includes it.
export function renderVat(view) {
  let mode = 'add';
  let value = '';
  const draw = () => {
    const a = amount(value);
    const net = mode === 'add' ? a : a / (1 + RATE);
    const vat = net * RATE;
    const total = net + vat;
    view.innerHTML = `
      ${pageHeader('حاسبة الضريبة', { back: '#/tools', sub: 'ضريبة القيمة المضافة في السعودية ١٥٪' })}
      <section class="card vt">
        <div class="seg-tabs">
          <button class="${mode === 'add' ? 'on' : ''}" data-mode="add">إضافتها <span class="nw">(× ١٫١٥)</span></button>
          <button class="${mode === 'out' ? 'on' : ''}" data-mode="out">استخراجها <span class="nw">(÷ ١٫١٥)</span></button>
        </div>
        <label class="field"><span>${mode === 'add' ? 'المبلغ قبل الضريبة (ر.س)' : 'المبلغ شامل الضريبة (ر.س)'}</span>
          <input data-amount inputmode="decimal" maxlength="14" autocomplete="off" placeholder="${num('0.00')}" value="${esc(fieldNum(value))}" dir="ltr"></label>
        <div class="vt-out">
          <div><small>قبل الضريبة</small><b data-o="net">${money(net)}</b></div>
          <div class="vat"><small>الضريبة ١٥٪</small><b data-o="vat">${money(vat)}</b></div>
          <div class="tot"><small>الإجمالي</small><b data-o="total">${money(total)}</b></div>
        </div>
      </section>
      <section class="card vt-table">
        <h3>${icon('grid', 18)} جدول سريع</h3>
        <table><thead><tr><th>المبلغ</th><th>الضريبة</th><th>الإجمالي</th></tr></thead><tbody>
          ${[100, 500, 1000, 5000, 10000].map((n) => `<tr><td>${money(n)}</td><td class="vat">${money(n * RATE)}</td><td class="tot">${money(n * (1 + RATE))}</td></tr>`).join('')}
        </tbody></table>
      </section>`;
  };
  const update = () => {
    const a = amount(value);
    const net = mode === 'add' ? a : a / (1 + RATE);
    const out = { net, vat: net * RATE, total: net * (1 + RATE) };
    for (const k in out) view.querySelector(`[data-o="${k}"]`).textContent = money(out[k]);
  };
  draw();
  view.oninput = (e) => {
    if (!e.target.matches('[data-amount]')) return;
    value = e.target.value;
    update();
  };
  view.onclick = (e) => {
    const m = e.target.closest('[data-mode]');
    if (!m) return;
    mode = m.dataset.mode;
    draw();
  };
  return { destroy: () => ((view.oninput = null), (view.onclick = null)) };
}

// «ساعة إيقاف ومؤقّت»: a stopwatch with laps, and a countdown with a sound at its end.
const pad = (n) => String(n).padStart(2, '0');
const fmt = (ms, cs = true) => {
  const t = Math.max(0, ms);
  const h = Math.floor(t / 3600000);
  const m = Math.floor((t % 3600000) / 60000);
  const s = Math.floor((t % 60000) / 1000);
  return num(`${h ? `${pad(h)}:` : ''}${pad(m)}:${pad(s)}${cs ? `.${pad(Math.floor((t % 1000) / 10))}` : ''}`);
};
// Both are kept with the app's data (state.tools.watch), so they go on if the phone closes the app: the
// stopwatch counts from `start`, over what was counted before it (`acc`); the timer runs to `end`, or
// stands at `left` of its `total`.
const W = () => state.tools.watch;
let tab = 'watch';

// A tap felt and heard on every button; the last seconds of the timer tick, its end rings.
const cue = (n = 1, ms = 15) => {
  haptic(ms, true, true);
  chime(Array.from({ length: n }, (_, i) => i * 0.16), false);
};

// The timer's last three seconds and its end are timed here, not by the page, so they sound
// wherever the user is in the app (on the other tab, or another page).
let alarm = 0;
let beeps = [];
let onRing = null; // the page's redraw, while it is open
const over = () => {
  Object.assign(W(), { end: 0, left: W().total });
  save();
};
const ring = () => {
  over();
  holdAwake('timer', false);
  chime([0, 0.35, 0.7, 1.05, 1.6, 1.95, 2.3, 2.65]);
  haptic(150, true, true);
  setTimeout(() => haptic(150, true, true), 900);
  setTimeout(() => haptic(150, true, true), 1800);
  onRing?.();
};
const arm = () => {
  clearTimeout(alarm);
  beeps.forEach(clearTimeout);
  beeps = [];
  holdAwake('timer', !!W().end); // a phone asleep would not ring
  if (!W().end) return;
  const l = W().end - Date.now();
  for (const s of [3, 2, 1]) if (l - s * 1000 > 0) beeps.push(setTimeout(() => cue(1, 20), l - s * 1000));
  alarm = setTimeout(ring, Math.max(0, l));
};
// The app opened again: a timer still running goes on, one that ended meanwhile is over.
if (W().end > Date.now()) arm();
else if (W().end) over();

export function renderStopwatch(view) {
  let raf = 0;
  const running = () => (tab === 'watch' ? !!W().start : !!W().end);
  const elapsed = () => W().acc + (W().start ? Date.now() - W().start : 0);
  const left = () => (W().end ? W().end - Date.now() : W().left);
  const draw = () => {
    const r = running();
    const w = W();
    const part = (label, name, value) => `<label class="field"><span>${label}</span><input inputmode="numeric" maxlength="4" autocomplete="off" data-set="${name}" value="${fieldNum(value)}"></label>`;
    view.innerHTML = `
      ${pageHeader('مؤقّت وعدّاد', { back: '#/tools' })}
      <section class="card stw">
        <div class="seg-tabs">
          <button class="${tab === 'watch' ? 'on' : ''}" data-stab="watch">العدّاد${w.start && tab !== 'watch' ? ' •' : ''}</button>
          <button class="${tab === 'timer' ? 'on' : ''}" data-stab="timer">المؤقّت${w.end && tab !== 'timer' ? ' •' : ''}</button>
        </div>
        <div class="stw-face" data-face>${tab === 'watch' ? fmt(elapsed()) : fmt(left(), false)}</div>
        ${tab === 'timer' && !r ? `<div class="stw-set">
            ${part('ساعات', 'h', Math.floor(w.left / 3600000))}
            ${part('دقائق', 'm', Math.floor((w.left % 3600000) / 60000))}
            ${part('ثوانٍ', 's', Math.floor((w.left % 60000) / 1000))}
          </div>` : ''}
        <div class="stw-btns">
          <button class="btn primary" data-go>${icon(r ? 'pause' : 'play', 18)} ${r ? 'إيقاف' : 'ابدأ'}</button>
          ${tab === 'watch' && r ? `<button class="btn ghost" data-lap>${icon('plus', 18)} لفة</button>` : ''}
          <button class="btn ghost" data-reset>${icon('reset', 18)} إعادة</button>
        </div>
        ${tab === 'watch' && w.laps.length ? `<ol class="stw-laps">${w.laps.map((l, i) => `<li><span>لفة ${num(i + 1)}</span><b>${fmt(l)}</b></li>`).reverse().join('')}</ol>` : ''}
      </section>`;
    loop();
  };
  // The face moves only while something counts.
  const loop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    if (!W().start && !W().end) return;
    const step = () => {
      const f = view.querySelector('[data-face]');
      if (!f) return;
      f.textContent = tab === 'watch' ? fmt(elapsed()) : fmt(left(), false);
      raf = requestAnimationFrame(step);
    };
    step();
  };
  onRing = draw;
  draw();
  // The length typed in the three fields («٩٠ دقيقة» too), up to a day; its face follows it.
  const readSet = () => {
    const v = (k) => Math.floor(amount(view.querySelector(`[data-set="${k}"]`)?.value));
    W().left = W().total = Math.min(86399, v('h') * 3600 + v('m') * 60 + v('s')) * 1000;
    save();
    view.querySelector('[data-face]').textContent = fmt(W().left, false);
  };
  view.onclick = (e) => {
    const t = e.target.closest('[data-stab]');
    if (t) {
      tab = t.dataset.stab;
      return draw();
    }
    const w = W();
    if (e.target.closest('[data-go]')) {
      if (tab === 'timer' && !w.end && !w.left) return toast('اكتب مدة المؤقّت');
      unlockAudio();
      cue(running() ? 2 : 1);
      if (tab === 'watch') {
        w.acc = elapsed();
        w.start = w.start ? 0 : Date.now();
      } else {
        w.left = Math.max(0, left());
        w.end = w.end ? 0 : Date.now() + w.left;
      }
      save();
      arm();
      return draw();
    }
    if (e.target.closest('[data-lap]')) {
      cue(1, 25);
      w.laps.push(elapsed() - w.laps.reduce((a, b) => a + b, 0));
      save();
      return draw();
    }
    if (e.target.closest('[data-reset]')) {
      unlockAudio();
      cue(3, 30);
      if (tab === 'watch') Object.assign(w, { start: 0, acc: 0, laps: [] });
      else Object.assign(w, { end: 0, left: w.total });
      save();
      arm();
      return draw();
    }
  };
  view.oninput = (e) => {
    if (e.target.matches('[data-set]')) readSet();
  };
  return { destroy: () => {
    cancelAnimationFrame(raf);
    onRing = null;
    view.onclick = view.oninput = null;
  } };
}
