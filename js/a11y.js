// What the look of a page tells the eye, told to a screen reader and to the keyboard as well: the page's name, what is
// chosen in it, and the place one was at. Here once for every page, for all of them are drawn, and drawn again after a
// tap, by putting new HTML in the old one's place.

import { APP_NAME } from './config.js';
import { MENU } from './menu.js';
import { $, $$ } from './ui.js';

const view = $('#view');

// ---- A page that opens ----

// Its name goes to the window's title, and the focus to its heading: a screen reader begins there. `opening`: the app has
// just started, and the focus is left where the browser puts it.
let late = null; // a page without a heading yet (one that is loaded in parts): done again when it has one
export function arrived(tab, opening) {
  const h1 = view.querySelector('h1');
  late = h1 ? null : [tab, opening];
  const name = h1?.textContent.trim() || MENU.find((m) => m[3] === tab)?.[1] || '';
  document.title = name && tab !== 'home' ? `${name} · ${APP_NAME}` : APP_NAME;
  if (h1) for (const a of ['aria-label', 'tabindex']) view.removeAttribute(a);
  else view.setAttribute('aria-label', name); // the pages that fill the screen have no heading
  held.clear();
  if (opening || document.activeElement?.matches('input, textarea, select')) return; // the search's field has the keyboard open
  const to = h1 || view;
  to.tabIndex = -1;
  to.focus({ preventScroll: true });
}

// ---- A page drawn again: the focus stays on the button that was pressed ----

const held = new Map(); // in the page, and in each sheet over it, the button that has the focus or had it last
document.addEventListener('focusin', (e) => {
  const box = e.target.closest('#view, .sheet');
  if (!box) return;
  held.delete(box); // so that the last one set is the last in the map
  if (e.target.matches('a, button, summary, [role=button], [type=checkbox]')) held.set(box, { el: e.target, ...place(e.target, box) });
});
// Left by the user (a click beside it), and not because it was taken off the page: it is not gone back to.
document.addEventListener('focusout', () =>
  setTimeout(() => {
    if (document.activeElement !== document.body) return;
    for (const [box, { el }] of held) if (el.isConnected) held.delete(box);
  })
);

// A button by its own marks, or by those of what holds it, and which one of them it is.
function place(el, box) {
  const marks = (e) => [...e.attributes].filter((a) => /^(id|name|href|data-)/.test(a.name)).map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join('');
  let [e, find] = [el, el.localName + marks(el)];
  while (find === el.localName && (e = e.parentElement) && e !== box) if (marks(e)) find = `${marks(e)} ${el.localName}`;
  return { find, at: $$(find, box).indexOf(el) };
}
function hold() {
  if (document.activeElement !== document.body) return;
  for (const [box, { el, find, at }] of [...held].reverse()) {
    if (!box.isConnected) held.delete(box); // the sheet has closed: on to the one below it, or to the page
    else return el.isConnected || $$(find, box)[at]?.focus({ preventScroll: true });
  }
}

// The ring round what has the focus is for the keyboard. Where the app itself moves the focus (into the menu, back to a
// button), the browsers do not agree on whether to show it: css/app.css goes by this class. Writing in a field is not
// moving about with the keys, and is done on a phone too.
document.addEventListener('keydown', (e) => (e.key === 'Tab' || !e.target.matches?.('input, textarea')) && document.documentElement.classList.add('keys'), true);
document.addEventListener('pointerdown', () => document.documentElement.classList.remove('keys'), true);

// A card that opens with a tap opens with Enter and the space bar too.
document.addEventListener('keydown', (e) => {
  if ((e.key !== 'Enter' && e.key !== ' ') || !e.target.matches?.('[role=button]:not(button, a)')) return;
  e.preventDefault();
  e.target.click();
});

// ---- What is chosen (to the eye, the class `on`), and how the headings stand under one another ----

const CHOSEN = 'button.on, button.sel, #tabs a.on';
const HEADS = 'h1, h2, h3, h4, h5';

function chosen(el) {
  if (el.matches('#tabs a')) {
    for (const a of $$('#tabs a')) a.classList.contains('on') ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    return;
  }
  // The others to choose from: beside it, and of its kind.
  const kind = (b) => b.matches('button:not([role])') && (b.closest('.seg-mini') ? 'one of them' : Object.keys(b.dataset).join());
  const row = kind(el) === false ? [] : [...(el.parentElement?.children || [])].filter((b) => kind(b) === kind(el));
  for (const b of row) {
    const on = b.matches('.on, .sel');
    // In a long row (the days of the month) only the chosen one says so.
    if (on || row.length <= 12) b.setAttribute('aria-pressed', on);
    else b.removeAttribute('aria-pressed');
  }
}

// The sizes of the headings are for the eye and skip a step here and there: their levels are told without a gap.
function levels() {
  const above = [];
  for (const h of view.querySelectorAll(HEADS)) {
    const size = Number(h.localName[1]);
    while (above.length && above.at(-1) >= size) above.pop();
    above.push(size);
    if (above.length !== size) h.setAttribute('aria-level', above.length);
    else h.removeAttribute('aria-level');
  }
}

const has = (n, what) => n.nodeType === 1 && (n.matches(what) || n.querySelector(what));
new MutationObserver((list) => {
  let heads = false;
  for (const m of list) {
    if (m.type === 'attributes') {
      if (m.target.matches('button, #tabs a') && (m.target.matches(CHOSEN) || m.target.hasAttribute('aria-pressed'))) chosen(m.target);
      continue;
    }
    for (const n of m.addedNodes) {
      if (n.nodeType !== 1) continue;
      for (const el of [...(n.matches(CHOSEN) ? [n] : []), ...n.querySelectorAll(CHOSEN)]) chosen(el);
      heads ||= !!has(n, HEADS);
    }
  }
  if (heads) levels();
  if (heads && late) arrived(...late);
  hold();
}).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
