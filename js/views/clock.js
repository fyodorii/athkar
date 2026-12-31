// «الساعة»: a clock to fill the screen, for a desk or a bedside. Three faces (plain, digital
// and flip), with its size, its colours and what it shows. Full screen keeps the display awake.

import { GREG_MONTHS, hijriText, num, weekday } from '../dates.js';
import { icon } from '../icons.js';
import { save, state } from '../store.js';
import { keepAwake } from '../timers.js';
import { today } from '../today.js';
import { $, cover, haptic, onBack, pageHeader, toggle } from '../ui.js';

// [id, name, icon]
const STYLES = [
  ['plain', 'بسيطة', 'clock'],
  ['digital', 'رقمية', 'hash'],
  ['flip', 'قلّابة', 'layers'],
];
// The colours offered for the background and for the time ('' = the app's colour).
const SWATCHES = [
  ['#000000', 'أسود'],
  ['#ffffff', 'أبيض'],
  ['', 'لون التطبيق'],
];

const clock = () => (state.tools.clock ??= { style: 'plain', size: 1.5, seconds: true, date: true, bg: '#000000', ink: '' });
// The app's colour, for a swatch left empty.
const accent = () => getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#2f6bd8';
const colour = (v) => (v ? v : accent());
// How bright a colour is (0–1), and how far two of them stand apart (WCAG's contrast ratio).
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const light = (hex) => {
  const [r, g, b] = rgb(hex).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const apart = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
// The tick on a swatch: white, or dark where white would be lost.
const tick = (hex) => (apart(hex, '#ffffff') < 2.6 ? '#14211d' : '#ffffff');
// The time in the app's colour: moved towards white (or black, on a light ground) until it reads
// well on the background chosen. The light theme's colours are too dark for a black screen.
function inkOn(bg) {
  const to = light(bg) < 0.3 ? 255 : 0;
  const from = rgb(accent());
  let hex = accent();
  for (let k = 1; k <= 20 && apart(hex, bg) < 7; k++) hex = '#' + from.map((v) => Math.round(v + ((to - v) * k) / 20).toString(16).padStart(2, '0')).join('');
  return hex;
}
const inkOf = (c) => c.ink || inkOn(colour(c.bg));
const pad = (n) => String(n).padStart(2, '0');

// The time now, in the parts a face draws.
function parts() {
  const d = new Date();
  const h24 = state.settings.clock24;
  const h = h24 ? d.getHours() : d.getHours() % 12 || 12;
  return {
    h: num(pad(h)),
    m: num(pad(d.getMinutes())),
    s: num(pad(d.getSeconds())),
    period: h24 ? '' : d.getHours() < 12 ? 'ص' : 'م',
  };
}
// The date line: the weekday with the Hijri date, as the rest of the app writes them.
function dateLine() {
  const day = today().day;
  return `${weekday(day)} · ${hijriText(day, state.settings.hijriAdjust)} · ${num(day.d)} ${GREG_MONTHS[day.m - 1]}`;
}

// The face itself, drawn into `.clock-face`. Everything inside `.clock-fit` is sized in em, so
// `fit()` can grow it to fill its box whatever the screen's orientation.
function face(c = clock()) {
  const p = parts();
  const date = c.date ? `<span class="clock-date">${dateLine()}</span>` : '';
  const extra = (c.seconds ? `<u>${p.s}</u>` : '') + (p.period ? `<span class="clock-period">${p.period}</span>` : '');
  if (c.style === 'flip') {
    const card = (v) => `<span class="flip-card">${v}</span>`;
    return `<div class="clock-fit"><div class="clock-flip">${[p.h, p.m, ...(c.seconds ? [p.s] : [])].map(card).join('')}</div>
      ${p.period ? `<span class="clock-period">${p.period}</span>` : ''}</div>${date}`;
  }
  const digital = c.style === 'digital';
  return `<div class="clock-fit"><div class="clock-time ${digital ? 'digital' : ''}">
      <b><span>${p.h}</span><i>:</i><span>${p.m}</span></b>${extra ? `<em>${extra}</em>` : ''}
    </div></div>${date}`;
}

// How much of its box the time fills, from the size slider (80–220٪).
const fill = (size) => Math.min(0.96, Math.max(0.4, 0.45 + ((size - 0.8) / 1.4) * 0.5));

// Sizes the face to its box: stacked (hours over minutes) when the box is tall, in a row when
// it is wide, then scaled so the time takes the same share of the box either way.
function fit(el, size) {
  const box = el.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const cs = getComputedStyle(el);
  const W = box.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const H = box.height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  el.classList.toggle('tall', H > W * 1.15);
  const inner = el.querySelector('.clock-fit');
  const date = el.querySelector('.clock-date');
  if (!inner) return;
  const base = Math.min(W, H) / 4;
  if (date) date.style.fontSize = `${Math.max(12, Math.min(W / 24, H / 14, 34))}px`;
  const room = H - (date ? date.offsetHeight + parseFloat(cs.rowGap || 0) : 0);
  inner.style.fontSize = `${base}px`;
  const w = inner.scrollWidth;
  const h = inner.scrollHeight;
  if (!w || !h) return;
  const k = Math.min((W * fill(size)) / w, (room * fill(size)) / h);
  inner.style.fontSize = `${Math.max(8, base * k)}px`;
}

export function render(view) {
  const c = clock();
  let full = null; // the full-screen layer while it is open
  let settled = null; // the wait for Android's back button
  let timer = 0;

  const faceStyle = () => `background:${colour(c.bg)};color:${inkOf(c)}`;
  const draw = () => {
    view.innerHTML = `
      ${pageHeader('الساعة', { back: '#/tools', sub: 'ساعة بملء الشاشة، للمكتب والليل' })}
      <section class="card clock-card">
        <div class="card-head"><h2>${icon('clock', 18)} معاينة</h2><small class="muted">${STYLES.find(([id]) => id === c.style)[1]}</small></div>
        <div class="clock-face preview" data-face style="${faceStyle()}">${face(c)}</div>
      </section>

      <h3 class="section-title">${icon('palette', 18)} نمط الساعة</h3>
      <div class="clock-styles">
        ${STYLES.map(
          ([id, name, ic]) => `<button class="clock-style ${c.style === id ? 'on' : ''}" data-style="${id}">
            <span class="clock-style-ic">${icon(ic, 22)}</span><b>${name}</b></button>`
        ).join('')}
      </div>

      <div class="group">
        <div class="row">
          <span class="row-icon">${icon('type', 20)}</span>
          <span class="row-label">حجم الوقت<small data-size>${num(Math.round(c.size * 100))}٪</small></span>
        </div>
        <div class="row sub slider-row">
          <small>أ</small>
          <input type="range" min="80" max="220" step="10" value="${Math.round(c.size * 100)}" data-range aria-label="حجم الوقت">
          <big>أ</big>
        </div>
        <div class="row">
          <span class="row-icon">${icon('clock', 20)}</span>
          <span class="row-label">نظام ٢٤ ساعة<small>يُطبَّق على التطبيق كله</small></span>
          ${toggle('clock24', state.settings.clock24, 'نظام ٢٤ ساعة')}
        </div>
        <div class="row">
          <span class="row-icon">${icon('timer', 20)}</span>
          <span class="row-label">إظهار الثواني</span>
          ${toggle('seconds', c.seconds, 'إظهار الثواني')}
        </div>
        <div class="row">
          <span class="row-icon">${icon('calendar', 20)}</span>
          <span class="row-label">إظهار التاريخ<small>اليوم والتاريخ</small></span>
          ${toggle('date', c.date, 'إظهار التاريخ')}
        </div>
      </div>

      <h3 class="section-title">${icon('palette', 18)} ألوان العرض</h3>
      <div class="group">
        ${['bg', 'ink']
          .map(
            (k) => `<div class="row">
              <span class="row-label">${k === 'bg' ? 'لون الخلفية' : 'لون الوقت'}</span>
              <span class="swatches">
                ${SWATCHES.map(
                  ([v, name]) => `<button class="swatch ${c[k] === v ? 'on' : ''}" data-col="${k}" data-v="${v}"
                    style="background:${v || accent()};color:${tick(v || accent())}" aria-label="${name}">${c[k] === v ? icon('check', 14) : ''}</button>`
                ).join('')}
                <label class="swatch custom ${SWATCHES.every(([v]) => v !== c[k]) ? 'on' : ''}" style="background-color:${colour(c[k])};color:${tick(colour(c[k]))}" aria-label="لون مخصص">
                  <input type="color" data-colin="${k}" value="${colour(c[k])}">${SWATCHES.every(([v]) => v !== c[k]) ? icon('check', 14) : ''}</label>
              </span>
            </div>`
          )
          .join('')}
      </div>

      <button class="btn primary wide" data-full>${icon('fullscreen', 18)} ملء الشاشة</button>
      <p class="hint center">ملء الشاشة يُبقي الشاشة مضاءة، فتستعمل الجهاز ساعةَ مكتب في الوضع الطولي أو العرضي. اضغط على الشاشة لتظهر أزرار الإغلاق.</p>`;
  };

  // ---- Full screen ----
  const openFull = () => {
    full = document.createElement('div');
    full.className = 'clock-full';
    for (const [k, v] of [['role', 'dialog'], ['aria-modal', 'true'], ['aria-label', 'الساعة بملء الشاشة']]) full.setAttribute(k, v);
    full.innerHTML = `<button class="icon-btn ghost clock-close" data-close aria-label="إغلاق">${icon('close', 22)}</button>
      <div class="clock-face" data-face style="${faceStyle()}">${face(c)}</div>`;
    full.close = closeFull; // for the Escape key (js/app.js)
    settled = onBack(closeFull);
    document.body.appendChild(full);
    cover();
    document.body.classList.add('sheet-open');
    paint(true);
    full.querySelector('[data-close]').onclick = closeFull;
    full.querySelector('[data-close]').focus({ preventScroll: true });
    // Tapping the face hides the close button, then shows it again.
    full.onclick = (e) => {
      if (e.target.closest('[data-close]')) return;
      full.classList.toggle('bare');
    };
    keepAwake(true);
    // On Android it also turns with the phone, though the app itself is kept upright (manifest).
    document.documentElement
      .requestFullscreen?.()
      .then(() => (full ? screen.orientation?.lock?.('any') : document.exitFullscreen())) // closed meanwhile
      .catch(() => {});
  };
  // Left by the system's own way (Escape, a swipe): the clock goes with it.
  const onFull = () => document.fullscreenElement || closeFull();
  const closeFull = () => {
    if (!full) return;
    full.remove();
    full = null;
    settled();
    cover();
    $('[data-full]', view)?.focus({ preventScroll: true });
    document.body.classList.remove('sheet-open');
    if (!state.settings.awake) keepAwake(false);
    if (!document.fullscreenElement) return;
    screen.orientation?.unlock?.();
    document.exitFullscreen?.().catch(() => {});
  };

  // The size is worked out again only when something that changes it does (the face, a
  // setting, the screen turning).
  const faces = () => document.querySelectorAll('[data-face]');
  const paint = (again) => {
    for (const el of faces()) {
      // Each second only the digits change, so the sizes worked out last time carry over.
      const keep = [el.querySelector('.clock-fit')?.style.fontSize, el.querySelector('.clock-date')?.style.fontSize];
      el.innerHTML = face(c);
      el.setAttribute('style', faceStyle());
      if (again === true || !keep[0]) fit(el, c.size);
      else {
        el.querySelector('.clock-fit').style.fontSize = keep[0];
        const d = el.querySelector('.clock-date');
        if (d && keep[1]) d.style.fontSize = keep[1];
        else if (d) fit(el, c.size);
      }
    }
  };
  const onResize = () => paint(true);
  window.addEventListener('resize', onResize);
  document.addEventListener('fullscreenchange', onFull);

  draw();
  paint(true);
  document.fonts?.ready.then(() => faces().length && paint(true)); // measured again in its own font
  timer = setInterval(paint, 1000);

  view.onclick = (e) => {
    const s = e.target.closest('[data-style]');
    if (s) {
      c.style = s.dataset.style;
      save();
      haptic();
      draw();
      return paint(true);
    }
    const col = e.target.closest('[data-col]');
    if (col) {
      c[col.dataset.col] = col.dataset.v;
      save();
      haptic();
      draw();
      return paint(true);
    }
    if (e.target.closest('[data-full]')) {
      haptic();
      openFull();
    }
  };
  view.oninput = (e) => {
    if (e.target.matches('[data-range]')) {
      c.size = Number(e.target.value) / 100;
      view.querySelector('[data-size]').textContent = `${num(e.target.value)}٪`;
      paint(true);
      save();
    } else if (e.target.matches('[data-colin]')) {
      c[e.target.dataset.colin] = e.target.value;
      paint();
      save();
    }
  };
  view.onchange = (e) => {
    if (e.target.matches('[name="clock24"]')) {
      state.settings.clock24 = e.target.checked;
      save();
      return paint(true);
    }
    if (e.target.matches('[name="seconds"]')) c.seconds = e.target.checked;
    else if (e.target.matches('[name="date"]')) c.date = e.target.checked;
    else if (e.target.matches('[data-colin]')) return draw(), paint(true);
    else return;
    save();
    paint(true);
  };
  return {
    destroy: () => {
      clearInterval(timer);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onFull);
      closeFull();
      view.onclick = view.oninput = view.onchange = null;
    },
  };
}
