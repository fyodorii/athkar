// «الساعة»: a clock to fill the screen, for a desk or a bedside. Three faces (plain, digital
// and flip), with its size, its colours and what it shows. Full screen keeps the display awake.

import { GREG_MONTHS, hijriText, num, weekday } from '../dates.js';
import { icon } from '../icons.js';
import { save, state } from '../store.js';
import { keepAwake } from '../timers.js';
import { today } from '../today.js';
import { haptic, pageHeader, toggle } from '../ui.js';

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

// The face itself, drawn into `.clock-face`; `scale` is how large relative to its box.
function face(c = clock()) {
  const p = parts();
  const date = c.date ? `<span class="clock-date">${dateLine()}</span>` : '';
  if (c.style === 'flip') {
    const card = (v) => `<span class="flip-card">${v}</span>`;
    return `<div class="clock-flip">${[p.h, p.m, ...(c.seconds ? [p.s] : [])].map(card).join('')}</div>
      ${p.period ? `<span class="clock-period">${p.period}</span>` : ''}${date}`;
  }
  const digital = c.style === 'digital';
  return `<div class="clock-time ${digital ? 'digital' : ''}">
      <b>${p.h}<i>:</i>${p.m}</b>${c.seconds ? `<u>${p.s}</u>` : ''}${p.period ? `<span class="clock-period">${p.period}</span>` : ''}
    </div>${date}`;
}

export function render(view) {
  const c = clock();
  let full = null; // the full-screen layer while it is open
  let timer = 0;

  const faceStyle = (scale) => `background:${colour(c.bg)};color:${colour(c.ink)};--clock-scale:${scale}`;
  const draw = () => {
    view.innerHTML = `
      ${pageHeader('الساعة', { back: '#/tools', sub: 'ساعة بملء الشاشة، للمكتب أو بجوارك في الليل' })}
      <section class="card clock-card">
        <div class="card-head"><h2>${icon('clock', 18)} معاينة</h2><small class="muted">${STYLES.find(([id]) => id === c.style)[1]}</small></div>
        <div class="clock-face preview" data-face style="${faceStyle(c.size * 0.42)}">${face(c)}</div>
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
          ${toggle('clock24', state.settings.clock24)}
        </div>
        <div class="row">
          <span class="row-icon">${icon('reset', 20)}</span>
          <span class="row-label">إظهار الثواني</span>
          ${toggle('seconds', c.seconds)}
        </div>
        <div class="row">
          <span class="row-icon">${icon('calendar', 20)}</span>
          <span class="row-label">إظهار التاريخ<small>اليوم والتاريخ الهجري</small></span>
          ${toggle('date', c.date)}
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
                    style="background:${v || accent()}" aria-label="${name}">${c[k] === v ? icon('check', 14) : ''}</button>`
                ).join('')}
                <label class="swatch custom ${SWATCHES.every(([v]) => v !== c[k]) ? 'on' : ''}" style="background-color:${colour(c[k])}" aria-label="لون مخصص">
                  <input type="color" data-colin="${k}" value="${colour(c[k])}">${SWATCHES.every(([v]) => v !== c[k]) ? icon('check', 14) : ''}</label>
              </span>
            </div>`
          )
          .join('')}
      </div>

      <button class="btn primary wide" data-full>${icon('widget', 18)} ملء الشاشة</button>
      <p class="hint center">ملء الشاشة يُبقي الشاشة مضاءة، فتستعمل الجهاز ساعةَ مكتب في الوضع الطولي أو العرضي. اضغط على الشاشة لتظهر أزرار الإغلاق.</p>`;
  };

  // ---- Full screen ----
  const openFull = () => {
    full = document.createElement('div');
    full.className = 'clock-full';
    full.innerHTML = `<button class="icon-btn ghost clock-close" data-close aria-label="إغلاق">${icon('close', 22)}</button>
      <div class="clock-face" data-face style="${faceStyle(c.size)}">${face(c)}</div>`;
    document.body.appendChild(full);
    document.body.classList.add('sheet-open');
    full.querySelector('[data-close]').onclick = closeFull;
    // Tapping the face hides the close button, then shows it again.
    full.onclick = (e) => {
      if (e.target.closest('[data-close]')) return;
      full.classList.toggle('bare');
    };
    keepAwake(true);
    document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const closeFull = () => {
    if (!full) return;
    full.remove();
    full = null;
    document.body.classList.remove('sheet-open');
    if (!state.settings.awake) keepAwake(false);
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  };

  const paint = () => {
    for (const el of document.querySelectorAll('[data-face]')) {
      el.innerHTML = face(c);
      el.setAttribute('style', faceStyle(el.classList.contains('preview') ? c.size * 0.42 : c.size));
    }
  };

  draw();
  timer = setInterval(paint, 1000);

  view.onclick = (e) => {
    const s = e.target.closest('[data-style]');
    if (s) {
      c.style = s.dataset.style;
      save();
      haptic();
      return draw();
    }
    const col = e.target.closest('[data-col]');
    if (col) {
      c[col.dataset.col] = col.dataset.v;
      save();
      haptic();
      return draw();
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
      paint();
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
      return paint();
    }
    if (e.target.matches('[name="seconds"]')) c.seconds = e.target.checked;
    else if (e.target.matches('[name="date"]')) c.date = e.target.checked;
    else if (e.target.matches('[data-colin]')) return draw();
    else return;
    save();
    paint();
  };
  return {
    destroy: () => {
      clearInterval(timer);
      closeFull();
      view.onclick = view.oninput = view.onchange = null;
    },
  };
}
