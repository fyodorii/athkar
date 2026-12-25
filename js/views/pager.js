// One dhikr to a screen: «الرقية الشرعية» and «سورة البقرة للرقية». The text has the page to itself,
// with its source and how many times under it; a tap counts, a swipe (or the arrows) moves between
// the pages, the star keeps a page in the favourites, and the list at the top opens any of them.

import { num } from '../dates.js';
import { icon } from '../icons.js';
import { qcfRuns, qcfVerse } from '../qcf.js';
import { newDay, save, state } from '../store.js';
import { today } from '../today.js';
import { $, confirmSheet, esc, haptic, openSheet, ring, toast } from '../ui.js';
import { textZoom } from './adhkar.js';

const WORDS = ['', 'مرة واحدة', 'مرتان', 'ثلاث مرات', 'أربع مرات', 'خمس مرات', 'ست مرات', 'سبع مرات', 'ثماني مرات', 'تسع مرات', 'عشر مرات'];
const times = (n) => WORDS[n] || `${num(n)} مرة`;

const counts = () => {
  newDay(today().key);
  return state.progress.counts;
};

// The page each set was left at today, so it opens there again.
const place = () => {
  const day = today().key;
  if (state.pager?.day !== day) state.pager = { day, at: {} };
  return state.pager.at;
};

// Turns a set to one of its pages before it is opened (the search does).
export function turnTo(id, page) {
  place()[id] = page;
  save();
}

const RING = 58; // px, css .pg-count

// `set`: { id, title, back, done (the words at the end), items }. An item has id, text, count and may have
// title, lead (a line above the text), quran, ref, note, virtue, say (instead of «سبع مرات»), and for one
// counted elsewhere: get(), put(n), and textAt(n) for a text that follows its count.
export function renderPager(view, set) {
  const items = set.items;
  const read = (x) => (x.get ? x.get() : counts()[x.id] || 0);
  const write = (x, n) => (x.put ? x.put(n) : n ? (counts()[x.id] = n) : delete counts()[x.id]);
  const isDone = (x) => read(x) >= x.count;
  const doneCount = () => items.filter(isDone).length;
  const favs = () => (state.favs ??= []);

  const first = items.findIndex((x) => !isDone(x));
  let i = place()[set.id] ?? Math.max(0, first);
  i = Math.max(0, Math.min(items.length - 1, i));
  let next = 0; // the timer that moves on after a dhikr is done

  const textOf = (x) => (x.textAt ? x.textAt(read(x)) : x.text);
  const body = (x) => {
    const runs = x.quran ? qcfRuns(x.text) : null;
    const text = x.quran ? `<span class="ayah-br">﴿</span>${runs ? qcfVerse(x.text, runs) : esc(x.text)}<span class="ayah-br">﴾</span>` : esc(textOf(x));
    return `
      ${x.title || x.lead ? `<h2 class="pg-lead">${esc(x.title || x.lead)}${x.title && x.lead ? `<small>${esc(x.lead)}</small>` : ''}</h2>` : ''}
      <div class="dhikr-text pg-text ${x.quran ? 'hafs' : ''} ${runs ? 'qcf' : ''}">${text}</div>
      ${x.ref ? `<p class="pg-ref">(${esc(x.ref)})</p>` : ''}
      <hr>
      <p class="pg-times">${x.say ? esc(x.say) : times(x.count)}</p>
      ${x.note ? `<p class="pg-note">${icon('info', 16)}<span>${esc(x.note)}</span></p>` : ''}`;
  };
  const face = (x) => {
    const n = read(x);
    return `${ring(n / x.count, RING, 3)}<b>${n >= x.count ? icon('check', 24) : num(x.count - n)}</b>`;
  };
  const starred = (x) => favs().includes(x.id);

  view.innerHTML = `
    <section class="pg">
      <header class="pg-top">
        <a class="ct-btn" data-back href="${set.back}" aria-label="رجوع">${icon('back', 22)}</a>
        <h1>${esc(set.title)}</h1>
        <button class="ct-btn" data-list aria-label="قائمة الصفحات">${icon('rows', 21)}</button>
      </header>
      <div class="pg-line" role="progressbar" aria-label="ما أُتمّ" aria-valuemin="0" aria-valuemax="${items.length}"><i></i></div>
      <div class="pg-body dhikr-list" data-body tabindex="-1" style="--scale:${state.settings.textScale || 1}"></div>
      <footer class="pg-foot">
        <span class="pg-at" data-at></span>
        <div class="pg-bar">
          <span class="pg-side">
            <button class="ct-btn" data-go="-1" aria-label="السابق">${icon('back', 22)}</button>
            <button class="ct-btn" data-go="1" aria-label="التالي">${icon('chevron', 22)}</button>
          </span>
          <button class="pg-count" data-count></button>
          <span class="pg-side end"><button class="ct-btn pg-star" data-star></button></span>
        </div>
      </footer>
    </section>`;
  const el = $('[data-body]', view);

  const controls = () => {
    const x = items[i];
    const n = read(x);
    const c = $('[data-count]', view);
    c.innerHTML = face(x);
    c.classList.toggle('done', n >= x.count);
    c.setAttribute('aria-label', n >= x.count ? 'تمّ' : `عدّ، بقي ${num(x.count - n)}`);
    const s = $('[data-star]', view);
    s.innerHTML = icon('star', 24);
    s.classList.toggle('on', starred(x));
    s.setAttribute('aria-pressed', String(starred(x)));
    s.setAttribute('aria-label', starred(x) ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة');
    $('[data-at]', view).innerHTML = `${num(i + 1)}<i></i>${num(items.length)}`;
    $('[data-at]', view).setAttribute('aria-label', `الصفحة ${num(i + 1)} من ${num(items.length)}`);
    $('[data-go="-1"]', view).disabled = i === 0;
    $('[data-go="1"]', view).disabled = i === items.length - 1;
    const line = $('.pg-line', view);
    line.setAttribute('aria-valuenow', doneCount());
    line.firstElementChild.style.width = `${(doneCount() / items.length) * 100}%`;
  };
  const paint = () => {
    el.innerHTML = body(items[i]);
    controls();
  };
  paint();

  // To another page: the text leaves to one side and the new one comes from the other.
  const go = (to) => {
    clearTimeout(next);
    if (!el.isConnected) return; // the page was left with its list still open
    to = Math.max(0, Math.min(items.length - 1, to));
    el.style.transform = el.style.opacity = '';
    if (to === i) return;
    const forward = to > i;
    i = to;
    place()[set.id] = i;
    save();
    paint();
    el.scrollTop = 0;
    el.classList.remove('pg-fwd', 'pg-bwd');
    void el.offsetWidth; // start the movement again
    el.classList.add(forward ? 'pg-fwd' : 'pg-bwd');
  };

  const count = () => {
    const x = items[i];
    const n = read(x);
    if (n >= x.count) return;
    write(x, n + 1);
    save();
    const over = n + 1 >= x.count;
    haptic(over ? 40 : 12);
    if (x.textAt) paint();
    else controls();
    const c = $('[data-count]', view);
    c.classList.remove('pop');
    void c.offsetWidth;
    c.classList.add('pop');
    if (!over) return void (x.told && toast(x.told));
    if (doneCount() === items.length) return toast(`${icon('check', 18)} ${set.done}`, 'long');
    if (i < items.length - 1) next = setTimeout(() => go(i + 1), 650);
  };

  const star = () => {
    const x = items[i];
    state.favs = starred(x) ? favs().filter((k) => k !== x.id) : [...favs(), x.id];
    save();
    haptic(12);
    toast(starred(x) ? `${icon('star', 18)} في المفضلة` : 'أُزيلت من المفضلة');
    controls();
  };

  const listSheet = () => {
    clearTimeout(next);
    openSheet(
      '<div data-pages></div>',
      (sheet, close) => {
        const box = sheet.querySelector('[data-pages]');
        let only = false;
        const draw = () => {
          const some = items.some(starred);
          if (!some) only = false;
          box.innerHTML = `
            ${some ? `<div class="seg-mini wide pg-filter"><button class="${only ? '' : 'on'}" data-all>الكل</button><button class="${only ? 'on' : ''}" data-fav>المفضلة</button></div>` : ''}
            <div class="pg-list">${items
              .map((x, k) =>
                only && !starred(x)
                  ? ''
                  : `<button class="pg-item ${k === i ? 'on' : ''} ${isDone(x) ? 'done' : ''}" data-k="${k}">
                      <em>${isDone(x) ? icon('check', 17) : num(k + 1)}</em>
                      <span>${x.title ? `<b>${esc(x.title)}</b>` : ''}<span class="${x.quran ? 'pick-q' : ''}">${esc(brief(x))}</span></span>
                      ${starred(x) ? `<i>${icon('star', 16)}</i>` : ''}</button>`
              )
              .join('')}</div>
            ${items.some((x) => read(x)) ? `<button class="btn ghost wide" data-reset>${icon('reset', 18)} البدء من جديد</button>` : ''}`;
        };
        draw();
        box.querySelector('.pg-item.on')?.scrollIntoView({ block: 'center' });
        box.addEventListener('click', async (e) => {
          const k = e.target.closest('[data-k]');
          if (k) {
            close();
            return go(Number(k.dataset.k));
          }
          if (e.target.closest('[data-all], [data-fav]')) {
            only = !!e.target.closest('[data-fav]');
            return draw();
          }
          if (e.target.closest('[data-reset]')) {
            if (!(await confirmSheet('إعادة العدّ من البداية؟', { ok: 'إعادة', danger: false }))) return;
            for (const x of items) write(x, 0);
            save();
            close();
            go(0);
            if (el.isConnected) paint();
          }
        });
      },
      { title: set.title }
    );
  };

  const onClick = (e) => {
    if (Date.now() - moved < 350) return e.preventDefault();
    if (e.target.closest('[data-list]')) return listSheet();
    if (e.target.closest('[data-star]')) return star();
    const g = e.target.closest('[data-go]');
    if (g) return go(i + Number(g.dataset.go));
    if (e.target.closest('[data-count]') || (e.target.closest('[data-body]') && !e.target.closest('a'))) count();
  };

  // The page follows the finger sideways; reading right to left, a swipe to the right brings the next.
  let from = null;
  let side = null; // true: sideways, false: the text scrolls
  let moved = 0;
  const onStart = (e) => {
    side = null;
    from = e.touches.length === 1 && e.target.closest('[data-body]') ? [e.touches[0].clientX, e.touches[0].clientY] : null;
  };
  const onMove = (e) => {
    if (!from) return;
    if (e.touches.length !== 1) return void ((from = null), (el.style.transform = ''));
    const [dx, dy] = [e.touches[0].clientX - from[0], e.touches[0].clientY - from[1]];
    if (side === null && Math.hypot(dx, dy) > 8) side = Math.abs(dx) > 1.2 * Math.abs(dy);
    if (!side) return;
    e.preventDefault();
    clearTimeout(next);
    const end = (dx > 0 && i === items.length - 1) || (dx < 0 && i === 0);
    el.style.transform = `translateX(${dx * (end ? 0.2 : 0.8)}px)`;
    el.style.opacity = String(1 - Math.min(0.6, Math.abs(dx) / 500));
  };
  const onEnd = (e) => {
    if (!from) return;
    const dx = e.changedTouches[0].clientX - from[0];
    from = null;
    if (!side) return;
    moved = Date.now();
    go(e.type === 'touchend' && Math.abs(dx) > 50 ? i + (dx > 0 ? 1 : -1) : i);
  };
  const onKey = (e) => {
    if ($('.sheet-wrap') || e.target.closest?.('input, textarea, select')) return;
    if (e.key === 'ArrowLeft') go(i + 1);
    else if (e.key === 'ArrowRight') go(i - 1);
    else if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest?.('button, a')) {
      e.preventDefault();
      count();
    }
  };
  view.addEventListener('click', onClick);
  view.addEventListener('touchstart', onStart, { passive: true });
  view.addEventListener('touchmove', onMove, { passive: false });
  view.addEventListener('touchend', onEnd);
  view.addEventListener('touchcancel', onEnd);
  document.addEventListener('keydown', onKey);
  const unpinch = textZoom(view);
  return {
    destroy() {
      clearTimeout(next);
      view.removeEventListener('click', onClick);
      view.removeEventListener('touchstart', onStart);
      view.removeEventListener('touchmove', onMove);
      view.removeEventListener('touchend', onEnd);
      view.removeEventListener('touchcancel', onEnd);
      document.removeEventListener('keydown', onKey);
      unpinch();
    },
  };
}

// The first words of a page, for the list: a surah's own words, after its basmala.
function brief(x) {
  const t = x.text.replace(/^بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ(\n| \S (?=ٱلۡحَمۡدُ))/, '').replace(/[\uFC00-\uFD1D]/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length > 130 ? `${t.slice(0, t.lastIndexOf(' ', 128))}…` : t;
}
