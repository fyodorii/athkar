// The verses in the King Fahd Complex mushaf font: version 2 (fonts/qcf2, a font for each page of the
// Madinah Mushaf, shipped with the app under the Complex's free licence), or, with the tajweed colours
// on, version 4 (the Complex's colour font, loaded from quran.com's font server and kept by sw.js).
// Each run of a verse names its page's fonts: the colour one first, the plain one after it, so a
// verse shows plain at once until the colour font has come (however slow the network), and stays plain without a connection.
// Chosen in settings → الخطوط والألوان → الآيات («نوع الخط»: مصحف المجمع، and «ألوان التجويد»).

import { QCF_PAGES } from './qcf-data.js';
import { QCF_VERSES } from './qcf-verses.js';
import { state } from './store.js';
import { esc } from './ui.js';

const V4 = (p) => `https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/p${p}.woff2`;
const V4_CACHE = 'qcf4-fonts';

// Every page of the mushaf the app shows: the verses of the adhkar and the pages of the two surahs.
export const QCF_FONT_PAGES = [
  ...new Set([...Object.values(QCF_VERSES).flat(), ...Object.values(QCF_PAGES).flat()].map((r) => r[0])),
].sort((a, b) => a - b);

// Whether the colour fonts are drawn: 'on' once one has come, 'off' while none has (no connection
// the first time). The surah page reads it to show the legend only when there are colours to explain.
const colourState = (v) => {
  const el = document.documentElement;
  if (v === 'on' || el.dataset.tj !== 'on') el.dataset.tj = v;
};

// How many of the colour fonts are already kept on the device (sw.js keeps each after its first load).
export async function tajweedKept() {
  const total = QCF_FONT_PAGES.length;
  try {
    const cache = await caches.open(V4_CACHE);
    const kept = (await Promise.all(QCF_FONT_PAGES.map((p) => cache.match(V4(p), { ignoreVary: true })))).filter(Boolean).length;
    return { kept, total };
  } catch (e) {
    return { kept: 0, total }; // no caches API (a private window): they are fetched every time
  }
}

// Fetches the colour fonts the app has not kept yet, so the tajweed colours work without a
// connection afterwards. `onStep(done, total)` after each page; returns how many are kept now.
// `quiet`: in the background as the app opens; a font that does not come ends it until the next time.
export async function keepTajweed(onStep, quiet = false) {
  const total = QCF_FONT_PAGES.length;
  let done = 0;
  let cache = null;
  try {
    cache = await caches.open(V4_CACHE);
  } catch (e) {
    cache = null;
  }
  for (const p of QCF_FONT_PAGES) {
    try {
      const url = V4(p);
      const saved = cache && (await cache.match(url, { ignoreVary: true }));
      if (saved) done++;
      else {
        const stop = new AbortController();
        const timer = setTimeout(() => stop.abort(), 15000); // a weak network would hold it for minutes
        const res = await fetch(url, { cache: 'no-cache', signal: stop.signal }).finally(() => clearTimeout(timer));
        if (!res.ok) throw new Error(res.status);
        // Read to its end always: an answer left unread keeps the service worker that gave it busy,
        // and a new release then waits, downloaded but not in use, until the app is closed.
        const font = await res.blob();
        // Without a service worker (a page opened before it is ready) the font is kept here.
        if (cache && !(await cache.match(url, { ignoreVary: true }))) await cache.put(url, new Response(font, { headers: { 'content-type': 'font/woff2' } }));
        done++;
      }
    } catch (e) {
      // This page's colours stay to be fetched; the rest go on.
      if (quiet) break;
    }
    onStep?.(done, total);
  }
  if (done) colourState('on');
  return { kept: done, total };
}

// The fonts of a page, declared once: nothing is fetched until a verse of that page is shown.
const declared = new Set();
// Safari draws the colour fonts in their first palette only (black ink), whatever font-palette asks: there,
// in the dark theme, a colour verse is shown inverted (its ink white, its colours kept in hue). Whether the
// colours are drawn at all is seen on a canvas, so a Safari that draws the plain outlines keeps them as they are.
const apple = typeof navigator !== 'undefined' && /^Apple/.test(navigator.vendor || '');
let inkTest = null;
function darkInk(p, glyph) {
  inkTest ||= document.fonts
    .load(`40px qcf4-p${p}`, glyph)
    .then((faces) => {
      if (!faces.length) throw new Error('no font');
      const c = document.createElement('canvas');
      c.width = c.height = 80;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.font = `40px qcf4-p${p}`;
      g.fillStyle = '#fff';
      g.textBaseline = 'middle';
      g.fillText(glyph, 10, 40);
      const d = g.getImageData(0, 0, 80, 80).data;
      let ink = 0, dark = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 200) continue;
        ink++;
        if (d[i] + d[i + 1] + d[i + 2] < 200) dark++;
      }
      return ink > 20 && dark > ink / 3;
    })
    .catch(() => {
      inkTest = null; // tried again with the next page's font
      return null;
    });
  return inkTest;
}
function declare(p, glyph) {
  if (declared.has(p)) return;
  declared.add(p);
  const st = document.createElement('style');
  st.dataset.qcf = p;
  st.textContent = `@font-face { font-family: qcf2-p${p}; src: url(fonts/qcf2/p${p}.woff2) format('woff2'); font-display: block; }
@font-face { font-family: qcf4-p${p}; src: url(${V4(p)}) format('woff2'); font-display: swap; }
@font-palette-values --qcf4d${p} { font-family: qcf4-p${p}; base-palette: 1; }
[data-theme='dark'] .qcf-run[data-p='${p}'] { font-palette: --qcf4d${p}; }`;
  document.head.append(st);
  // Whether the colour font comes at all (it is fetched from quran.com the first time).
  if (glyph)
    document.fonts
      ?.load(`20px qcf4-p${p}`, glyph)
      .then((faces) => colourState(faces.length ? 'on' : 'off'))
      .catch(() => colourState('off'));
  if (apple && glyph)
    darkInk(p, glyph).then(async (inv) => {
      if (!inv || !(await document.fonts.load(`20px qcf4-p${p}`, glyph).catch(() => [])).length) return;
      const s2 = document.createElement('style');
      s2.textContent = `[data-theme='dark'] .qcf-run[data-c][data-p='${p}'] { filter: invert(1) hue-rotate(180deg); }`;
      document.head.append(s2);
    });
  // A plain font that can't come (offline before it was kept): the verses of its page fall back to their text.
  document.fonts
    ?.load(`20px qcf2-p${p}`)
    .then((faces) => faces.length || Promise.reject())
    .catch(() => {
      declared.delete(p);
      const off = document.createElement('style');
      off.textContent = `.qcf-v[data-ps*='|${p}|'] { display: none; } .qcf-v[data-ps*='|${p}|'] + .qcf-alt { display: inline; }`;
      document.head.append(off);
    });
}

// The mushaf font is chosen (the default), and the tajweed colours.
export const qcfOn = () => (state.settings.fontQuran || 'qcf') === 'qcf';
export const tajweedOn = () => state.settings.msTajweed !== false;

// The key of a verse text (djb2 over its code points; the same in the generator).
export function qcfKey(text) {
  let x = 5381;
  for (const c of text) x = (Math.imul(x, 33) ^ c.codePointAt(0)) >>> 0;
  return x.toString(16);
}

// The runs of a verse text, or null when it has none (or the mushaf font isn't chosen).
export const qcfRuns = (text) => (qcfOn() && QCF_VERSES[qcfKey(text)]) || null;

// Runs as HTML: [page, codes, line?] → spans in their page's fonts.
export function qcfHtml(runs, colour = tajweedOn()) {
  return runs
    .map(([p, codes, line]) => {
      declare(p, [...codes][0]);
      const fam = colour ? `qcf4-p${p}, qcf2-p${p}` : `qcf2-p${p}`;
      return `<span class="qcf-run${line ? ' qcf-line' : ''}" data-p="${p}"${colour ? ' data-c' : ''} style="font-family:${fam}">${codes}</span>`;
    })
    .join(' ');
}

// A verse text in the mushaf font, with its text kept after it for when a page font can't come.
export function qcfVerse(text, runs, colour = tajweedOn()) {
  const ps = [...new Set(runs.map((r) => r[0]))];
  return `<span class="qcf-v" data-ps="|${ps.join('|')}|">${qcfHtml(runs, colour)}</span><span class="qcf-alt">${esc(text)}</span>`;
}
