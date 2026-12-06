// A surah read whole from the sleep adhkar (as-Sajdah, al-Mulk): its pages as in the Madinah Mushaf,
// each in a framed page with its number, the surah's name and the basmala at its head.

import { num } from '../dates.js';
import { icon } from '../icons.js';
import { BASMALA, SURAH_PAGES } from '../mushaf-data.js';
import { TAJWEED, TAJWEED_RULES } from '../tajweed-data.js';
import { save, state } from '../store.js';
import { esc, pageHeader, pinchZoom, toast } from '../ui.js';

// The colours as in the tajweed mushafs: the madd by its length, the ghunnah's places, the
// qalqalah, and what is written but not read.
const LEGEND = [
  ['lz', 'مدّ لازم'],
  ['mt', 'مدّ واجب متصل'],
  ['mf', 'مدّ جائز منفصل'],
  ['gh', 'غنّة وإخفاء وإدغام بغنّة وإقلاب'],
  ['q', 'قلقلة'],
  ['sl', 'لا يُلفظ'],
];
const GROUP = { lz: 'lz', mt: 'mt', mf: 'mf', gh: 'gh', ik: 'gh', ig: 'gh', iq: 'gh', q: 'q', in: 'sl', sl: 'sl' };

// A verse with its tajweed runs coloured (the runs are in code points, never cutting a letter from its marks).
function colour(text, runs) {
  if (!runs?.length) return esc(text);
  const cp = Array.from(text);
  let out = '';
  let at = 0;
  for (const [a, b, r] of runs) {
    out += esc(cp.slice(at, a).join('')) + `<span class="tj-${GROUP[TAJWEED_RULES[r]]}">${esc(cp.slice(a, b).join(''))}</span>`;
    at = b;
  }
  return out + esc(cp.slice(at).join(''));
}

export function render(view, n) {
  const s = SURAH_PAGES[n];
  if (!s) {
    location.replace('#/adhkar/sleep');
    return null;
  }
  const tj = TAJWEED[n] || [];
  const draw = () => {
    const on = !!tj.length && state.settings.msTajweed !== false;
    let k = 0;
    view.innerHTML = `
    ${pageHeader(`سورة ${s.name}`, {
      back: '#/adhkar/sleep',
      sub: `${num(s.count)} آية · مصحف المدينة`,
      actions: `<button class="icon-btn ghost" data-zoom="-1" aria-label="تصغير">${icon('zoomOut', 21)}</button><button class="icon-btn ghost" data-zoom="1" aria-label="تكبير">${icon('zoomIn', 21)}</button>`,
    })}
    ${
      tj.length
        ? `<div class="tj-bar">
      <button class="tj-switch${on ? ' on' : ''}" data-tajweed role="switch" aria-checked="${on}"><i></i>التجويد</button>
      ${on ? `<div class="tj-legend">${LEGEND.map(([c, t]) => `<span><b class="tj-dot tj-${c}"></b>${t}</span>`).join('')}</div>` : ''}
    </div>`
        : ''
    }
    <div class="ms${on ? ' tj' : ''}">
      ${s.pages.map(([page, verses], i) => `<section class="ms-page">
        ${i === 0 ? `<div class="ms-head"><span>سورة ${esc(s.name)}</span></div><p class="ms-basmala hafs">${esc(BASMALA)}</p>` : ''}
        <p class="ms-text hafs">${verses.map((v) => { const runs = tj[k++]; return on ? colour(v, runs) : esc(v); }).join(' ')}</p>
        <span class="ms-num">${num(page)}</span>
      </section>`).join('')}
    </div>
    ${on ? '<p class="hint center tj-credit">ألوان التجويد من بيانات Quranpedia ‏(CC BY 4.0)</p>' : ''}
    <a class="btn ghost wide" href="#/adhkar/sleep">${icon('back', 18)} العودة إلى أذكار النوم</a>`;
  };
  draw();
  // The verses' size (as in the settings), by the buttons or two fingers.
  const set = (v) => {
    state.settings.ayahScale = Math.round(Math.max(0.8, Math.min(1.6, v)) * 100) / 100;
    document.documentElement.style.setProperty('--qscale', state.settings.ayahScale);
  };
  const told = () => toast(`حجم الآيات ${num(Math.round(state.settings.ayahScale * 100))}٪`);
  const onClick = (e) => {
    if (e.target.closest('[data-tajweed]')) {
      const y = window.scrollY;
      state.settings.msTajweed = state.settings.msTajweed === false;
      save();
      draw();
      window.scrollTo(0, y);
      return;
    }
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
