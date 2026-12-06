// A surah read whole from the sleep adhkar (as-Sajdah, al-Mulk): its pages as in the Madinah Mushaf,
// each in a framed page with its number, the surah's name and the basmala at its head.

import { num } from '../dates.js';
import { icon } from '../icons.js';
import { BASMALA, SURAH_PAGES } from '../mushaf-data.js';
import { save, state } from '../store.js';
import { esc, pageHeader, pinchZoom, toast } from '../ui.js';

export function render(view, n) {
  const s = SURAH_PAGES[n];
  if (!s) {
    location.replace('#/adhkar/sleep');
    return null;
  }
  view.innerHTML = `
    ${pageHeader(`سورة ${s.name}`, {
      back: '#/adhkar/sleep',
      sub: `${num(s.count)} آية · مصحف المدينة`,
      actions: `<button class="icon-btn ghost" data-zoom="-1" aria-label="تصغير">${icon('zoomOut', 21)}</button><button class="icon-btn ghost" data-zoom="1" aria-label="تكبير">${icon('zoomIn', 21)}</button>`,
    })}
    <div class="ms">
      ${s.pages.map(([page, verses], i) => `<section class="ms-page">
        ${i === 0 ? `<div class="ms-head"><span>سورة ${esc(s.name)}</span></div><p class="ms-basmala hafs">${esc(BASMALA)}</p>` : ''}
        <p class="ms-text hafs">${verses.map(esc).join(' ')}</p>
        <span class="ms-num">${num(page)}</span>
      </section>`).join('')}
    </div>
    <a class="btn ghost wide" href="#/adhkar/sleep">${icon('back', 18)} العودة إلى أذكار النوم</a>`;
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
      view.removeEventListener('click', onClick);
      unpinch();
    },
  };
}
