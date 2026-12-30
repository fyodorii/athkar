// Small shared pieces of UI: escaping, toasts, bottom sheets, copy/share, haptics.

import { icon } from './icons.js';
import { state } from './store.js';
import { APP_NAME } from './config.js';

// The app colours, chosen in the settings: [id, name, the light theme's main colour].
// Their full palettes (light and dark) are in css/app.css under [data-accent].
export const ACCENTS = [
  ['sage', 'زمردي', '#2f6b5c'],
  ['green', 'أخضر', '#176c55'],
  ['teal', 'فيروزي', '#0c687c'],
  ['blue', 'أزرق', '#225db0'],
  ['violet', 'بنفسجي', '#6347c0'],
  ['rose', 'عنابي', '#a03951'],
  ['gold', 'ذهبي', '#7e5714'],
  ['graphite', 'رمادي', '#3d4a5c'],
];

// Font stacks the user can pick in the settings (each falls back for missing glyphs such as ﷺ).
// The same stacks are in index.html, for the first paint.
const SYS = "-apple-system, 'SF Arabic', 'Geeza Pro', system-ui, sans-serif";
export const FONTS = {
  tajawal: `'Tajawal', ${SYS}`,
  cairo: `'Cairo', ${SYS}`,
  plex: `'Plex', ${SYS}`,
  vazirmatn: `'Vazirmatn', ${SYS}`,
  amiri: "'Amiri', serif",
  lateef: "'Lateef', 'Amiri', serif",
  ruqaa: "'Aref Ruqaa', 'Amiri', serif",
  scheherazade: "'Scheherazade', 'Amiri', serif",
  markazi: "'Markazi', 'Amiri', serif",
  kufi: `'Noto Kufi', ${SYS}`,
  kufam: `'Kufam', ${SYS}`,
  messiri: `'El Messiri', ${SYS}`,
  readex: `'Readex', ${SYS}`,
  naskh: "'Noto Naskh', 'Amiri', serif",
  apple: SYS,
};
export const FONT_NAMES = {
  tajawal: 'تجوال',
  cairo: 'القاهرة',
  plex: 'سانس عربي',
  vazirmatn: 'وزير متن',
  amiri: 'أميري',
  lateef: 'لطيف',
  ruqaa: 'رقعة',
  scheherazade: 'شهرزاد',
  markazi: 'مركزي',
  kufi: 'نوتو كوفي',
  kufam: 'كُفام',
  messiri: 'المسيري',
  readex: 'ريدكس',
  naskh: 'نوتو نسخ',
  apple: 'خط آبل',
};
// Fonts for the verses of the Quran; the Hafs font stays behind each for the verse-end signs.
// Only fonts that hold every sign of the mushaf (Markazi has no Uthmani sukun, nor the waqf signs).
export const QURAN_FONTS = {
  qcf: ['مصحف المجمع ٢', "'KFGQPC Hafs', 'Amiri', serif"], // the page fonts of js/qcf.js; Hafs for what has no glyphs
  hafs: ['مصحف المدينة (حفص)', "'KFGQPC Hafs', 'Amiri', serif"],
  amiri: ['أميري', "'Amiri', 'KFGQPC Hafs', serif"],
  scheherazade: ['شهرزاد', "'Scheherazade', 'KFGQPC Hafs', serif"],
  naskh: ['نوتو نسخ', "'Noto Naskh', 'KFGQPC Hafs', serif"],
  lateef: ['لطيف', "'Lateef', 'KFGQPC Hafs', serif"],
};
// Colours for the verses: [name, light, dark].
export const QURAN_COLORS = {
  blue: ['أزرق', '#1b3f8f', '#a9c4f5'],
  ink: ['أسود', '#1c2226', '#eef1f0'],
  green: ['أخضر', '#1f6b4f', '#7fd1ae'],
  gold: ['ذهبي', '#8a6420', '#e6c27a'],
  burgundy: ['عنابي', '#8a2a3e', '#f0a3b4'],
  brown: ['بني', '#6b4423', '#d9b48f'],
};
// Colours for the adhkar's text: [name, light, dark]; the first follows the app's own ink.
export const TEXT_COLORS = {
  auto: ['تلقائي', '', ''],
  black: ['أسود', '#16191b', '#f4f5f4'],
  green: ['أخضر', '#1f5c4b', '#9fd8c3'],
  navy: ['كحلي', '#1f3466', '#b4c7f0'],
  brown: ['بني', '#5a3a1e', '#e2c4a2'],
  burgundy: ['عنابي', '#7a2638', '#f2b3c1'],
  gray: ['رمادي', '#3b4246', '#c9cfd1'],
};
// Weights for the verses.
export const QURAN_WEIGHTS = [
  [400, 'عادي'],
  [500, 'متوسط'],
  [700, 'عريض'],
];
// Weights offered in the settings; a font without one falls to its nearest.
export const WEIGHTS = [
  [200, 'رفيع جداً'],
  [300, 'خفيف'],
  [400, 'عادي'],
  [500, 'متوسط'],
  [700, 'عريض'],
  [800, 'عريض جداً'],
  [900, 'ثقيل'],
];

// A shadda goes before its vowel: written after it (the order Unicode gives them), some fonts do not
// join the two, and an iPhone may draw one over the other.
export const joined = (s) => String(s ?? '').replace(/([\u064B-\u0650])\u0651/g, '\u0651$1');

export const esc = (s) => joined(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Verses in the mushaf's script. Its signs are only in the verse fonts, and Safari takes a word apart when one of
// its letters has to come from another font: so such a text gets the class `uthmani` wherever it is shown.
export const isUthmani = (text) => /[\u0671\u06E1\u06E2\u06E5\u06E6\uFC00-\uFD1D]/.test(text || '');
export const script = (text) => (isUthmani(text) ? 'uthmani' : '');

// A long text cut to about `n` letters, after a whole word.
export const shorten = (s, n) => (s.length > n ? `${s.slice(0, s.lastIndexOf(' ', n) > 0 ? s.lastIndexOf(' ', n) : n).replace(/[\s،؛:.,]+$/, '')}…` : s);

// Text as it is searched: without its marks, and with one shape for the letters written in several.
export const norm = (s) => String(s).replace(/[ً-ٰٟـۖ-ۭ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// The cards of a long list are laid out as they come near the screen, and the height of the others is a guess
// (css/app.css, at its end). A list drawn again further down gives its cards the heights they had: the page keeps its
// place, and nothing jumps on the way up. Null at the top of the page, where there is none to keep.
const CARDS = '.note, .db-row';
export function heights(root) {
  if (window.scrollY <= 0) return null;
  const of = new Map();
  for (const el of $$(CARDS, root)) {
    const s = getComputedStyle(el);
    of.set(el.dataset.note || el.dataset.id, parseFloat(s.height) - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom));
  }
  return { of, width: window.innerWidth, y: window.scrollY };
}
export function setHeights(root, was) {
  seen = was?.y || 0;
  if (!was) return;
  if (was.width !== window.innerWidth) return whole(root); // turned on its side since: they are other heights now
  for (const el of $$(CARDS, root)) {
    const h = was.of.get(el.dataset.note || el.dataset.id);
    if (h) el.style.containIntrinsicHeight = `auto ${h}px`;
  }
}
// One that is not laid out has no name for a screen reader but its label: its own words.
export function nameCards(root) {
  for (const el of $$(':is(.note, .db-row):nth-child(n + 16)', root)) el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
}
export function keepHeights(root, draw) {
  const was = heights(root);
  draw();
  setHeights(root, was);
}
// Every card laid out, until the page is drawn anew: for a place in the middle whose way up was not seen.
export const whole = (root = $('#view')) => root.classList.add('whole');
let seen = 0; // how far down the page has been; past it at one go (the scroll bar pulled), the cards between were not laid out
window.addEventListener(
  'scroll',
  () => {
    if (window.scrollY > seen + 2 * window.innerHeight) {
      const el = $$(CARDS).find((c) => c.getBoundingClientRect().bottom > 0);
      const top = el?.getBoundingClientRect().top;
      whole();
      if (el) window.scrollBy(0, el.getBoundingClientRect().top - top); // what is on the screen stays there
    }
    seen = Math.max(seen, window.scrollY);
  },
  { passive: true }
);
window.matchMedia('(orientation: portrait)').addEventListener?.('change', () => whole());

// Brings an element of the page into sight, marked for a moment, and holds it there until the first touch: the
// verses' fonts come after their page, and the lines above it grow with them.
export function showAt(el) {
  if (!el) return;
  const show = () => {
    if (!el.isConnected) return free();
    el.classList.remove('flash');
    const tall = el.offsetHeight > window.innerHeight * 0.6; // read between the two, so that the mark starts anew
    el.classList.add('flash');
    el.scrollIntoView({ block: tall ? 'start' : 'center' });
  };
  const hold = new ResizeObserver(show);
  const free = () => hold.disconnect();
  hold.observe($('#view'));
  for (const e of ['touchstart', 'mousedown', 'wheel', 'keydown']) window.addEventListener(e, free, { once: true, passive: true });
  setTimeout(free, 10000);
}

let toastTimer;
export function toast(message, kind = '') {
  const el = $('#toast');
  el.className = `toast show ${kind}`;
  el.innerHTML = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.className = 'toast'), /\blong\b/.test(kind) ? 7000 : 2600);
}

// A tap feel. Android has the vibration API. The iPhone has none for web apps, but it gives its
// own tick when a switch control is flipped (iOS 17.4+), so a hidden switch is flipped instead;
// that only works inside a touch, which is where every call comes from. `force` is for an
// alert the user asked for (the tasbeeh's numbers) even with «الاهتزاز» off.
let tick;
// The hidden switch, made on first use; returns its id, for a <label for> that a real tap
// reaches (the surest way to the iPhone's tick, as on the tasbeeh).
export function hapticSwitch() {
  if (!tick) {
    tick = document.createElement('label');
    tick.setAttribute('aria-hidden', 'true');
    tick.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;overflow:hidden;pointer-events:none';
    tick.innerHTML = '<input type="checkbox" switch tabindex="-1" id="haptic-switch">';
    // A tap on its label moves the focus to it. It goes straight back to where it was: a field that is being written in
    // (its keyboard would close), or the button just pressed.
    tick.firstElementChild.addEventListener('focus', (e) => {
      e.relatedTarget?.focus({ preventScroll: true });
      e.target.blur(); // nothing had it, or that is no longer on the page
    });
    document.body.appendChild(tick);
  }
  return 'haptic-switch';
}
// `force`: also on the iPhone, where a tap on the tasbeeh already ticks. The setting «الاهتزاز»
// turns the app's vibration off, except where the user asked for it by name (`always`: the
// tasbeeh's number alerts with their own vibration switch on).
export function haptic(ms = 12, force = false, always = false) {
  if (!state.settings.haptics && !always) return;
  if (navigator.vibrate) return void navigator.vibrate(ms);
  try {
    hapticSwitch();
    // A longer buzz is a few ticks in a row.
    const n = ms >= 100 ? 3 : ms >= 30 ? 2 : 1;
    for (let i = 0; i < n; i++) setTimeout(() => tick.click(), i * 90);
  } catch (e) {
    // No haptics on this device.
  }
}

// The Complex's verse marks are characters only its font draws (in other fonts they are Arabic
// ligatures), so text that leaves the app has them as numbers in brackets: ﴿…﴾ (٢٥٥).
const plain = (text) => String(text).replace(/[\u00A0 ]([\uFC00-\uFD1D])/g, (m, c) => ` (${String(c.charCodeAt(0) - 0xfc00 + 1).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d])})`);

export async function copyText(text) {
  text = plain(text);
  let done = true;
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    done = document.execCommand('copy');
    ta.remove();
  }
  toast(done ? `${icon('check', 18)} نُسخ النص` : 'تعذّر النسخ على هذا الجهاز');
}

export async function shareText(text) {
  const body = `${plain(text)}\n\n— ${APP_NAME}`;
  if (navigator.share) {
    try {
      await navigator.share({ text: body });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  copyText(body);
}

// What lies under a sheet, the full-screen clock or the side menu is out of the keyboard's and the screen reader's reach
// for as long as it is open. Called when one of them opens or closes; it looks at what is open, so nothing stays shut away.
export function cover() {
  const sheets = $$('#sheet-root .sheet-wrap').filter((w) => !w.closing);
  const top = sheets.at(-1) || $('.clock-full') || (document.body.classList.contains('nav-open') && $('#tabs'));
  for (const el of [...$$('#view, #tabs, #mini'), ...sheets]) el.inert = !!top && el !== top;
}

// Android's back button closes what is open on top, not the app, where the browser has the means (and then Escape too, as
// a keyboard's back button; elsewhere js/app.js sees to it). Returns what to call when it is closed another way.
export function onBack(close) {
  if (!window.CloseWatcher) return () => {};
  const w = new CloseWatcher();
  w.onclose = close;
  return () => w.destroy();
}

// Bottom sheet. `content` is HTML; `onMount(sheetEl, close)` wires it up, and `onClose` runs once however it is
// closed. `label` is what one without a title is read as.
export function openSheet(content, onMount, { title = '', label = 'خيارات', onClose } = {}) {
  const root = $('#sheet-root');
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `
    <div class="sheet-backdrop"></div>
    <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title || label)}" tabindex="-1">
      <div class="sheet-grip"></div>
      ${title ? `<div class="sheet-head"><h3 class="${script(title)}">${esc(title)}</h3><button class="icon-btn ghost" data-close aria-label="إغلاق">${icon('close', 20)}</button></div>` : ''}
      <div class="sheet-body">${content}</div>
    </div>`;
  wrap.dataset.at = Date.now();
  wrap.dataset.page = location.hash;
  root.appendChild(wrap);
  document.body.classList.add('sheet-open');
  // The keyboard moves to the sheet (its opener would open it again), and back when it closes.
  const opener = document.activeElement;
  cover();
  wrap.querySelector('.sheet').focus({ preventScroll: true });
  requestAnimationFrame(() => wrap.classList.add('open'));
  const close = () => {
    if (wrap.closing) return;
    wrap.closing = true;
    wrap.classList.remove('open');
    settled();
    cover();
    if (wrap.contains(document.activeElement) && opener?.matches('button, a, [role=button]') && opener.isConnected) opener.focus({ preventScroll: true });
    setTimeout(() => {
      wrap.remove();
      if (!root.children.length) document.body.classList.remove('sheet-open');
    }, 260);
    onClose?.();
  };
  const settled = onBack(close);
  wrap.querySelector('.sheet-backdrop').addEventListener('click', close);
  wrap.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
  // While it slides away nothing in it answers: a second tap on «حفظ» would save twice, and a tap
  // after a move to another page would draw the old page over the new one.
  const still = (e) => {
    if (!wrap.closing) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  for (const type of ['click', 'submit']) wrap.addEventListener(type, still, true);
  wrap.close = close;
  onMount?.(wrap.querySelector('.sheet'), close);
  return close;
}

// Something the user is writing: a sheet open, a field in use, or a subscription not yet saved.
// Drawing the page again or reloading the app now would throw it away.
export const busy = () => !!document.querySelector('#sheet-root .sheet-wrap, .sb-form') || !!document.activeElement?.matches('input, textarea, select');

// Closes the sheets of the page being left (one opened for the new page, just after its address was
// set, stays): the old page would draw itself over the new one from a sheet left open.
export function closeSheets() {
  const before = Date.now() - 150;
  for (const w of document.querySelectorAll('#sheet-root .sheet-wrap')) if (w.dataset.page !== location.hash || Number(w.dataset.at) < before) w.close?.();
}

export function confirmSheet(message, { ok = 'حذف', danger = true } = {}) {
  return new Promise((resolve) => {
    openSheet(
      `<p class="confirm-text ${script(message)}">${esc(message)}</p>
       <div class="sheet-actions">
         <button class="btn ${danger ? 'danger' : 'primary'}" data-ok>${esc(ok)}</button>
         <button class="btn ghost" data-close>إلغاء</button>
       </div>`,
      (el, close) => {
        el.querySelector('[data-ok]').addEventListener('click', () => {
          resolve(true);
          close();
        });
      },
      { label: message, onClose: () => resolve(false) } // a refusal, unless it was answered above
    );
  });
}

// Segmented control linking sibling pages (e.g. الأذكار | أذكاري | المسبحة).
export function segmented(items, active) {
  return `<div class="segmented" role="tablist">${items
    .map(([href, label]) => `<a href="${href}" role="tab" aria-selected="${href === active}" class="${href === active ? 'on' : ''}">${esc(label)}</a>`)
    .join('')}</div>`;
}

// Opens the side menu (app.js listens for it).
export const NAV_BUTTON = `<button class="icon-btn ghost nav-btn" data-nav aria-label="القائمة" aria-controls="tabs" aria-expanded="false">${icon('rows', 24)}</button>`;

export function pageHeader(title, { back, actions = '', sub = '' } = {}) {
  return `<header class="page-head ${back ? 'with-back' : ''}">
    ${back ? `<a class="icon-btn ghost back" data-back href="${back}" aria-label="رجوع">${icon('back', 24)}</a>` : NAV_BUTTON}
    <div class="page-title"><h1>${esc(title)}</h1>${sub ? `<p>${sub}</p>` : ''}</div>
    <div class="page-actions">${actions}${back ? NAV_BUTTON : ''}</div>
  </header>`;
}

// Toggle switch markup, `label` being what it is read as; the caller listens for "change" on the input.
export function toggle(name, on, label, attrs = '') {
  return `<label class="switch"><input type="checkbox" name="${name}" aria-label="${label}" ${on ? 'checked' : ''} ${attrs}><span></span></label>`;
}

// Circular progress ring (SVG) for counters.
export function ring(fraction, size = 56, stroke = 5) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, fraction));
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}" class="ring-bg"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}" class="ring-fg"
      stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - f)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
  </svg>`;
}

// Pinch to resize text: two fingers apart grow it, together shrink it. `get` gives the current
// scale and `set` takes a new one (already bounded by the caller); `done` runs when the fingers lift.
export function pinchZoom(el, get, set, done = () => {}) {
  let start = 0;
  let base = 1;
  const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  const onStart = (e) => {
    if (e.touches.length !== 2) return;
    start = dist(e.touches);
    base = get();
  };
  const onMove = (e) => {
    if (!start || e.touches.length !== 2) return;
    e.preventDefault();
    set(base * (dist(e.touches) / start));
  };
  const onEnd = (e) => {
    if (start && e.touches.length < 2) {
      start = 0;
      done();
    }
  };
  // Safari's own page zoom would take the gesture otherwise.
  const noZoom = (e) => e.preventDefault();
  el.addEventListener('touchstart', onStart, { passive: true });
  el.addEventListener('touchmove', onMove, { passive: false });
  el.addEventListener('touchend', onEnd);
  el.addEventListener('touchcancel', onEnd);
  el.addEventListener('gesturestart', noZoom);
  return () => {
    el.removeEventListener('touchstart', onStart);
    el.removeEventListener('touchmove', onMove);
    el.removeEventListener('touchend', onEnd);
    el.removeEventListener('touchcancel', onEnd);
    el.removeEventListener('gesturestart', noZoom);
  };
}
