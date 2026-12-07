// My adhkar (the user's own list, with counters, which can also be
// filled from the authentic adhkar), and the full-screen tasbeeh.

import { CATEGORIES, CATEGORY_BY_ID, MY_ADHKAR, vocalised } from '../adhkar-data.js';
import { num } from '../dates.js';
import { icon } from '../icons.js';
import { newDay, onChange, save, state, uid } from '../store.js';
import { today } from '../today.js';
import { chime, tick, unlockAudio } from '../timers.js';
import { $, $$, confirmSheet, esc, FONT_NAMES, FONTS, WEIGHTS, haptic, hapticSwitch, openSheet, pageHeader, pinchZoom, ring, segmented, shareText, toast, toggle } from '../ui.js';
import * as notebook from './notebook.js';
import { qcfRuns, qcfVerse } from '../qcf.js';


// ---- Morning, evening, sleep and waking: tap a card to count it down ----

export const WIRDS = ['morning', 'evening', 'sleep', 'waking'];
const WIRD_TABS = [
  ['#/adhkar/morning', 'الصباح'],
  ['#/adhkar/evening', 'المساء'],
  ['#/adhkar/sleep', 'النوم'],
  ['#/adhkar/waking', 'الاستيقاظ'],
];

const counts = () => {
  newDay(today().key);
  return state.progress.counts;
};
// A dhikr said a hundred times is counted on the tasbeeh's full screen (#/tasbeeh/w-<id>); back
// on its wird the page opens at its card.
export const TSB_FROM = 100;
let returnTo = null;

// Two fingers on a page of adhkar resize its text and its verses together (saved when they lift).
export function textZoom(view) {
  const s = state.settings;
  let base = null;
  const clamp = (v, lo, hi) => Math.round(Math.max(lo, Math.min(hi, v)) * 100) / 100;
  return pinchZoom(
    view,
    () => {
      base = [s.textScale || 1, s.ayahScale || 1];
      return 1;
    },
    (f) => {
      s.textScale = clamp(base[0] * f, 0.85, 1.6);
      s.ayahScale = clamp(base[1] * f, 0.8, 1.6);
      for (const el of view.querySelectorAll('.dhikr-list')) el.style.setProperty('--scale', s.textScale);
      document.documentElement.style.setProperty('--qscale', s.ayahScale);
    },
    () => {
      save();
      toast(`${icon('zoomIn', 18)} حجم الخط ${num(Math.round(s.textScale * 100))}٪`);
    }
  );
}

export const wirdDone = (cat) => cat.items.filter((x) => (counts()[x.id] || 0) >= x.count).length;

export function renderWird(view, id) {
  const cat = CATEGORY_BY_ID[id];

  const draw = () => {
    const c = counts();
    const done = wirdDone(cat);
    view.innerHTML = `
      ${pageHeader(cat.title, {
        back: '#/mathur',
        sub: `<span data-done>${num(done)}</span> من ${num(cat.items.length)} • ${esc(cat.subtitle)}`,
        actions: `<button class="icon-btn ghost" data-reset aria-label="البدء من جديد">${icon('reset', 22)}</button>`,
      })}
      ${WIRD_TABS.some(([h]) => h === `#/adhkar/${id}`) ? segmented(WIRD_TABS, `#/adhkar/${id}`) : ''}
      <div class="cat-bar"><i data-bar style="width:${(done / cat.items.length) * 100}%"></i></div>
      <section class="dhikr-list" style="--scale:${state.settings.textScale}">
        ${cat.items.map((x, i) => wirdCard(x, c[x.id] || 0)).join('')}
      </section>
      <div class="finish ${done === cat.items.length ? 'show' : ''}" data-finish>
        ${icon('check', 28)}<b>أتممت ${esc(cat.title)}</b><span>تقبّل الله منك</span>
      </div>`;
  };
  draw();
  if (returnTo) {
    const back = view.querySelector(`.dhikr[data-id="${returnTo}"]`);
    returnTo = null;
    if (back) requestAnimationFrame(() => back.scrollIntoView({ block: 'center' }));
  }

  const count = (card, item) => {
    const c = counts();
    const n = c[item.id] || 0;
    if (n >= item.count) return;
    c[item.id] = n + 1;
    save();
    haptic();
    const left = item.count - c[item.id];
    card.querySelector('[data-left]').textContent = left ? num(left) : '';
    card.querySelector('.counter').classList.add('bump');
    setTimeout(() => card.querySelector('.counter')?.classList.remove('bump'), 160);
    if (item.count > 1) card.querySelector('.counter-ring').innerHTML = ring(c[item.id] / item.count, RING, 3);
    if (left) return;
    // Done: the card shows the small green tick in its bottom left corner instead of its counter.
    if (item.count > 1) card.outerHTML = wirdCard(item, c[item.id]);
    else {
      card.classList.add('done');
      card.querySelector('[data-left]').innerHTML = icon('check', 12);
    }
    haptic(30);
    const done = wirdDone(cat);
    $('[data-done]', view).textContent = num(done);
    $('[data-bar]', view).style.width = `${(done / cat.items.length) * 100}%`;
    if (done === cat.items.length) $('[data-finish]', view).classList.add('show'); // the page stays where it is
  };

  view.onclick = async (e) => {
    if (e.target.closest('[data-reset]')) {
      if (!(await confirmSheet('إعادة عدّاد هذه الأذكار من البداية؟', { ok: 'إعادة', danger: false }))) return;
      const c = counts();
      for (const x of cat.items) delete c[x.id];
      save();
      draw();
      return window.scrollTo({ top: 0 });
    }
    const card = e.target.closest('.dhikr');
    if (!card) return;
    const item = cat.items.find((x) => x.id === card.dataset.id);
    if (e.target.closest('summary, details')) return;
    if (item.count >= TSB_FROM && (counts()[item.id] || 0) < item.count) {
      returnTo = item.id;
      location.replace(`#/tasbeeh/w-${item.id}`);
      return;
    }
    count(card, item);
  };
  const unpinch = textZoom(view);
  return {
    destroy() {
      view.onclick = null;
      unpinch();
    },
  };
}

const RING = 38; // the counter's ring, in px (css .dhikr-count .counter)

function wirdCard(x, n) {
  // A verse in the mushaf font (js/qcf.js) when it has its glyphs, else in the chosen Quran font.
  const runs = x.quran ? qcfRuns(x.text) : null;
  const bRuns = runs && x.before ? qcfRuns(x.before) : null;
  const before = x.before && !['sl-22', 'sl-3'].includes(x.id) ? (bRuns ? qcfVerse(x.before, bRuns) : esc(x.before)) : '';
  const done = n >= x.count;
  const left = x.count - n;
  const TICK = `<span class="counter once" aria-hidden="true"><span data-left>${done ? icon('check', 12) : ''}</span></span>`;
  // A dhikr said once has its tick in the bottom left corner; when its text is the last line of
  // the card, a little room is kept at the end of that line so the tick never covers a word.
  // A dhikr counted to its end loses its ring for the same small green tick.
  const small = x.count === 1 || done;
  // A counted dhikr with nothing under its text keeps the same kind of room, wider, for its count and
  // ring, which then sit at the end of its last line instead of on a row of their own.
  const bare = !x.ref && !x.note && !x.virtue;
  const room = bare ? `<span class="${small ? 'tick-room' : 'count-room'}"></span>` : '';
  const whole = { 'sl-22': 32, 'sl-3': 67 }[x.id];
  const body = whole
    ? `<a class="read-surah" href="#/read/${whole}">${icon('book', 20)}<span><b>اقرأ ${esc(x.title || 'السورة')} كاملة</b><small>صفحات مصحف المدينة</small></span>${icon('chevron', 16)}</a>`
    : x.quran ? `<span class="ayah-br">﴿</span>${runs ? qcfVerse(x.text, runs) : esc(x.text)}<span class="ayah-br">﴾</span>` : esc(x.text);
  const times = x.count === 2 ? 'مرتان' : `${num(x.count)} ${x.count <= 10 ? 'مرات' : 'مرة'}`;
  // The text has the card's whole width from its first line: the title (if any) is a small line
  // above it, and the count with its counter (a ring counting down) sits in the card's foot, beside
  // the reference; a dhikr said once has only its small tick in the bottom corner.
  const ref = x.ref ? `<span class="ref">${esc(x.ref)}</span>` : '';
  return `<article class="dhikr ${done ? 'done' : ''} ${x.quran ? 'quran' : ''} ${small ? 'once' : bare ? 'foot-in' : ''}" data-id="${x.id}">
    ${small ? TICK : ''}
    ${x.title ? `<h3 class="dhikr-title">${esc(x.title)}</h3>` : ''}
    <div class="dhikr-text ${x.quran && !whole ? 'hafs' : ''} ${runs && !whole ? 'qcf' : ''}">${before ? `<span class="before${bRuns ? ' qcf-before' : ''}">${before}</span>` : ''}${body}${room}</div>
    ${x.note ? `<p class="dhikr-note">${icon('info', 15)} ${esc(x.note)}</p>` : ''}
    ${x.virtue ? `<details class="virtue"><summary>${icon('stars', 16)} الفضل</summary><p>${esc(x.virtue)}</p></details>` : ''}
    ${
      small
        ? ref
        : `<div class="dhikr-foot">${ref}<div class="dhikr-count">
      <span class="times">${x.count >= TSB_FROM ? icon('beads', 12) : ''}${times}</span>
      <button class="counter" aria-label="عدّ">
        <span class="counter-ring">${ring(n / x.count, RING, 3)}</span>
        <span class="counter-num" data-left>${num(left)}</span>
      </button>
    </div></div>`
    }
  </article>`;
}

// Cards for the four wirds at the top of "my adhkar".
function wirdCards() {
  return `<section class="wird-cards">${WIRDS.map((id) => {
    const c = CATEGORY_BY_ID[id];
    const done = wirdDone(c);
    const all = c.items.length;
    return `<a class="wird-card tone-${c.tone}" href="#/adhkar/${id}">
      <span class="wc-ring">${ring(done / all, 46, 4)}<i>${done === all ? icon('check', 18) : icon(c.icon, 20)}</i></span>
      <b>${esc(c.title.replace('أذكار ', ''))}</b>
      <small>${done === all ? 'تمّت' : `${num(done)} / ${num(all)}`}</small>
    </a>`;
  }).join('')}</section>`;
}

// ---- The adhkar of the Book and Sunnah («الأذكار المأثورة», in the tools) ----
// The four daily wirds with today's progress, the other sets, and a way to copy any of them
// into «أذكاري» with its own counter.

export function renderMathur(view) {
  const others = CATEGORIES.filter((c) => !WIRDS.includes(c.id));
  const draw = () => {
    newDay(today().key);
    view.innerHTML = `
      ${pageHeader('الأذكار المأثورة', { back: '#/tools', sub: 'من الكتاب والسنة، بعددها ومصادرها' })}
      <h3 class="section-title small">${icon('sunrise', 16)} الأوراد اليومية</h3>
      ${wirdCards()}
      <h3 class="section-title small">${icon('book', 16)} أذكار وأدعية</h3>
      <section class="group mathur-list">
        ${others
          .map(
            (c) => `<a class="row" href="#/adhkar/${c.id}">
              <span class="row-icon tone-${c.tone}">${icon(c.icon, 20)}</span>
              <span class="row-label">${esc(c.title)}<small>${esc(c.subtitle)}</small></span>
              <span class="row-value">${num(c.items.length)}</span>${icon('chevron', 16)}</a>`
          )
          .join('')}
      </section>
      <button class="btn ghost wide pick-more" data-pick>${icon('plus', 20)} أضف منها إلى أذكاري</button>
      <p class="hint center">ما تضيفه يصير في «أذكاري» بعدّاد خاص، وتبقى هنا كما هي.</p>`;
  };
  draw();
  const onClick = (e) => {
    if (e.target.closest('[data-pick]')) pickAdhkar(draw);
  };
  view.addEventListener('click', onClick);
  return { destroy: () => view.removeEventListener('click', onClick) };
}

// ---- «دفتري»: the day's four wirds, then the user's own adhkar and duas in two tabs ----

let bookTab = 'adhkar'; // the tab «دفتري» shows: 'adhkar' (أذكاري) or 'duas' (أدعيتي)

export function renderMine(view, focusId, tab) {
  if (tab) bookTab = tab;
  if (focusId) bookTab = 'adhkar';
  let duas = null; // the duas tab while it is shown
  const draw = () => {
    newDay(today().key);
    duas?.destroy();
    duas = null;
    const list = state.custom;
    const TABS = [['adhkar', 'أذكاري', list.length], ['duas', 'أدعيتي', state.notebook.length]];
    view.innerHTML = `
      ${pageHeader('دفتري', {
        sub: 'أوراد يومك، وأذكارك وأدعيتك',
        actions: `<button class="icon-btn primary" data-add aria-label="${bookTab === 'duas' ? 'دعاء جديد' : 'إضافة ذكر'}">${icon('plus', 22)}</button>`,
      })}
      ${wirdCards()}
      <div class="fx-tabs book-tabs" role="tablist">${TABS.map(([k, l, n]) => `<button role="tab" aria-selected="${bookTab === k}" class="${bookTab === k ? 'on' : ''}" data-pane="${k}">${l}${n ? `<small>${num(n)}</small>` : ''}</button>`).join('')}</div>
      <div data-book></div>`;
    const body = $('[data-book]', view);
    if (bookTab === 'duas') {
      duas = notebook.render(body);
      return;
    }
    body.innerHTML = list.length
      ? `<section class="mine-list">${list.map(mineCard).join('')}</section>
         <a class="mine-mathur" href="#/mathur">${icon('book', 18)} الأذكار المأثورة في «الأدوات»، ومنها تضيف إلى أذكارك</a>`
      : `<div class="empty">
          <div class="empty-art">${icon('beads', 44)}</div>
          <b>أضف ذكرك الأول</b>
          <p>اكتب الذكر الذي تحب المداومة عليه، وحدّد عدده اليومي، واختر وقتاً ليذكّرك التطبيق به.</p>
          <button class="btn primary" data-add>${icon('plus', 20)} إضافة ذكر</button>
          <a class="btn ghost" href="#/mathur">${icon('book', 20)} الأذكار المأثورة</a>
        </div>`;
    if (focusId) {
      const el = $(`[data-id="${CSS.escape(focusId)}"]`, view);
      if (el) {
        el.classList.add('flash');
        setTimeout(() => el.scrollIntoView({ block: 'center' }), 50);
      }
      focusId = null;
    }
  };
  draw();

  const onClick = (e) => {
    const tb = e.target.closest('[data-pane]');
    if (tb) {
      if (bookTab === tb.dataset.pane) return;
      bookTab = tb.dataset.pane;
      history.replaceState(null, '', bookTab === 'duas' ? '#/notebook' : '#/mine');
      return draw();
    }
    if (bookTab === 'duas') {
      if (e.target.closest('.page-head [data-add]')) duas?.add();
      return;
    }
    if (e.target.closest('[data-add]')) return editCustom(null, draw);
    const card = e.target.closest('.mine');
    if (!card) return;
    const item = state.custom.find((c) => c.id === card.dataset.id);
    if (e.target.closest('[data-more]')) return customMenu(item, draw);
    // Counting happens on the full-screen counter, so scrolling the list never adds a count.
    haptic();
    location.replace(`#/tasbeeh/${item.id}`);
  };
  view.addEventListener('click', onClick);
  // The tabs' counts follow what is added or deleted in either list.
  const counts = () => {
    for (const [k, n] of [['adhkar', state.custom.length], ['duas', state.notebook.length]]) {
      const t = $(`.book-tabs [data-pane="${k}"]`, view);
      if (!t) continue;
      let sm = t.querySelector('small');
      if (!n) sm?.remove();
      else (sm || t.appendChild(Object.assign(document.createElement('small')))).textContent = num(n);
    }
  };
  const off = onChange(counts);
  return {
    destroy: () => {
      view.removeEventListener('click', onClick);
      duas?.destroy();
      off();
    },
  };
}

// The text, then a row with today's count, the total and the way into the counter, over a
// thin bar along the card's foot for today's share (no ring).
function mineCard(c) {
  const n = c.today || 0;
  const done = c.target && n >= c.target;
  const share = c.target ? Math.min(1, n / c.target) : 0;
  return `<article class="mine ${done ? 'done' : ''}" data-id="${c.id}">
    <p class="mine-text ${c.quran ? 'hafs' : ''}">${c.quran && qcfRuns(c.text) ? qcfVerse(c.text, qcfRuns(c.text)) : esc(c.text)}</p>
    ${c.ref ? `<p class="mine-ref">${esc(c.ref)}</p>` : ''}
    <div class="mine-foot">
      <span class="mine-num"><b>${num(n)}</b><small>${c.target ? `من ${num(c.target)}` : 'عدد مفتوح'}</small></span>
      <span class="mine-total">المجموع ${num(c.total || 0)}</span>
      <span class="mine-go" role="button" aria-label="عُدّ هذا الذكر">${done ? `${icon('check', 16)} تمّ` : `عُدّ ${icon('chevron', 16)}`}</span>
    </div>
    ${c.target ? `<i class="mine-bar"><i style="width:${share * 100}%"></i></i>` : ''}
    <button class="icon-btn ghost sm more" data-more aria-label="خيارات">${icon('more', 20)}</button>
  </article>`;
}

function customMenu(item, redraw) {
  openSheet(
    `<p class="sheet-preview">${esc(item.text)}</p>
     <div class="menu">
       <button data-a="edit">${icon('edit', 20)} تعديل</button>
       <button data-a="reset">${icon('reset', 20)} تصفير عدّاد اليوم</button>
       <button data-a="note">${icon('book', 20)} نسخه إلى أدعيتي</button>
       <button data-a="share">${icon('share', 20)} مشاركة</button>
       <button data-a="delete" class="danger">${icon('trash', 20)} حذف</button>
     </div>`,
    (el, close) => {
      el.addEventListener('click', async (e) => {
        const a = e.target.closest('[data-a]')?.dataset.a;
        if (!a) return;
        close();
        if (a === 'edit') editCustom(item, redraw);
        if (a === 'reset') {
          item.today = 0;
          save();
          redraw();
        }
        if (a === 'note') {
          state.notebook.unshift({ id: uid(), title: '', text: item.text, pinned: false, created: Date.now(), updated: Date.now() });
          save();
          toast(`${icon('check', 18)} أُضيف إلى أدعيتي`);
        }
        if (a === 'share') shareText(item.text);
        if (a === 'delete' && (await confirmSheet('حذف هذا الذكر من أذكاري؟'))) {
          state.custom = state.custom.filter((c) => c.id !== item.id);
          save();
          redraw();
        }
      });
    },
    { title: 'الذكر' }
  );
}

const TARGETS = [0, 3, 7, 10, 33, 100, 1000];

export function editCustom(item, onDone, preset = {}) {
  const c = item || { text: preset.text || '', target: 33 };
  openSheet(
    `<form class="form" data-form>
       <label class="field"><span>نص الذكر</span>
         <textarea name="text" rows="4" required placeholder="مثال: سبحان الله وبحمده، سبحان الله العظيم">${esc(c.text)}</textarea></label>
       <div class="field"><span>العدد اليومي</span>
         <div class="chips" data-targets>
           ${TARGETS.map((t) => `<button type="button" class="chip-opt ${c.target === t ? 'on' : ''}" data-t="${t}">${t ? num(t) : 'مفتوح'}</button>`).join('')}
         </div>
         <input type="number" name="target" inputmode="numeric" min="0" max="100000" value="${c.target || ''}" placeholder="أو اكتب عدداً">
       </div>
       <div class="sheet-actions">
         <button class="btn primary" type="submit">${item ? 'حفظ' : 'إضافة'}</button>
         <button class="btn ghost" type="button" data-close>إلغاء</button>
       </div>
     </form>`,
    (el, close) => {
      const form = el.querySelector('form');
      el.querySelector('[data-targets]').addEventListener('click', (e) => {
        const b = e.target.closest('[data-t]');
        if (!b) return;
        $$('.chip-opt', el).forEach((x) => x.classList.toggle('on', x === b));
        form.target.value = b.dataset.t === '0' ? '' : b.dataset.t;
      });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = form.text.value.trim();
        if (!text) return;
        const target = Math.max(0, Math.min(100000, parseInt(form.target.value, 10) || 0));
        if (item) Object.assign(item, { text, target });
        else state.custom.unshift({ id: uid(), text, target, today: 0, total: 0, created: Date.now() });
        save();
        close();
        toast(`${icon('check', 18)} ${item ? 'حُفظ التعديل' : 'أُضيف الذكر إلى أذكاري'}`);
        onDone?.();
      });
      if (!item) setTimeout(() => form.text.focus(), 300);
    },
    { title: item ? 'تعديل الذكر' : 'ذكر جديد' }
  );
}

// Adds adhkar from the Book and Sunnah to "my adhkar", a whole set or one by one.
function pickAdhkar(redraw) {
  const have = new Set(state.custom.map((c) => c.text));
  openSheet(
    `<p class="hint">اختر ما تريد إضافته إلى أذكارك، بعدده ومصدره. يمكنك تعديله أو حذفه بعد ذلك.</p>
     ${CATEGORIES.map(
       (c) => `<details class="pick-cat">
         <summary><span class="tone-${c.tone} pick-icon">${icon(c.icon, 18)}</span><b>${esc(c.title)}</b><small>${num(c.items.length)}</small></summary>
         <button type="button" class="btn ghost wide" data-all="${c.id}">${icon('plus', 18)} أضف الكل</button>
         ${c.items
           .map(
             (x) => `<label class="pick-item"><input type="checkbox" value="${x.id}" ${have.has(x.text) ? 'checked disabled' : ''}>
               <span>${x.title ? `<b>${esc(x.title)}</b> ` : ''}${esc(x.text.length > 140 ? x.text.slice(0, 137) + '…' : x.text)}<small>${x.count > 1 ? `${num(x.count)} مرات • ` : ''}${esc(x.ref || '')}</small></span></label>`
           )
           .join('')}
       </details>`
     ).join('')}
     <div class="sheet-actions sticky"><button class="btn primary" data-add-picked>إضافة المحدد إلى أذكاري</button></div>`,
    (el, close) => {
      const items = Object.fromEntries(CATEGORIES.flatMap((c) => c.items.map((x) => [x.id, x])));
      const add = (ids) => {
        let n = 0;
        for (const id of ids) {
          const x = items[id];
          if (!x || have.has(x.text)) continue;
          const text = (x.before ? x.before + '\n' : '') + x.text;
          state.custom.push({ id: uid(), text, target: x.count, ref: x.ref || '', quran: !!x.quran, today: 0, total: 0, created: Date.now() });
          have.add(x.text);
          n++;
        }
        save();
        close();
        toast(n ? `${icon('check', 18)} أُضيف ${num(n)} إلى أذكاري` : 'لم تختر شيئاً جديداً');
        redraw();
      };
      el.addEventListener('click', (e) => {
        const all = e.target.closest('[data-all]');
        if (all) return add(CATEGORIES.find((c) => c.id === all.dataset.all).items.map((x) => x.id));
        if (e.target.closest('[data-add-picked]')) add($$('input:checked:not(:disabled)', el).map((i) => i.value));
      });
    },
    { title: 'من الأذكار المأثورة' }
  );
}

// ---- Tasbeeh (السبحة): a full-screen counter; tap anywhere to count ----

const PHRASES = MY_ADHKAR;
const T_TARGETS = [33, 99, 100, 1000, 0];
const FONT_MIN = 22;
const FONT_MAX = 110;

// Backgrounds and dhikr colours for the tasbeeh screen; `light` backgrounds get dark controls.
const T_BGS = [
  { id: 'blue', name: 'أزرق', css: '' },
  { id: 'emerald', name: 'زمردي', css: 'linear-gradient(170deg, #0f5c4d 0%, #083a32 50%, #04201b 100%)' },
  { id: 'black', name: 'أسود', css: '#000' },
  { id: 'night', name: 'كحلي', css: 'linear-gradient(170deg, #1d2b4f 0%, #0d1730 55%, #060b1a 100%)' },
  { id: 'plum', name: 'بنفسجي', css: 'linear-gradient(170deg, #4a2a6b 0%, #2a1442 55%, #150823 100%)' },
  { id: 'maroon', name: 'عنابي', css: 'linear-gradient(170deg, #6b2232 0%, #3d0f1b 55%, #1f060c 100%)' },
  { id: 'brown', name: 'بني', css: 'linear-gradient(170deg, #5b4127 0%, #362414 55%, #1b1209 100%)' },
  { id: 'gray', name: 'رمادي', css: 'linear-gradient(170deg, #3a3f45 0%, #202428 55%, #0f1113 100%)' },
  { id: 'sand', name: 'رملي', css: 'linear-gradient(170deg, #f7efdc 0%, #ecdcb7 100%)', light: true },
  { id: 'white', name: 'أبيض', css: '#fbfaf6', light: true },
  { id: 'light', name: 'فاتح', css: '#f7f7f9', light: true },
];
const T_INKS = ['#ffffff', '#e3c27a', '#a7f3d0', '#bae6fd', '#fbcfe8', '#fde68a', '#0f5c4d', '#7a4b12', '#1e293b', '#000000'];
const DIM_STEPS = [0, 30, 50, 70];
const DIM_MAX = 85;
// Each look keeps its own background: black for the classic, white for the beads, green for the ring.
// Fonts whose vowel marks push the words off their line in Safari: the dhikr is shown bare in them.
const NO_MARKS = ['plex', 'cairo', 'ruqaa'];
const BG_OF = { classic: 'black', beads: 'white', ring: 'emerald' };
const tsbLook = (t) => (BG_OF[t.style] ? t.style : 'classic');
const tsbBg = (t) => T_BGS.find((b) => b.id === (t.bgs?.[tsbLook(t)] || BG_OF[tsbLook(t)])) || T_BGS[0];

// Istighfar has no fixed number: it is counted openly, and each one also goes to «متابعتي».
export const isIstighfar = (text) => /[أا]ستغفر/.test(text || '');

// With an id, the screen counts one of «أذكاري» towards its daily number instead of the
// tasbeeh's own dhikr; with «g-<id>» it runs a group, one dhikr after another, each to its
// number. The look (colours, sizes, dimming) is shared.
export function renderTasbeeh(view, mineId) {
  const t = state.tasbeeh;
  const dayNow = today().key;
  if (t.day !== dayNow) {
    t.day = dayNow;
    t.today = 0;
    save();
  }
  t.fontSize ||= 40;
  t.counterSize ||= 1;
  t.dim ||= 0;
  tasbeehList();
  newDay(dayNow);
  const group = mineId?.startsWith('g-') ? state.groups.find((g) => g.id === mineId.slice(2) && g.items.length) : null;
  // A dhikr of the morning or evening wird, counted into the wird (and kept within its number).
  const wirdCat = mineId?.startsWith('w-') ? WIRDS.map((id) => CATEGORY_BY_ID[id]).find((c) => c.items.some((x) => x.id === mineId.slice(2))) : null;
  const wirdItem = wirdCat?.items.find((x) => x.id === mineId.slice(2));
  const wird = wirdItem
    ? {
        id: wirdItem.id,
        text: wirdItem.text,
        target: wirdItem.count,
        quran: wirdItem.quran,
        get today() {
          return counts()[wirdItem.id] || 0;
        },
        set today(v) {
          counts()[wirdItem.id] = Math.max(0, Math.min(wirdItem.count, v));
        },
        get total() {
          return t.total;
        },
        set total(v) {
          t.total = v;
          t.today = (t.today || 0) + 1;
        },
        get fontSize() {
          return t.wirdFont;
        },
        set fontSize(v) {
          t.wirdFont = v;
        },
      }
    : null;
  const mine = wird || (mineId && !group ? state.custom.find((c) => c.id === mineId) : null);
  if (mineId && !mine && !group) {
    location.replace(mineId.startsWith('g-') ? '#/tasbeeh' : '#/mine');
    return null;
  }
  const backTo = group ? '#/tasbeeh' : wird ? `#/adhkar/${wirdCat.id}` : mine ? `#/mine/${mine.id}` : '#/home';
  if (wird) returnTo = wird.id;
  if (group) group.i = Math.max(0, Math.min(group.items.length - 1, group.i || 0));
  const step = () => group.items[group.i];
  const box = mine || t; // whose text size is shown and changed (each dhikr of «أذكاري» keeps its own)
  // What is counted: the tasbeeh's dhikr (in rounds of its target) or a dhikr of «أذكاري».
  const src = group
    ? {
        phrase: () => step().text,
        count: () => group.count || 0,
        target: () => step().target || 0,
        today: () => t.today || 0,
        total: () => t.total,
        add() {
          group.count = (group.count || 0) + 1;
          t.total += 1;
          t.today = (t.today || 0) + 1;
        },
        reset: () => (group.count = 0),
      }
    : mine
    ? {
        phrase: () => mine.text,
        count: () => mine.today || 0,
        target: () => mine.target || 0,
        today: () => mine.today || 0,
        total: () => mine.total || 0,
        add() {
          mine.today = (mine.today || 0) + 1;
          mine.total = (mine.total || 0) + 1;
        },
        reset: () => (mine.today = 0),
      }
    : {
        phrase: () => t.phrase,
        count: () => t.count,
        target: () => t.target,
        today: () => t.today || 0,
        total: () => t.total,
        add() {
          t.count += 1;
          t.total += 1;
          t.today = (t.today || 0) + 1;
        },
        reset: () => (t.count = 0),
      };
  const roundText = () => {
    const [c, n] = [src.count(), src.target()];
    if (!n) return 'عدّ مفتوح بلا حد';
    if (group) return `الهدف ${num(n)} • ثم ${group.i + 1 < group.items.length ? 'الذكر التالي' : 'تتم المجموعة'}`;
    if (wird) return c >= n ? `تمّ — ${wird.target === 100 ? 'مائة مرة' : num(n)}` : `من ${num(n)} • ${esc(wirdCat.title)}`;
    if (mine) return c >= n ? `أتممت وردك اليومي (${num(n)})` : `الهدف اليومي ${num(n)}`;
    return `الدورة ${num(Math.ceil(c / n) || 1)} • الهدف ${num(n)}`;
  };

  // «حبّات المسبحة»: a ring of 33 beads filling clockwise as the count goes round, the count in
  // its middle.
  const BEADS = 33;
  const beadsOn = () => t.style === 'beads';
  const roundOf = () => {
    const [c, n] = [src.count(), src.target()];
    const size = n || BEADS;
    const inRound = c > 0 && c % size === 0 ? size : c % size;
    return { c, n, size, inRound, rounds: Math.floor(c / size) };
  };
  // The ring turns one bead with every count, like beads drawn under the thumb: the bead being
  // said is always at the top, the ones said trail behind it.
  const beadState = () => {
    const { c, n, size, inRound } = roundOf();
    const filled = Math.round((inRound / size) * BEADS);
    const top = c > 0 ? (c - 1) % BEADS : 0; // the bead now at the top
    return { c, n, inRound, filled, top, turn: c > 0 ? c - 1 : 0 };
  };
  const beadClass = (i, { filled, top }) => {
    const back = (top - i + BEADS) % BEADS; // how far behind the top bead
    return `tb-bead ${back < filled ? 'on' : ''} ${filled > 0 && back === 0 ? 'cur' : ''}`;
  };
  const ringHTML = () => {
    const st = beadState();
    const R = 128;
    const beads = Array.from({ length: BEADS }, (_, i) => {
      const a = (-90 + (i * 360) / BEADS) * (Math.PI / 180); // from the top, clockwise
      return `<circle class="${beadClass(i, st)}" cx="${(150 + R * Math.cos(a)).toFixed(1)}" cy="${(150 + R * Math.sin(a)).toFixed(1)}" r="7.5"/>`;
    }).join('');
    return `<svg class="tb-svg" viewBox="0 0 300 300" aria-hidden="true"><defs><linearGradient id="tbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--tb-1)"/><stop offset="1" stop-color="var(--tb-2)"/></linearGradient></defs>
      <circle class="tb-track" cx="150" cy="150" r="${R}"/><circle class="tb-core" cx="150" cy="150" r="96"/>
      <circle class="tb-halo ${st.filled ? 'on' : ''}" cx="150" cy="${150 - R}" r="17"/>
      <g class="tb-rot" style="transform:rotate(${((-st.turn * 360) / BEADS).toFixed(2)}deg)">${beads}</g></svg>
      <div class="tb-mid"><b data-count>${num(st.n ? st.inRound : st.c)}</b><small>ذكراً</small></div>`;
  };
  // After a count the same beads turn on (no redraw), so the turn is seen.
  const turnBeads = () => {
    const st = beadState();
    $('.tb-rot', view).style.transform = `rotate(${((-st.turn * 360) / BEADS).toFixed(2)}deg)`;
    $$('.tb-bead', view).forEach((b, i) => b.setAttribute('class', beadClass(i, st)));
    $('.tb-halo', view).classList.toggle('on', st.filled > 0);
    $('[data-count]', view).textContent = num(st.n ? st.inRound : st.c);
  };
  // «الحلقة»: the dhikr in the naskh hand over black, the count inside a golden ring that fills
  // with the round. A dhikr of a group waits, once its number is said, for «التالي».
  const ringOn = () => t.style === 'ring';
  // The ring shows the usual adhkar lightly vocalised, in the fonts that place the marks well.
  const shown = (text) => (ringOn() && !mine?.quran && !NO_MARKS.includes(state.settings.fontTsb) ? vocalised(text) : text);
  const ARC = 2 * Math.PI * 132;
  const arcHTML = () => {
    const { c, n, inRound } = roundOf();
    const done = !!n && c > 0 && inRound === n;
    return `<svg class="tr-svg" viewBox="0 0 300 300" aria-hidden="true">
      <circle class="tr-track" cx="150" cy="150" r="132"/>
      <circle class="tr-arc" cx="150" cy="150" r="132" transform="rotate(-90 150 150)" stroke-dasharray="${ARC.toFixed(1)}" stroke-dashoffset="${(ARC * (1 - (n ? inRound / n : 0))).toFixed(1)}"/></svg>
      <div class="tr-mid ${done ? 'done' : ''}"><b data-count>${num(n ? inRound : c)}</b><small>${done ? (mine ? 'تمّ العدد' : 'اكتملت الدورة') : n ? `من ${num(n)}` : 'عدّ مفتوح'}</small></div>`;
  };
  const arcFoot = () => {
    const { c, n, inRound, rounds } = roundOf();
    const done = !!n && c > 0 && inRound === n;
    if (group && done) {
      const last = group.i + 1 >= group.items.length;
      const next = group.items[last ? 0 : group.i + 1].text;
      return `<button class="tr-next" data-next><span>${last ? 'تمّت المجموعة — من أولها' : `التالي: ${esc(shown(next).slice(0, 80))}`}</span>${icon('chevron', 18)}</button>
        <small>أو اضغط على الشاشة لبدء دورة جديدة</small>`;
    }
    if (!n) return `<small>المجموع ${num(src.total())}</small>`;
    if (mine) return `<small>${roundText()}</small>`;
    return `<small>الدورة ${num(done ? rounds : rounds + 1)}${done ? ' • اضغط لبدء دورة جديدة' : ''}</small>`;
  };
  const footHTML = () => {
    const { c, n, inRound, rounds } = roundOf();
    if (!n) return `<span>عدّ مفتوح • المجموع ${num(c)}</span>`;
    const done = inRound === n && c > 0;
    return `<span class="tb-done ${done ? 'on' : ''}">${done ? icon('check', 13) : ''}</span><span>${num(inRound)} / ${num(n)}${rounds ? ` • دورات: ${num(rounds)}` : ''}</span>`;
  };

  // The controls wait off the screen, so the dhikr has all of it: a swipe to the left (or the
  // tab at the edge) slides them in, a swipe back or a tap outside sends them away.
  let drawer = false;
  const drawerHTML = () => `${
    group
      ? `
        <div class="tsb-steps" data-ui>
          <button data-go="-1" ${group.i ? '' : 'disabled'} aria-label="الذكر السابق">${icon('back', 16)}</button>
          <span>${num(group.i + 1)} / ${num(group.items.length)}</span>
          <button data-go="1" ${group.i + 1 < group.items.length ? '' : 'disabled'} aria-label="الذكر التالي">${icon('chevron', 16)}</button>
        </div>`
      : ''
  }
        <button class="tsb-handle" data-ui data-drawer aria-label="أدوات السبحة">${icon('chevron', 20)}</button>
        <div class="tsb-drawer ${drawer ? 'open' : ''}" data-ui data-panel>
          <button data-d="sound" class="${t.tapSound ? '' : 'off'}"><i>${icon('sound', 24)}</i>الصوت</button>
          <button data-d="vibrate" class="${state.settings.haptics ? '' : 'off'}"><i>${icon('vibrate', 24)}</i>الاهتزاز</button>
          <button data-d="reset"><i>${icon('reset', 24)}</i>تصفير</button>
          <button data-d="share"><i>${icon('share', 24)}</i>مشاركة</button>
          <button data-d="settings"><i>${icon('more', 24)}</i>الإعدادات</button>
        </div>`;
  const setDrawer = (on) => {
    drawer = on;
    $('[data-panel]', view)?.classList.toggle('open', on);
    $('[data-area]', view)?.classList.toggle('drawer-open', on);
  };
  const drawerAct = (d) => {
    if (d === 'sound') {
      t.tapSound = !t.tapSound; // a click with every count
      if (t.tapSound) {
        unlockAudio();
        tick();
        toast('صوت العدّ مفعّل — لا يُسمع والجوال على الصامت');
      }
    } else if (d === 'vibrate') {
      state.settings.haptics = !state.settings.haptics;
      if (state.settings.haptics) haptic(30, true);
    } else if (d === 'reset') return reset(true);
    else if (d === 'share') return shareSheet();
    else if (d === 'settings') {
      setDrawer(false);
      return settings();
    }
    save();
    paint(); // the tap area ticks on the iPhone only while vibration is on
  };

  // Only the dhikr and its count are on the screen. The whole of it is a label of the hidden
  // switch that gives the iPhone its tick (ui.js), so every count is felt; the way out is at
  // the top, and the settings float on the left.
  const draw = () => {
    const bg = tsbBg(t);
    const style = [bg.css && `background:${bg.css}`, t.ink && `--tsb-ink:${t.ink}`, `--tsb-scale:${t.counterSize}`].filter(Boolean).join(';');
    // The whole screen is the tasbeeh: the phone's status bar takes the top of its colour, and
    // the page behind it (seen when iOS bounces) the bottom.
    const shades = (bg.css || '#2a5cc4 #070f2c').match(/#[0-9a-f]{3,6}/gi);
    if (beadsOn()) {
      const style2 = [`background:${bg.css || 'linear-gradient(170deg, #2a5cc4 0%, #12296a 50%, #070f2c 100%)'}`, `--tsb-scale:${t.counterSize}`, t.ink && `--tsb-ink:${t.ink}`].filter(Boolean).join(';');
      view.innerHTML = `
      <section class="tsb tsb-beads ${bg.light ? 'light' : 'dark'}" data-area data-top="${shades[0]}" style="${style2}">
        <label class="tsb-tap" ${state.settings.haptics ? `for="${hapticSwitch()}"` : ''}>
          <div class="tsb-phrase tb-phrase ${mine?.quran ? 'hafs' : ''}" data-phrase style="font-size:${Math.min(box.fontSize || 40, 34)}px"><span>${esc(src.phrase())}</span></div>
          <div class="tb-ring" data-ring>${ringHTML()}</div>
          <div class="tb-foot" data-foot>${footHTML()}</div>
        </label>
        <a class="tsb-x" data-ui href="${backTo}" aria-label="إغلاق">${icon('close', 20)}</a>
        ${drawerHTML()}
        <i class="tsb-dim" data-dim-layer style="opacity:${t.dim / 100}"></i>
      </section>`;
      return;
    }
    if (ringOn()) {
      view.innerHTML = `
      <section class="tsb tsb-ring ${bg.light ? 'light' : ''}" data-area data-top="${shades[0]}" style="${[`background:${bg.css || '#000'}`, t.ink && `--tsb-ink:${t.ink}`, `--tsb-scale:${t.counterSize}`].filter(Boolean).join(';')}">
        <label class="tsb-tap" ${state.settings.haptics ? `for="${hapticSwitch()}"` : ''}>
          <div class="tsb-phrase tr-phrase ${mine?.quran ? 'hafs' : ''}" data-phrase style="font-size:${box.fontSize || 40}px"><span>${esc(shown(src.phrase()))}</span></div>
          <div class="tr-ring" data-ring>${arcHTML()}</div>
          <div class="tr-foot" data-foot>${arcFoot()}</div>
        </label>
        <a class="tsb-x" data-ui href="${backTo}" aria-label="إغلاق">${icon('close', 20)}</a>

        ${drawerHTML()}
        <i class="tsb-dim" data-dim-layer style="opacity:${t.dim / 100}"></i>
      </section>`;
      return;
    }
    view.innerHTML = `
      <section class="tsb ${bg.light ? 'light' : ''}" data-area data-top="${shades[0]}" style="${style}">
        <label class="tsb-tap" ${state.settings.haptics ? `for="${hapticSwitch()}"` : ''}>
          <div class="tsb-phrase ${mine?.quran ? 'hafs' : ''}" data-phrase style="font-size:${box.fontSize || 40}px"><span>${esc(src.phrase())}</span></div>
          <div class="tsb-counter">
            <span class="tsb-num"><b data-count>${num(src.count())}</b><small data-round>${roundText()}</small></span>
          </div>
        </label>
        <a class="tsb-x" data-ui href="${backTo}" aria-label="إغلاق">${icon('close', 20)}</a>
        ${drawerHTML()}
        <i class="tsb-dim" data-dim-layer style="opacity:${t.dim / 100}"></i>
      </section>`;
  };
  // A dhikr of «أذكاري» starts at the largest size that shows it whole, until resized.
  const fit = (from = 40) => {
    const el = $('[data-phrase]', view);
    let size = from;
    el.style.fontSize = `${size}px`;
    while (size > FONT_MIN && el.scrollHeight > el.clientHeight + 2) el.style.fontSize = `${(size -= 2)}px`;
  };
  const paint = () => {
    draw();
    const shades = $('[data-area]', view).dataset.top;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', shades);
    document.documentElement.style.setProperty('--tsb-page', ((tsbBg(t).css || '#070f2c').match(/#[0-9a-f]{3,6}/gi) || ['#070f2c']).at(-1));
    if (ringOn()) {
      // A long dhikr shrinks to three lines where it can, and always until it is whole.
      const el = $('[data-phrase]', view);
      let size = box.fontSize || 40;
      const lines = () => el.firstElementChild.offsetHeight / parseFloat(getComputedStyle(el).lineHeight);
      while (size > 26 && lines() > 3.6) el.style.fontSize = `${(size -= 2)}px`;
      fit(size);
    }
    else if (!beadsOn() && mine && !mine.fontSize) fit();
    else if (!beadsOn()) fit(group ? t.fontSize || 40 : box.fontSize || 40); // the chosen size, smaller only when a long dhikr would not fit whole
    if (beadsOn()) fit(Math.min(box.fontSize || 40, 34));
  };
  paint();

  const tap = (x, y) => {
    if (wird && src.count() >= src.target()) return; // said its number: nothing more to count
    if (t.tapSound || (t.alertSound && (t.alerts.length || group))) unlockAudio(); // sound needs a touch to start
    if (t.tapSound) tick();
    if (ringOn() && group && src.target() && src.count() >= src.target()) src.reset(); // a new round of the same dhikr
    src.add();
    if (isIstighfar(src.phrase())) {
      const r = (state.worship[dayNow] ??= {});
      r.istighfar = (r.istighfar || 0) + 1;
    }
    save();
    const [c, n] = [src.count(), src.target()];
    const reached = n && (mine ? c === n : group ? c >= n : c % n === 0);
    // The numbers the user asked to be told about, by sound or vibration or both.
    const alert = t.alerts.includes(c) && (t.alertSound || t.alertVibrate);
    if (alert) {
      if (t.alertSound) chime([0, 0.25], false);
      if (t.alertVibrate) haptic(200, true, true);
      if (!reached) toast(`${icon('bell', 18)} بلغت ${num(c)}`);
    } else if (navigator.vibrate) haptic(reached ? 40 : 10); // on the iPhone the tap on the label has already ticked
    if (reached && group && ringOn()) {
      // The ring stays full and offers the next dhikr; a tap on the screen repeats this one.
      if (t.alertSound) chime([0, 0.25], false);
      haptic(200, true, t.alertVibrate);
    } else if (reached && group) {
      // This dhikr is done: on to the next one, or the group is complete and starts over.
      const last = group.i + 1 >= group.items.length;
      if (t.alertSound) chime(last ? [0, 0.25, 0.5] : [0, 0.25], false);
      haptic(200, true, t.alertVibrate);
      toast(`${icon('check', 18)} ${last ? `أتممت «${esc(group.name)}»، تقبّل الله منك` : `أتممت ${num(n)} — إلى الذكر التالي`}`);
      Object.assign(group, { i: last ? 0 : group.i + 1, count: 0 });
      save();
      return paint();
    }
    if (reached && wird) {
      // Done: back to the wird, at this dhikr's card.
      toast(`${icon('check', 18)} أتممت ${num(n)}، تقبّل الله منك`);
      setTimeout(() => location.hash === `#/tasbeeh/${mineId}` && location.replace(backTo), 900);
    } else if (reached && (mine || !ringOn())) toast(`${icon('check', 18)} ${mine ? 'أتممت وردك اليومي من هذا الذكر' : `أتممت ${num(n)} — ${esc(src.phrase())}`}`);
    if (ringOn()) {
      const arc = $('.tr-arc', view);
      const { n, inRound } = roundOf();
      // The arc moves on (and empties at once for a new round) without being redrawn.
      arc.style.transition = inRound === 1 ? 'none' : '';
      arc.setAttribute('stroke-dashoffset', (ARC * (1 - (n ? inRound / n : 0))).toFixed(1));
      const fresh = document.createElement('div');
      fresh.innerHTML = arcHTML();
      $('.tr-mid', view).replaceWith(fresh.querySelector('.tr-mid'));
      $('[data-foot]', view).innerHTML = arcFoot();
    } else if (beadsOn()) {
      turnBeads();
      $('[data-foot]', view).innerHTML = footHTML();
    } else {
      $('[data-count]', view).textContent = num(c);
      $('[data-round]', view).textContent = roundText();
    }
    const counter = $(ringOn() ? '.tr-mid' : beadsOn() ? '.tb-mid' : '.tsb-num', view);
    counter.classList.remove('pop');
    void counter.offsetWidth;
    counter.classList.add('pop');
  };

  const shownSize = () => parseFloat($('[data-phrase]', view).style.fontSize) || 40;
  const setFont = (size) => {
    box.fontSize = Math.round(Math.max(FONT_MIN, Math.min(FONT_MAX, size)));
    $('[data-phrase]', view).style.fontSize = `${box.fontSize}px`;
  };

  const reset = async (now = false) => {
    if (group) group.i = 0;
    src.reset();
    save();
    paint();
    haptic(30);
  };
  // Share the dhikr and its count, as text or as a picture.
  const shareSheet = () => {
    setDrawer(false);
    openSheet(
      `<div class="menu"><button data-s="text">${icon('share', 20)} مشاركة كنص</button><button data-s="image">${icon('download', 20)} مشاركة كصورة</button></div>`,
      (el, close) => {
        el.addEventListener('click', (e) => {
          const k = e.target.closest('[data-s]')?.dataset.s;
          if (!k) return;
          close();
          const text = shown(src.phrase()); // as the screen shows it
          if (k === 'text') shareText(src.phrase());
          else shareImage(NO_MARKS.includes(state.settings.fontTsb) ? text.replace(/[\u064B-\u0652\u0670]/g, '') : text).catch(() => toast('تعذر إنشاء الصورة'));
        });
      },
      { title: 'مشاركة' }
    );
  };

  // Everything that is not counting: the dhikr, its target, groups, alerts, the look.
  const settings = () => {
    openSheet(
      `<div data-body></div>`,
      (el, close) => {
        const body = el.querySelector('[data-body]');
        const drawSheet = () => {
          body.innerHTML = `
            <div class="tsb-stats"><span>اليوم <b>${num(src.today())}</b></span><span>المجموع <b>${num(src.total())}</b></span></div>
            ${
              group
                ? `<p class="sheet-sub">${esc(group.name)} • الذكر ${num(group.i + 1)} من ${num(group.items.length)}</p>
                   <div class="seg-mini wide">
                     <button data-step="-1" ${group.i ? '' : 'disabled'}>السابق</button>
                     <button data-step="1" ${group.i + 1 < group.items.length ? '' : 'disabled'}>التالي</button>
                   </div>`
                : mine
                  ? ''
                  : `<p class="sheet-sub">الهدف</p>
                     <div class="chips">${T_TARGETS.map((n) => `<button class="chip-opt ${t.target === n ? 'on' : ''}" data-t="${n}">${n ? num(n) : 'مفتوح'}</button>`).join('')}</div>`
            }
            <div class="menu">
              ${mine || group ? '' : `<button data-a="phrases">${icon('beads', 20)} اختيار الذكر</button>`}
              <button data-a="groups">${icon('layers', 20)} المجموعات</button>
              <button data-a="alerts">${icon('bell', 20)} تنبيه الأعداد</button>
              <button data-a="look">${icon('palette', 20)} الألوان وحجم الخط</button>
              <button data-a="dim">${icon('moon', 20)} تعتيم الصفحة${t.dim ? ` (${num(t.dim)}٪)` : ''}</button>
              <button data-a="vibrate">${icon('vibrate', 20)} الاهتزاز: ${state.settings.haptics ? 'مفعّل' : 'متوقف'}</button>
              <button data-a="reset">${icon('reset', 20)} ${group ? 'البدء من أول المجموعة' : 'تصفير العدّاد'}</button>
            </div>`;
        };
        drawSheet();
        body.addEventListener('click', (e) => {
          const n = e.target.closest('[data-t]');
          if (n) {
            t.target = Number(n.dataset.t);
            save();
            paint();
            return drawSheet();
          }
          const st = e.target.closest('[data-step]');
          if (st) {
            Object.assign(group, { i: Math.max(0, Math.min(group.items.length - 1, group.i + Number(st.dataset.step))), count: 0 });
            save();
            paint();
            return drawSheet();
          }
          const a = e.target.closest('[data-a]')?.dataset.a;
          if (!a) return;
          if (a === 'vibrate') {
            state.settings.haptics = !state.settings.haptics;
            save();
            if (state.settings.haptics) haptic(30, true);
            paint(); // the tap area ticks on the iPhone only while vibration is on
            return drawSheet();
          }
          if (a === 'dim') {
            // Steps through the dimming levels; from a level set on the slider, to the next one up.
            t.dim = DIM_STEPS.find((d) => d > t.dim) ?? 0;
            save();
            paint();
            return drawSheet();
          }
          close();
          if (a === 'phrases') choosePhrase(paint);
          if (a === 'groups') tasbeehGroups();
          if (a === 'alerts') tasbeehAlerts(paint);
          if (a === 'look') tasbeehLook(paint, box);
          if (a === 'reset') reset();
        });
      },
      { title: 'إعدادات السبحة' }
    );
  };

  // «التالي» of the ring: on to the next dhikr of the group, or back to its first.
  const next = () => {
    const last = group.i + 1 >= group.items.length;
    if (last) toast(`${icon('check', 18)} أتممت «${esc(group.name)}»، تقبّل الله منك`);
    Object.assign(group, { i: last ? 0 : group.i + 1, count: 0 });
    haptic();
    save();
    paint();
  };
  // A sideways swipe moves the drawer and is not a count.
  let from = null;
  let swiped = 0;
  const onTouchStart = (e) => (from = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null);
  // The screen holds still under the finger: no dragging or bouncing of the page while counting.
  const onTouchMove = (e) => {
    if (!e.target.closest('.sheet-wrap')) e.preventDefault();
  };
  const onTouchEnd = (e) => {
    if (!from) return;
    const [dx, dy] = [e.changedTouches[0].clientX - from[0], e.changedTouches[0].clientY - from[1]];
    from = null;
    if (Math.abs(dx) < 45 || Math.abs(dx) < 1.5 * Math.abs(dy)) return;
    swiped = Date.now();
    setDrawer(!drawer); // either way: it comes when away and goes when shown
  };
  const onClick = (e) => {
    if (Date.now() - swiped < 400) return e.preventDefault();
    if (e.target.closest('[data-drawer]')) return setDrawer(!drawer);
    const go = e.target.closest('[data-go]');
    if (go) {
      Object.assign(group, { i: Math.max(0, Math.min(group.items.length - 1, group.i + Number(go.dataset.go))), count: 0 });
      haptic();
      save();
      return paint();
    }
    const d = e.target.closest('[data-d]');
    if (d) return drawerAct(d.dataset.d);
    if (drawer) {
      e.preventDefault(); // a tap outside closes it, without counting
      return setDrawer(false);
    }
    if (e.target.closest('[data-next]')) return next();
    if (e.target.closest('[data-reset]')) return reset();
    if (e.target.closest('[data-settings]')) return settings();
    if (e.target.closest('[data-ui], a, button')) return;
    tap(e.clientX, e.clientY);
  };

  // Pinch on iPhone (Safari's gesture events) resizes the dhikr text.
  let base = 40;
  let pinching = false;
  const onGestureStart = (e) => {
    e.preventDefault();
    pinching = true;
    base = shownSize();
  };
  const onGestureChange = (e) => {
    e.preventDefault();
    setFont(base * e.scale);
  };
  const onGestureEnd = (e) => {
    e.preventDefault();
    save();
    setTimeout(() => (pinching = false), 300);
  };
  const guardClick = (e) => {
    if (pinching) e.stopPropagation();
  };
  const onKey = (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest('input, textarea, button')) {
      e.preventDefault();
      tap();
    }
  };
  view.addEventListener('click', guardClick, true);
  view.addEventListener('click', onClick);
  view.addEventListener('touchstart', onTouchStart, { passive: true });
  view.addEventListener('touchmove', onTouchMove, { passive: false });
  view.addEventListener('touchend', onTouchEnd);
  view.addEventListener('gesturestart', onGestureStart);
  view.addEventListener('gesturechange', onGestureChange);
  view.addEventListener('gestureend', onGestureEnd);
  document.addEventListener('keydown', onKey);
  return {
    // After midnight the counts belong to a new day: draw the screen again for it.
    tick: () => (today().key !== dayNow ? 'rerender' : undefined),
    destroy() {
      view.removeEventListener('click', guardClick, true);
      view.removeEventListener('click', onClick);
      view.removeEventListener('touchstart', onTouchStart);
      view.removeEventListener('touchmove', onTouchMove);
      view.removeEventListener('touchend', onTouchEnd);
      view.removeEventListener('gesturestart', onGestureStart);
      view.removeEventListener('gesturechange', onGestureChange);
      view.removeEventListener('gestureend', onGestureEnd);
      document.removeEventListener('keydown', onKey);
    },
  };
}

// The tasbeeh's own list of adhkar: tap one to count it, or edit, delete and add.
// It starts from the usual phrases and is the user's to change.
export function tasbeehList() {
  const t = state.tasbeeh;
  if (!Array.isArray(t.list)) {
    t.list = [...new Set([...PHRASES, ...(t.phrases || [])])];
    delete t.phrases;
    save();
  }
  return t.list;
}

function choosePhrase(redraw) {
  const t = state.tasbeeh;
  const list = tasbeehList();
  const short = (s) => (s.length > 90 ? s.slice(0, 87) + '…' : s);
  openSheet(
    `<div data-body></div>`,
    (el, close) => {
      const body = el.querySelector('[data-body]');
      let editing = -1; // index being edited, or list.length for a new one
      const draw = () => {
        body.innerHTML = `
          <div class="menu phrases">${list
            .map((p, i) =>
              i === editing
                ? `<form class="phrase-edit" data-save="${i}"><textarea name="text" rows="2" maxlength="160">${esc(p)}</textarea>
                    <div><button class="btn primary" type="submit">حفظ</button><button class="btn ghost" type="button" data-cancel>إلغاء</button></div></form>`
                : `<div class="phrase-row ${p === t.phrase ? 'on' : ''}">
                    <button class="phrase-pick" data-i="${i}">${p === t.phrase ? icon('check', 18) : icon('beads', 18)} <span>${esc(short(p))}</span></button>
                    <button class="icon-btn ghost sm" data-edit="${i}" aria-label="تعديل">${icon('edit', 18)}</button>
                    <button class="icon-btn ghost sm danger-ic" data-del="${i}" aria-label="حذف">${icon('trash', 18)}</button>
                  </div>`
            )
            .join('')}</div>
          ${list.length ? '' : '<p class="hint center">القائمة فارغة، أضف ذكراً بالأسفل.</p>'}
          <form class="form new-phrase" data-save="${list.length}">
            <label class="field"><span>ذكر جديد للسبحة</span><textarea name="text" rows="2" maxlength="160" placeholder="اكتب الذكر هنا"></textarea></label>
            <button class="btn primary" type="submit">${icon('plus', 18)} إضافة</button>
          </form>`;
        if (editing >= 0 && editing < list.length) body.querySelector('.phrase-edit textarea')?.focus();
      };
      draw();

      body.addEventListener('click', async (e) => {
        const pick = e.target.closest('[data-i]');
        if (pick) {
          t.phrase = list[Number(pick.dataset.i)];
          t.count = 0;
          if (isIstighfar(t.phrase)) t.target = 0;
          save();
          close();
          return redraw();
        }
        const ed = e.target.closest('[data-edit]');
        if (ed) {
          editing = Number(ed.dataset.edit);
          return draw();
        }
        if (e.target.closest('[data-cancel]')) {
          editing = -1;
          return draw();
        }
        const del = e.target.closest('[data-del]');
        if (del) {
          const i = Number(del.dataset.del);
          if (!(await confirmSheet(`حذف «${short(list[i])}» من السبحة نهائياً؟`, { ok: 'حذف نهائي' }))) return;
          const [gone] = list.splice(i, 1);
          editing = -1;
          if (gone === t.phrase) {
            t.phrase = list[0] || 'سبحان الله';
            t.count = 0;
          }
          save();
          redraw();
          return draw();
        }
      });
      body.addEventListener('submit', (e) => {
        e.preventDefault();
        const form = e.target.closest('[data-save]');
        const text = form.text.value.trim();
        if (!text) return;
        const i = Number(form.dataset.save);
        const isEdit = i < list.length;
        if (!isEdit && list.includes(text)) return toast('هذا الذكر في السبحة من قبل');
        if (isEdit) {
          if (list[i] === t.phrase) t.phrase = text;
          list[i] = text;
        } else list.push(text);
        editing = -1;
        save();
        redraw();
        draw();
        toast(`${icon('check', 18)} ${isEdit ? 'حُفظ التعديل' : 'أُضيف إلى السبحة'}`);
      });
    },
    { title: 'أذكار السبحة' }
  );
}

// Background, dhikr colour, sizes and dimming of the tasbeeh screen; changes show at once behind the sheet.
function tasbeehLook(redraw, box = state.tasbeeh) {
  const t = state.tasbeeh;
  const val = (key) => (key === 'fontSize' ? box.fontSize || 40 : t[key]);
  const shown = (key) => (key === 'counterSize' ? `${num(Math.round(t[key] * 100))}٪` : key === 'dim' ? `${num(t[key])}٪` : num(val(key)));
  const slider = (key, label, min, max, step) => `
    <label class="field range-field"><span>${label} <b data-out="${key}">${shown(key)}</b></span>
      <input type="range" data-range="${key}" min="${min}" max="${max}" step="${step}" value="${val(key)}"></label>`;
  openSheet(
    `<div data-body></div>`,
    (el) => {
      const body = el.querySelector('[data-body]');
      const draw = () => {
        const bg = tsbBg(t);
        body.innerHTML = `
          <h4 class="sheet-sub">شكل السبحة</h4>
          <div class="seg-mini wide" data-style>
            ${[['classic', 'كلاسيكي'], ['beads', 'حبّات المسبحة'], ['ring', 'الحلقة']].map(([v, l]) => `<button class="${(t.style || 'classic') === v ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}
          </div>
          <h4 class="sheet-sub">خط الذكر</h4>
          <div class="chips tsb-fonts" data-font>${Object.keys(FONTS).map((v) => `<button class="chip-opt ${(state.settings.fontTsb || 'tajawal') === v ? 'on' : ''}" data-v="${v}" style="font-family:${FONTS[v]}">${FONT_NAMES[v]}</button>`).join('')}</div>
          <div class="chips tsb-fonts" data-weight>${WEIGHTS.filter(([w]) => [400, 700, 800].includes(w)).map(([w, l]) => `<button class="chip-opt ${Number(state.settings.tsbWeight || 700) === w ? 'on' : ''}" data-v="${w}" style="font-family:${FONTS[state.settings.fontTsb] || FONTS.tajawal};font-weight:${w}">${l}</button>`).join('')}</div>
          <h4 class="sheet-sub">لون الخلفية</h4>
          <div class="swatches">${T_BGS.map((b) => `<button class="swatch ${b.id === bg.id ? 'on' : ''}" data-bg="${b.id}" style="background:${b.css || 'linear-gradient(170deg, #2a5cc4, #070f2c)'}" aria-label="${b.name}" title="${b.name}"></button>`).join('')}</div>
          <h4 class="sheet-sub">لون الذكر</h4>
          <div class="swatches">
            <button class="swatch auto ${!t.ink ? 'on' : ''}" data-ink="" aria-label="تلقائي" title="تلقائي">${icon('reset', 16)}</button>
            ${T_INKS.map((c) => `<button class="swatch ${t.ink === c ? 'on' : ''}" data-ink="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}
          </div>
          ${slider('fontSize', 'حجم الذكر', FONT_MIN, FONT_MAX, 1)}
          ${slider('counterSize', 'حجم العدّاد', 0.6, 1.4, 0.05)}
          ${slider('dim', 'تعتيم الصفحة', 0, DIM_MAX, 5)}
          <button class="btn ghost wide" data-look-reset>${icon('reset', 18)} الألوان والأحجام الأصلية</button>`;
      };
      draw();
      body.addEventListener('click', (e) => {
        const b = e.target.closest('[data-bg]');
        const k = e.target.closest('[data-ink]');
        const st = e.target.closest('[data-style] [data-v]');
        const fo = e.target.closest('[data-font] [data-v]');
        if (st) {
          t.style = st.dataset.v;
          if (t.style === 'ring') Object.assign(state.settings, { fontTsb: 'amiri', tsbWeight: 400 }); // its own hand, to start with
        }
        else if (fo) state.settings.fontTsb = fo.dataset.v;
        else if (e.target.closest('[data-weight] [data-v]')) state.settings.tsbWeight = Number(e.target.closest('[data-weight] [data-v]').dataset.v);
        else if (b) (t.bgs ??= {})[tsbLook(t)] = b.dataset.bg;
        else if (k) t.ink = k.dataset.ink;
        else if (e.target.closest('[data-look-reset]')) {
          Object.assign(t, { bgs: {}, ink: '', counterSize: 1, dim: 0 });
          if (box === t) t.fontSize = 40;
          else delete box.fontSize;
        }
        else return;
        haptic();
        save();
        redraw();
        draw();
      });
      body.addEventListener('input', (e) => {
        const r = e.target.closest('[data-range]');
        if (!r) return;
        const key = r.dataset.range;
        (key === 'fontSize' ? box : t)[key] = Number(r.value);
        body.querySelector(`[data-out="${key}"]`).textContent = shown(key);
        save();
        redraw();
      });
    },
    { title: 'ألوان السبحة وحجمها' }
  );
}

// The dhikr and its count drawn as a picture, then handed to the phone's share sheet (or saved).
async function shareImage(text) {
  const [W, H] = [1080, 1350];
  const c = document.createElement('canvas');
  [c.width, c.height] = [W, H];
  const x = c.getContext('2d');
  const css = getComputedStyle(document.documentElement);
  const font = css.getPropertyValue('--font-tsb').trim() || 'sans-serif';
  const weight = css.getPropertyValue('--tsb-weight').trim() || 700;
  x.fillStyle = '#000';
  x.fillRect(0, 0, W, H);
  x.direction = 'rtl';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  // The largest size that keeps the dhikr within seven lines.
  let size = 96;
  let lines = [];
  for (; size >= 36; size -= 6) {
    x.font = `${weight} ${size}px ${font}`;
    await document.fonts.load(x.font, text).catch(() => {});
    lines = [];
    let line = '';
    for (const w of text.split(/\s+/)) {
      const next = line ? `${line} ${w}` : w;
      if (line && x.measureText(next).width > W - 160) {
        lines.push(line);
        line = w;
      } else line = next;
    }
    lines.push(line);
    if (lines.length <= 7) break;
  }
  const lh = size * 1.75;
  const top = H / 2 - ((lines.length - 1) * lh) / 2 + size * 0.3;
  x.textBaseline = 'alphabetic'; // one line for every word, whichever font draws it
  x.fillStyle = '#fff';
  // Word by word from the right: some fonts lose their line when Safari draws a whole line at once.
  x.textAlign = 'right';
  const gap = x.measureText(' ').width;
  lines.forEach((l, i) => {
    const words = l.split(' ');
    const widths = words.map((w) => x.measureText(w).width);
    let right = W / 2 + (widths.reduce((a, b) => a + b, 0) + gap * (words.length - 1)) / 2;
    words.forEach((w, k) => {
      x.fillText(w, right, top + i * lh);
      right -= widths[k] + gap;
    });
  });
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
  const file = new File([blob], 'dhikr.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] });
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'dhikr.png';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// The tasbeeh's settings, opened from the app's settings: the same sheets the tasbeeh opens.
export function tasbeehSettings() {
  const t = state.tasbeeh;
  tasbeehList();
  const STYLES = { classic: 'كلاسيكي', beads: 'حبّات المسبحة', ring: 'الحلقة' };
  openSheet(
    `<div data-body></div>`,
    (el, close) => {
      const body = el.querySelector('[data-body]');
      const draw = () => {
        body.innerHTML = `
          <p class="sheet-sub">الهدف</p>
          <div class="chips">${T_TARGETS.map((n) => `<button class="chip-opt ${t.target === n ? 'on' : ''}" data-t="${n}">${n ? num(n) : 'مفتوح'}</button>`).join('')}</div>
          <div class="menu">
            <button data-a="phrases">${icon('beads', 20)} اختيار الذكر</button>
            <button data-a="groups">${icon('layers', 20)} المجموعات</button>
            <button data-a="alerts">${icon('bell', 20)} تنبيه الأعداد</button>
            <button data-a="look">${icon('palette', 20)} الشكل والألوان والخط (${STYLES[t.style] || STYLES.classic})</button>
            <button data-a="open">${icon('chevron', 20)} فتح السبحة</button>
          </div>`;
      };
      draw();
      body.addEventListener('click', (e) => {
        const n = e.target.closest('[data-t]');
        if (n) {
          t.target = Number(n.dataset.t);
          haptic();
          save();
          return draw();
        }
        const a = e.target.closest('[data-a]')?.dataset.a;
        if (a === 'phrases') choosePhrase(draw);
        if (a === 'groups') tasbeehGroups();
        if (a === 'alerts') tasbeehAlerts(draw);
        if (a === 'look') tasbeehLook(draw);
        if (a === 'open') {
          close();
          location.replace('#/tasbeeh');
        }
      });
    },
    { title: 'إعدادات السبحة' }
  );
}

// The counts at which the tasbeeh tells the user, by sound or vibration: add to them or remove.
function tasbeehAlerts(redraw) {
  const t = state.tasbeeh;
  openSheet(
    `<div data-body></div>`,
    (el) => {
      const body = el.querySelector('[data-body]');
      const draw = () => {
        body.innerHTML = `
          <p class="hint">ينبّهك التطبيق بالصوت أو بالاهتزاز أثناء التسبيح عند الوصول لأحد الأعداد التالية، ويمكنك الإضافة إليها أو إلغاء بعضها.</p>
          <div class="menu alerts">
            ${t.alerts.map((n) => `<div><b>${num(n)}</b><button class="icon-btn ghost sm danger-ic" data-del="${n}" aria-label="حذف">${icon('close', 18)}</button></div>`).join('') || '<p class="hint center">لا أعداد. أضف عدداً بالأسفل.</p>'}
          </div>
          <form class="alert-add" data-add>
            <input name="n" type="number" inputmode="numeric" min="1" max="100000" placeholder="عدد جديد، مثل ${num(99)}" required>
            <button class="btn primary" type="submit">${icon('plus', 18)} إضافة</button>
          </form>
          <div class="row"><span class="row-label">الصوت</span>${toggle('alertSound', t.alertSound)}</div>
          <div class="row"><span class="row-label">الاهتزاز<small>يعمل عند هذه الأعداد ولو كان الاهتزاز متوقفاً في الإعدادات</small></span>${toggle('alertVibrate', t.alertVibrate)}</div>
          <p class="hint">الصوت لا يُسمع والجوال على الصامت. والاهتزاز على الآيفون نقرة خفيفة، ويحتاج iOS 17.4 أو أحدث.</p>`;
      };
      draw();
      body.addEventListener('click', (e) => {
        const d = e.target.closest('[data-del]');
        if (!d) return;
        t.alerts = t.alerts.filter((n) => n !== Number(d.dataset.del));
        save();
        draw();
        redraw();
      });
      body.addEventListener('submit', (e) => {
        e.preventDefault();
        const n = Math.round(Number(e.target.n.value));
        if (!(n > 0) || n > 100000) return;
        if (!t.alerts.includes(n)) t.alerts = [...t.alerts, n].sort((a, b) => a - b);
        save();
        draw();
        redraw();
      });
      body.addEventListener('change', (e) => {
        const name = e.target.name;
        if (name !== 'alertSound' && name !== 'alertVibrate') return;
        t[name] = e.target.checked;
        save();
        // Let the choice be heard or felt at once.
        if (t[name]) name === 'alertSound' ? (unlockAudio(), chime([0, 0.25], false)) : haptic(200, true, true);
        redraw();
      });
    },
    { title: 'تنبيه الأعداد' }
  );
}

// Groups: adhkar counted in order, each to its own number; when one is done the next comes.
function tasbeehGroups() {
  const short = (x) => (x.length > 60 ? x.slice(0, 57) + '…' : x);
  openSheet(
    `<div data-body></div>`,
    (el, close) => {
      const body = el.querySelector('[data-body]');
      let edit = null; // a copy of the group being edited, or a new one
      const draw = () => {
        if (!edit) {
          body.innerHTML = `
            <p class="hint">المجموعة أذكار متتابعة، لكل ذكر عدده؛ إذا أتممته جاء الذي بعده، ثم الذي بعده.</p>
            ${state.groups
              .map(
                (g) => `<div class="grp">
                  <button class="grp-go" data-run="${g.id}"><b>${esc(g.name)}</b><small>${num(g.items.length)} أذكار${g.i || g.count ? ` • وصلت إلى الذكر ${num(g.i + 1)} (${num(g.count)})` : ''}</small></button>
                  <button class="icon-btn ghost sm" data-edit="${g.id}" aria-label="تعديل">${icon('edit', 18)}</button>
                  <button class="icon-btn ghost sm danger-ic" data-del="${g.id}" aria-label="حذف">${icon('trash', 18)}</button>
                </div>`
              )
              .join('')}
            <button class="btn ghost wide" data-new>${icon('plus', 18)} مجموعة جديدة</button>`;
          return;
        }
        body.innerHTML = `
          <form class="form" data-save>
            <label class="field"><span>اسم المجموعة</span><input name="name" maxlength="40" required value="${esc(edit.name)}" placeholder="مثل: برنامج يومي"></label>
            <div class="grp-items">
              ${edit.items
                .map(
                  (x, i) => `<div class="grp-item"><span>${esc(short(x.text))}</span>
                    <input type="number" inputmode="numeric" min="1" max="100000" value="${x.target}" data-target="${i}" aria-label="العدد">
                    <button type="button" class="icon-btn ghost sm" data-up="${i}" aria-label="تقديم" ${i ? '' : 'disabled'}>${icon('arrowUp', 16)}</button>
                    <button type="button" class="icon-btn ghost sm danger-ic" data-rm="${i}" aria-label="حذف">${icon('close', 16)}</button></div>`
                )
                .join('') || '<p class="hint center">أضف الأذكار بالترتيب الذي تريده.</p>'}
            </div>
            <div class="alert-add">
              <select name="pick" aria-label="ذكر من السبحة">${tasbeehList().map((p, i) => `<option value="${i}">${esc(short(p))}</option>`).join('')}</select>
              <button class="btn ghost" type="button" data-add>${icon('plus', 18)} أضف</button>
            </div>
            <div class="sheet-actions"><button class="btn primary" type="submit">حفظ المجموعة</button><button class="btn ghost" type="button" data-back>رجوع</button></div>
          </form>`;
      };
      draw();
      body.addEventListener('click', async (e) => {
        const run = e.target.closest('[data-run]');
        if (run) {
          close();
          location.replace(`#/tasbeeh/g-${run.dataset.run}`);
          return;
        }
        const ed = e.target.closest('[data-edit]');
        if (ed) edit = JSON.parse(JSON.stringify(state.groups.find((g) => g.id === ed.dataset.edit)));
        else if (e.target.closest('[data-new]')) edit = { id: '', name: '', i: 0, count: 0, items: [] };
        else if (e.target.closest('[data-back]')) edit = null;
        else if (e.target.closest('[data-add]')) {
          edit.name = body.querySelector('[name=name]').value;
          edit.items.push({ text: tasbeehList()[Number(body.querySelector('[name=pick]').value)], target: 100 });
        } else if (e.target.closest('[data-rm]')) edit.items.splice(Number(e.target.closest('[data-rm]').dataset.rm), 1);
        else if (e.target.closest('[data-up]')) {
          const i = Number(e.target.closest('[data-up]').dataset.up);
          [edit.items[i - 1], edit.items[i]] = [edit.items[i], edit.items[i - 1]];
        } else {
          const del = e.target.closest('[data-del]');
          if (!del || !(await confirmSheet('حذف هذه المجموعة؟'))) return;
          state.groups = state.groups.filter((g) => g.id !== del.dataset.del);
          save();
          if (location.hash === `#/tasbeeh/g-${del.dataset.del}`) location.replace('#/tasbeeh');
        }
        draw();
      });
      body.addEventListener('input', (e) => {
        if (e.target.name === 'name') edit.name = e.target.value;
        const i = e.target.dataset.target;
        if (i !== undefined) edit.items[Number(i)].target = Math.max(1, Math.min(100000, Math.round(Number(e.target.value) || 1)));
      });
      body.addEventListener('submit', (e) => {
        e.preventDefault();
        edit.name = edit.name.trim();
        if (!edit.name) return;
        if (!edit.items.length) return toast('أضف ذكراً واحداً على الأقل');
        const old = state.groups.find((g) => g.id === edit.id);
        // A changed list starts again from its first dhikr.
        if (old) Object.assign(old, edit, { i: 0, count: 0 });
        else state.groups.push({ ...edit, id: uid() });
        save();
        edit = null;
        draw();
        toast(`${icon('check', 18)} حُفظت المجموعة`);
      });
    },
    { title: 'المجموعات' }
  );
}
