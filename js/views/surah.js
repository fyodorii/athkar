// A surah read whole from the sleep adhkar (as-Sajdah, al-Mulk): its pages as in the Madinah Mushaf, in
// the King Fahd Complex mushaf font (version 2, a font for each page), each in a framed page with its
// number, the surah's name and the basmala at its head. With the tajweed colours on (settings → الخطوط
// والألوان → الآيات), the same pages in the Complex's colour font (version 4), loaded from quran.com's
// font server; without a connection the plain font stays.

import { num } from '../dates.js';
import { icon } from '../icons.js';
import { BASMALA, SURAH_PAGES } from '../mushaf-data.js';
import { QCF_PAGES } from '../qcf-data.js';
import { legend } from '../tajweed.js';
import { save, state } from '../store.js';
import { esc, pageHeader, pinchZoom, toast } from '../ui.js';

const V4 = (p) => `https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/p${p}.woff2`;

// Each page's font, loaded once: true when it is ready.
const faces = new Map();
function face(family, url) {
  if (!faces.has(family)) {
    const f = new FontFace(family, `url(${url})`, { display: 'block' });
    faces.set(
      family,
      f
        .load()
        .then((ok) => {
          document.fonts.add(ok);
          return true;
        })
        .catch(() => {
          faces.delete(family); // try again next time
          return false;
        })
    );
  }
  return faces.get(family);
}

// The colour font's dark palette (white ink), for the dark theme.
function darkPalette(p) {
  const id = `qcf4-dark-${p}`;
  if (document.getElementById(id)) return;
  const st = document.createElement('style');
  st.id = id;
  st.textContent = `@font-palette-values --qcf4d${p} { font-family: qcf4-p${p}; base-palette: 1; }
[data-theme='dark'] .qcf.v4[data-p='${p}'] { font-palette: --qcf4d${p}; }`;
  document.head.append(st);
}

export function render(view, n) {
  const s = SURAH_PAGES[n];
  const q = QCF_PAGES[n];
  if (!s || !q) {
    location.replace('#/adhkar/sleep');
    return null;
  }
  const tajweed = state.settings.msTajweed !== false;
  let gone = false;
  view.innerHTML = `
    ${pageHeader(`سورة ${s.name}`, {
      back: '#/adhkar/sleep',
      sub: `${num(s.count)} آية · مصحف المدينة`,
      actions: `<button class="icon-btn ghost" data-zoom="-1" aria-label="تصغير">${icon('zoomOut', 21)}</button><button class="icon-btn ghost" data-zoom="1" aria-label="تكبير">${icon('zoomIn', 21)}</button>`,
    })}
    ${tajweed ? `<details class="tj-bar"><summary>${icon('info', 16)} دليل ألوان التجويد</summary>${legend()}<a href="#/settings/fonts/quran">إخفاء الألوان من الإعدادات</a></details>` : ''}
    <div class="ms">
      ${q.map(([page, lines], i) => `<section class="ms-page">
        ${i === 0 ? `<div class="ms-head"><span>سورة ${esc(s.name)}</span></div><p class="ms-basmala hafs">${esc(BASMALA)}</p>` : ''}
        <p class="ms-text qcf" data-p="${page}" style="font-family:qcf2-p${page}">${lines.map(esc).join(' ')}</p>
        <span class="ms-num">${num(page)}</span>
      </section>`).join('')}
    </div>
    <a class="btn ghost wide" href="#/adhkar/sleep">${icon('back', 18)} العودة إلى أذكار النوم</a>`;

  // The plain font first (it comes with the app); then, for the colours, the colour font in its place.
  for (const [page] of q) {
    const el = view.querySelector(`.qcf[data-p="${page}"]`);
    face(`qcf2-p${page}`, `fonts/qcf2/p${page}.woff2`).then((ok) => {
      if (!gone && ok && !el.classList.contains('v4')) el.classList.add('ready');
    });
    if (tajweed)
      face(`qcf4-p${page}`, V4(page)).then((ok) => {
        if (gone || !ok) return;
        darkPalette(page);
        el.style.fontFamily = `qcf4-p${page}`;
        el.classList.add('v4', 'ready');
      });
  }

  // The verses' size (as in the settings), by the buttons or two fingers.
  const set = (v) => {
    state.settings.ayahScale = Math.round(Math.max(0.8, Math.min(1.6, v)) * 100) / 100;
    document.documentElement.style.setProperty('--qscale', state.settings.ayahScale);
  };
  const told = () => toast(`حجم الآيات ${num(Math.round(state.settings.ayahScale * 100))}٪`);
  const onClick = (e) => {
    const z = e.target.closest('[data-zoom]');
    if (!z) return;
    set((state.settings.ayahScale || 1) + Number(z.dataset.zoom) * 0.1);
    save();
    told();
  };
  view.addEventListener('click', onClick);
  const unpinch = pinchZoom(
    view,
    () => state.settings.ayahScale || 1,
    (v) => set(v),
    () => {
      save();
      told();
    }
  );
  return {
    destroy() {
      gone = true;
      view.removeEventListener('click', onClick);
      unpinch();
    },
  };
}
