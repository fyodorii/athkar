// App shell: hash routes, the side menu, theme and the one-second tick (countdowns, timers).

import { latinDigits, setDigits, toLatin } from './dates.js';
import { FONTS, QURAN_COLORS, QURAN_FONTS, TEXT_COLORS } from './ui.js';
import { icon } from './icons.js';
import { checkForUpdate, isIOS, isStandalone, registerServiceWorker, renewed, offlineFiles } from './push.js';
import { keepTajweed, qcfOn, tajweedOn } from './qcf.js';
import { onChange, persistStorage, settlePictures, state, taken, takeIn } from './store.js';
import { MENU, MENU_SETTINGS } from './menu.js';
import { ordered } from './order.js';
import { $, $$, busy, closeSheets, cover, esc, heights, isUthmani, onBack, setHeights, toast, whole } from './ui.js';
import { arrived } from './a11y.js';
import * as home from './views/home.js';
import * as adhkar from './views/adhkar.js';
import * as calendar from './views/calendar.js';
import * as worship from './views/worship.js';
import * as radioView from './views/radio.js';
import * as dayView from './views/day.js';
import { takeRedirect } from './google.js';
import { CATEGORY_BY_ID } from './adhkar-data.js';
import { APP_NAME, APP_VERSION, DESIGNER } from './config.js';
import { today } from './today.js';
import { anyTimerRunning, checkTimers, keepAwake } from './timers.js';
import { onRadio, radioStatus, stop as stopRadio, toggle as toggleRadio } from './radio.js';

// The other pages come after the first one is drawn (loadRest below), or when one is opened before that: the home
// screen waits only for its own files. A page's functions are called as before once it is `ready` (route sees to that).
const LATER = [];
function later(get) {
  let page = null;
  const load = () => get().then((m) => (page = m));
  const it = new Proxy({}, { get: (_, k) => (k === 'ready' ? !!page : k === 'load' ? load : page[k]) });
  LATER.push(it);
  return it;
}
const tools = later(() => import('./views/tools.js'));
const search = later(() => import('./views/search.js'));
const counter = later(() => import('./views/counter.js'));
const settings = later(() => import('./views/settings.js'));
const audioView = later(() => import('./views/audio.js'));
const khatma = later(() => import('./views/khatma.js'));
const debts = later(() => import('./views/debts.js'));
const subs = later(() => import('./views/subs.js'));
const datecalc = later(() => import('./views/datecalc.js'));
const rawatib = later(() => import('./views/rawatib.js'));
const account = later(() => import('./views/account.js'));
const prayersView = later(() => import('./views/prayers.js'));
const breathe = later(() => import('./views/breathe.js'));
const baqarah = later(() => import('./views/baqarah.js'));
const calc = later(() => import('./views/calc.js'));
const pomodoro = later(() => import('./views/pomodoro.js'));
const clockView = later(() => import('./views/clock.js'));
const convert = later(() => import('./views/convert.js'));
const tip = later(() => import('./views/tip.js'));
const timecalc = later(() => import('./views/timecalc.js'));
const surahView = later(() => import('./views/surah.js'));
const ramadanView = later(() => import('./views/ramadan.js'));
const khuffView = later(() => import('./views/khuff.js'));
const zakatView = later(() => import('./views/zakat.js'));
const safarView = later(() => import('./views/safar.js'));
const pager = later(() => import('./views/pager.js'));

// What «الأرقام: 123» changes in a page's text (fixDigits below, called from the first drawing on).
const ARABIC = /[٠-٩٪]/;

// [pattern, tab, view(viewEl, ...params), the page's file if it comes later]
const ruqyah = (v, back) => pager.renderPager(v, { id: 'ruqyah', title: 'الرقية الشرعية', back, done: 'أتممت الرقية، تقبّل الله منك وشفاك', items: CATEGORY_BY_ID.ruqyah.items });
const ROUTES = [
  [/^#\/home$/, 'home', (v) => home.render(v)],
  [/^#\/mine(?:\/([\w-]+))?$/, 'mine', (v, id) => adhkar.renderMine(v, id, 'adhkar')],
  // A set of adhkar (morning, evening, sleep, or one of the day's occasions); an unknown one opens «الأذكار المأثورة».
  [/^#\/adhkar\/ruqyah$/, 'pager', (v) => ruqyah(v, '#/mathur'), pager],
  [/^#\/adhkar(?:\/([\w-]+))?$/, 'tools', (v, id) => (CATEGORY_BY_ID[id] ? adhkar.renderWird(v, id) : adhkar.renderMathur(v))],
  [/^#\/mathur$/, 'tools', (v) => adhkar.renderMathur(v)],
  [/^#\/radio$/, 'radio', (v) => radioView.renderRadio(v)],
  [/^#\/audio$/, 'audio', (v) => audioView.render(v), audioView],
  [/^#\/calendar$/, 'calendar', (v) => calendar.render(v)],
  [/^#\/counter$/, 'counter', (v) => counter.render(v), counter],
  [/^#\/ruqyah$/, 'pager', (v) => ruqyah(v, '#/home'), pager],
  [/^#\/karb$/, 'karb', (v) => adhkar.renderWird(v, 'karb')],
  [/^#\/breathe$/, 'breathe', (v) => breathe.render(v), breathe],
  [/^#\/baqarah$/, 'pager', (v) => baqarah.render(v), baqarah],
  [/^#\/read\/(\d+)$/, 'mine', (v, n) => surahView.render(v, n), surahView],
  [/^#\/vat$/, 'tools', (v) => calc.renderVat(v), calc],
  [/^#\/stopwatch$/, 'tools', (v) => calc.renderStopwatch(v), calc],
  [/^#\/pomodoro$/, 'tools', (v) => pomodoro.render(v), pomodoro],
  [/^#\/pomodoro\/time$/, 'tools', (v) => pomodoro.renderDuration(v), pomodoro],
  [/^#\/clock$/, 'tools', (v) => clockView.render(v), clockView],
  [/^#\/timeconv$/, 'tools', (v) => convert.render(v), convert],
  [/^#\/tip$/, 'tools', (v) => tip.render(v), tip],
  [/^#\/timecalc$/, 'tools', (v) => timecalc.render(v), timecalc],
  [/^#\/ramadan$/, 'tools', (v) => ramadanView.render(v), ramadanView],
  [/^#\/khuff$/, 'tools', (v) => khuffView.render(v), khuffView],
  [/^#\/zakat$/, 'tools', (v) => zakatView.render(v), zakatView],
  [/^#\/safar$/, 'tools', (v) => safarView.render(v), safarView],
  [/^#\/masjid$/, 'tools', (v) => adhkar.renderWird(v, 'masjid')],
  [/^#\/prayers$/, 'prayers', (v) => prayersView.render(v), prayersView],
  [/^#\/ends$/, 'prayers', (v) => prayersView.renderEnds(v), prayersView],
  [/^#\/search$/, 'tools', (v) => search.render(v), search],
  [/^#\/tasbeeh(?:\/([\w-]+))?$/, 'tasbeeh', (v, id) => adhkar.renderTasbeeh(v, id)],
  [/^#\/worship$/, 'worship', (v) => worship.render(v)],
  [/^#\/tools$/, 'tools', (v) => tools.renderTools(v), tools],
  [/^#\/ahzab$/, 'tools', (v) => tools.renderAhzab(v), tools],
  [/^#\/qailulah$/, 'tools', (v) => tools.renderQailulah(v), tools],
  [/^#\/walk$/, 'tools', (v) => tools.renderWalk(v), tools],
  [/^#\/focus$/, 'tools', (v) => tools.renderFocus(v), tools],
  [/^#\/nahy$/, 'tools', (v) => tools.renderNahy(v), tools],
  [/^#\/day$/, 'tools', (v) => dayView.render(v)],
  [/^#\/jumuah$/, 'tools', (v) => dayView.renderJumuah(v)],
  [/^#\/sahw$/, 'tools', (v) => tools.renderSahw(v), tools],
  [/^#\/khatma$/, 'khatma', (v) => khatma.render(v), khatma],
  [/^#\/debts$/, 'debts', (v) => debts.render(v), debts],
  [/^#\/subs$/, 'tools', (v) => subs.render(v), subs],
  [/^#\/subs\/(new|\w+)$/, 'tools', (v, id) => subs.renderEdit(v, id), subs],
  [/^#\/datecalc$/, 'datecalc', (v) => datecalc.render(v), datecalc],
  [/^#\/rawatib$/, 'rawatib', (v) => rawatib.render(v), rawatib],
  [/^#\/notebook(?:\/\w+)?$/, 'mine', (v) => adhkar.renderMine(v, null, 'duas')], // «دفتري» on its duas tab («saved» and «notes» are old links)
  [/^#\/settings$/, 'settings', (v) => settings.render(v), settings],
  [/^#\/settings\/location$/, 'settings', (v) => settings.renderLocation(v), settings],
  [/^#\/settings\/method$/, 'settings', (v) => settings.renderMethod(v), settings],
  [/^#\/settings\/icon$/, 'settings', (v) => settings.renderIcon(v), settings],
  [
    /^#\/settings\/order$/,
    'settings',
    (v) => {
      // Loaded in parts: its own clean-up (the drag listeners) comes when it is ready.
      const ready = settings.renderOrder(v);
      return { destroy: () => ready.then((r) => r?.destroy?.()) };
    },
    settings,
  ],
  [/^#\/settings\/fonts(?:\/(app|adhkar|quran|tsb))?$/, 'settings', (v, tab) => settings.renderFonts(v, tab), settings],
  [/^#\/settings\/notify$/, 'settings', (v) => settings.renderNotify(v), settings],
  [/^#\/settings\/account$/, 'settings', (v) => account.render(v), account],
];

const view = $('#view');
let current = null;
let currentHash = '';
let shownDay = ''; // the day the screen was drawn for

// The way here: the pages gone through since home, each with how far it was scrolled. A back button
// returns along it, to the page this one was opened from and to its place there. Its own address is for
// when there is no way back to follow: the app opened on this page, or it came from the side menu.
const trail = [];
let move = ''; // how the next page is opened: 'link', 'back', 'tab' (in this one's place), 'menu', or '' by the code
let stayed = true; // false for a page that sent the user on at once (what it was to show is gone)
// «دفتري» is one page at three addresses, and the tasbeeh at one for each list it counts.
const pageOf = (h) => h.replace(/^#\/(?:mine|notebook)\b.*/, '#/mine').replace(/^#\/tasbeeh\b.*/, '#/tasbeeh');
// Not gone back to: a form that is done with, a dhikr counted for another page.
const PASSING = /^#\/(?:subs|tasbeeh)\/./;
// Notes the page being left, and gives how far down to open the next one.
function follow(to) {
  const i = move === 'menu' ? -1 : trail.findIndex((p) => pageOf(p.hash) === pageOf(to));
  let at = { y: 0 };
  if (i >= 0) {
    if (move !== 'link') at = trail[i];
    trail.length = i;
  } else if (move === 'link' || !move) {
    if (stayed && !PASSING.test(currentHash) && pageOf(currentHash) !== pageOf(to)) trail.push({ hash: currentHash, ...here() });
  }
  if (move === 'menu' || to === '#/home') trail.length = 0;
  move = '';
  return at;
}
const here = () => ({ y: window.scrollY, cards: heights(view) }); // and the heights of its cards (js/ui.js)
// Screens whose content depends on the day: drawn again when it changes while they are open.
const DAY_PAGES = /^#\/(mine|notebook|adhkar|mathur|ruqyah|karb|masjid|worship|prayers|ends|calendar|khatma|debts|subs$|ahzab|baqarah|rawatib|qailulah|nahy|day|jumuah|tasbeeh|ramadan|khuff|zakat|safar|pomodoro$|settings$)\b/;

const COMING = 'جارٍ التحميل…';
let waiting = ''; // the page whose file is on its way
// `failed`: why the file of the page did not come; it says so in its place.
function route(failed) {
  const hash = location.hash || '#/home';
  closeSheets(); // a sheet left open belongs to the page being left
  // Links to what the app no longer has (memorization, widget) open the home screen.
  if (/^#\/(quran|hifz|reminders|calendar\/[\d-]+|surah\/\w+|qibla|settings\/widget)$/.test(hash)) {
    location.replace('#/home');
    return;
  }
  const match = ROUTES.map(([re, ...rest]) => [hash.match(re), ...rest]).find(([m]) => m);
  if (!match) {
    location.replace('#/home');
    return;
  }
  const [m, tab, fn, file] = match;
  if (file && !file.ready && !failed) {
    if (renewed) return location.reload(); // a new release has taken over: its files are not for this older page
    if (waiting === hash) return;
    waiting = hash;
    // The page being left stays until then. An empty view would be taken for an app that did not start (index.html).
    if (!view.children.length) view.innerHTML = `<p class="hint center">${COMING}</p>`;
    else setTimeout(() => waiting === hash && toast(COMING), 500);
    const came = (err) => {
      if (waiting !== hash) return; // the user has gone elsewhere meanwhile
      waiting = '';
      if (location.hash === hash) route(err);
    };
    file.load().then(() => came(), (err) => came(err || new TypeError('import')));
    setTimeout(() => came(new TypeError('no answer')), 20000); // a connection lost without a word
    return;
  }
  waiting = '';
  if ($('#toast').textContent === COMING) $('#toast').className = 'toast';
  // Where to open it: before the page is emptied, and its scroll with it. One drawn again stays where it is.
  const [again, opening] = [hash === currentHash, !currentHash];
  const { y, cards } = again ? here() : opening ? { y: 0 } : follow(hash);
  if (again) move = ''; // back here from a page that had not come yet
  try {
    current?.destroy?.();
  } catch (err) {
    console.error(err); // a page that fails to clean up must not keep the next one from opening
  }
  // Whatever handlers the last page set on the view go with it, even if it did not remove them.
  view.onclick = view.onchange = view.oninput = view.onsubmit = view.onkeydown = null;
  view.innerHTML = '';
  view.className = `view view-${tab}`;
  if (!again) window.scrollTo(0, 0);
  currentHash = hash;
  shownDay = today().key;
  closeNav(false);
  try {
    current = (failed ? notHere(failed, file) : fn(view, ...m.slice(1))) || null;
    fixDigits(view);
  } catch (err) {
    // A screen that cannot be drawn shows why, instead of a blank page.
    current = null;
    showError(err);
  }
  stayed = (location.hash || '#/home') === hash;
  cover();
  setHeights(view, cards);
  if (opening) whole(); // the browser puts a page loaded again back where it was
  measureHead();
  for (const a of $$('#tabs a')) a.classList.toggle('on', a.dataset.tab === tab);
  document.body.dataset.tab = tab;
  if (!again) arrived(tab, opening);
  paintStatusBar();
  renderMini();
  view.classList.remove('enter');
  void view.offsetWidth;
  view.classList.add('enter');
  if (y) window.scrollTo(0, y);
  if (search.ready) search.arrive(view); // a page opened from the search, at what was found in it
}
// In place of a page whose file did not come: the connection was lost before the app was whole on the device (sw.js).
function notHere(err, file) {
  if (!(err instanceof TypeError)) throw err; // it came, and cannot be run: shown as any other error
  view.innerHTML = `
    <section class="app-error">
      <b>لم تصل هذه الصفحة بعد</b>
      <p>تأكد من الاتصال بالإنترنت ثم أعد المحاولة.</p>
      <div>
        <a class="btn primary" href="#/home">الرئيسية</a>
        <button class="btn ghost" data-missing>إعادة المحاولة</button>
      </div>
    </section>`;
  const button = view.querySelector('[data-missing]');
  file.load().then(() => button.isConnected && route(), () => {}); // it may still be on its way
  button.onclick = async () => {
    button.disabled = true;
    const came = await file.load().then(() => true, () => false);
    if (!button.isConnected) return;
    if (came) return route();
    // Some browsers remember that a file failed until the app is loaded anew; without a connection that would lose it.
    if (await inReach()) return location.reload();
    button.disabled = false;
    toast('لا يوجد اتصال');
  };
}
// The rest of the pages, once the first is drawn and its pictures and fonts are here: the tools and the search (its
// keyboard opens only if it is ready at the tap), then the others. One that does not come is asked for when it is opened.
let resting = false;
async function loadRest() {
  if (resting) return;
  resting = true;
  const get = (page) => page.ready || renewed || page.load().catch(() => {});
  await get(tools);
  await get(search);
  await Promise.all(LATER.map(get));
  resting = false;
}
// What sticks under the header (the adhkar progress line) needs its height; and again when the header changes, as it
// does when its font arrives after it.
const headSize = new ResizeObserver(() => measureHead());
let head = null;
function measureHead() {
  const now = view.querySelector('.page-head');
  view.style.setProperty('--head-h', `${now?.offsetHeight || 0}px`);
  if (now === head) return;
  headSize.disconnect();
  if ((head = now)) headSize.observe(head);
}
// A page that changed its own address without a move («دفتري» between its two tabs).
window.addEventListener('app:hash', () => (currentHash = location.hash));

// ---- When something fails: the error on the screen, with ways out ----

// Whether the site answers now.
const inReach = () => fetch(`sw.js?${Date.now()}`, { cache: 'no-store' }).then((r) => r.text()).then((t) => t.includes('const FILES'), () => false);

function showError(err) {
  console.error(err);
  const text = `${err?.name || 'Error'}: ${err?.message || err}\n${String(err?.stack || '').split('\n').slice(0, 4).join('\n')}\n${location.hash} · v${APP_VERSION}`;
  view.className = 'view';
  view.innerHTML = `
    <section class="app-error">
      <b>حدث خطأ في هذه الصفحة</b>
      <p>أرسل صورة هذه الشاشة لمصمم التطبيق ليصلحه.</p>
      <pre dir="ltr">${esc(text)}</pre>
      <div>
        <a class="btn primary" href="#/home">الرئيسية</a>
        <button class="btn ghost" data-err-copy>نسخ الخطأ</button>
        <button class="btn ghost" data-err-repair>إعادة تحميل التطبيق</button>
      </div>
    </section>`;
  view.querySelector('[data-err-copy]').onclick = () => navigator.clipboard?.writeText(text).then(() => toast('نُسخ الخطأ'), () => {});
  view.querySelector('[data-err-repair]').onclick = async () => {
    // The saved copy is thrown away only when a new one can be had: without a connection it is all there is.
    const online = await inReach();
    try {
      if (online) {
        for (const k of await caches.keys()) if (k.startsWith('adhkar-')) await caches.delete(k);
        await (await navigator.serviceWorker?.getRegistration())?.unregister(); // this app's own: the site holds others
      }
    } catch (e) {}
    location.reload();
  };
}
// An error after the page was drawn (a tap, a timer) that left the screen empty is shown too.
window.addEventListener('error', (e) => {
  if (!view.children.length) showError(e.error || e.message);
});
window.addEventListener('unhandledrejection', (e) => {
  if (!view.children.length) showError(e.reason);
});

// The side menu in the user's order, without the hidden screens; drawn again when they change it.
let tabsKey = '';
function renderTabs() {
  const items = ordered('menu', MENU);
  const key = items.map((t) => t[0]).join();
  if (key === tabsKey) return;
  tabsKey = key;
  const link = (t) => `<a href="${t[0]}" data-tab="${t[3]}">${icon(t[2], 22)}<span>${t[1]}</span></a>`;
  $('#tabs').innerHTML =
    `<div class="nav-head"><b>${APP_NAME}</b></div>` +
    items.map(link).join('') +
    '<hr>' +
    link(MENU_SETTINGS) +
    `<p class="nav-foot">تصميم ${DESIGNER}</p>`;
  const tab = document.body.dataset.tab;
  for (const a of $$('#tabs a')) a.classList.toggle('on', a.dataset.tab === tab);
}

// ---- Side menu (phones): opened by the menu button of each screen ----

// The page keeps its place while the menu is open over it, and when the menu closes without a
// move to another screen.
let navY = 0;
let navDone = null; // the wait for Android's back button
const openNav = () => {
  navY = window.scrollY;
  document.body.classList.add('nav-open');
  $('#view').scrollTop = navY;
  navState(true);
  navDone = onBack(() => closeNav());
  setTimeout(() => document.body.classList.contains('nav-open') && $('#tabs a.on, #tabs a')?.focus({ preventScroll: true }), 60); // once it is no longer hidden
};
const closeNav = (keep = true) => {
  if (!document.body.classList.contains('nav-open')) return;
  document.body.classList.remove('nav-open');
  navState(false);
  navDone?.();
  if (!keep) return;
  window.scrollTo(0, navY);
  $('#view [data-nav]')?.focus({ preventScroll: true });
};
const navState = (open) => {
  cover(); // the keyboard stays in the menu
  for (const b of $$('[data-nav]')) b.setAttribute('aria-expanded', open);
};
// A phone turned on its side may be wide enough for the menu to stand beside the page.
window.matchMedia('(min-width: 900px)').addEventListener?.('change', () => closeNav());
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-nav]')) return document.body.classList.contains('nav-open') ? closeNav() : openNav();
  // A tap on the dimmed page, or on a section (also the one already open), closes the menu.
  if (e.target.closest('#nav-backdrop')) closeNav();
  else if (e.target.closest('#tabs a')) closeNav(e.target.closest('#tabs a').getAttribute('href') === location.hash);
});
// A verse typed or pasted into a field takes the verses' font at once.
document.addEventListener('input', (e) => {
  if (e.target.matches?.('textarea')) e.target.classList.toggle('uthmani', isUthmani(e.target.value));
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || window.CloseWatcher) return; // onBack (js/ui.js) hears it there
  // The one on top first: a sheet, the clock over the whole screen, the side menu.
  const top = [...document.querySelectorAll('.clock-full, #sheet-root .sheet-wrap')].at(-1);
  if (top) top.close?.();
  else closeNav();
});

// ---- No zooming: the app is laid out for the screen, like a native one. The viewport and
// `touch-action` in the CSS stop the double tap; these stop the pinch where Safari ignores them. ----

for (const type of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', (e) => e.touches.length > 1 && e.preventDefault(), { passive: false });

// ---- Theme ----

// The phone's status bar (the clock and battery) takes the colour of the top of the page under
// it, so it reads as part of the page: the light header on the home screen, the page's own
// background elsewhere, the tasbeeh's colour on the tasbeeh.
// The app colour mixed into a base, as CSS color-mix does for --hero-top (css/app.css).
function mixHex(hex, base, p) {
  const c = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [a, b] = [c(hex), c(base)];
  return '#' + a.map((v, i) => Math.round(v * p + b[i] * (1 - p)).toString(16).padStart(2, '0')).join('');
}
const STATUS = { dark: { home: '#101b30', tasbeeh: '#070f2c', other: '#0a1220' } };
function paintStatusBar() {
  // In the light theme the top of every screen is the app colour.
  const main = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#2c6fcc';
  const hex = /^#[0-9a-f]{6}$/i.test(main) ? main : '#2c6fcc';
  // In the dark the top of a page is the page's own background.
  const bgc = getComputedStyle(document.body).backgroundColor;
  const nums = (bgc.match(/[\d.]+/g) || []).map(Number);
  // rgb(r, g, b) or color(srgb r g b), as a colour-mix comes back
  const bg = bgc.startsWith('color(') ? nums.slice(0, 3).map((v) => Math.round(v * 255)) : nums.slice(0, 3);
  const clear = /rgba?\([^)]*,\s*0\)$|transparent/.test(bgc);
  const bgHex = !clear && bg.length === 3 && bg.every((v) => v >= 0 && v <= 255) ? '#' + bg.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('') : STATUS.dark.other;
  const shade = document.documentElement.dataset.theme === 'dark' ? { ...STATUS.dark, home: mixHex(hex, '#141a26', 0.3), other: bgHex } : { home: mixHex(hex, '#e6e7ee', 0.42), other: main };
  const tab = document.body.dataset.tab;
  if (tab === 'counter' || tab === 'pager') shade.other = bgHex; // no coloured header on these
  const own = tab === 'tasbeeh' && document.querySelector('.tsb')?.dataset.top;
  document.querySelector('meta[name="theme-color"]').setAttribute('content', own || shade[tab] || shade.other);
}

const media = window.matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const dark = state.settings.theme === 'dark' || (state.settings.theme === 'auto' && media.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.accent = state.settings.accent || 'sage';
  paintStatusBar();
  setDigits(state.settings.digits);
  fixDigits(document.body);
  const s = state.settings;
  document.documentElement.toggleAttribute('data-flat', !!s.flat);
  const root = document.documentElement.style;
  root.setProperty('--font-text', FONTS[s.fontText] || FONTS.tajawal);
  root.setProperty('--font-ui', FONTS[s.fontUi] || FONTS.tajawal);
  root.setProperty('--font-quran', (QURAN_FONTS[s.fontQuran] || QURAN_FONTS.qcf)[1]);
  root.setProperty('--quran-weight', String(s.quranWeight || 400));
  const qc = QURAN_COLORS[s.quranColor] || QURAN_COLORS.blue;
  root.setProperty('--ayah-light', qc[1]);
  root.setProperty('--ayah-dark', qc[2]);
  root.setProperty('--qscale', String(s.ayahScale || 1));
  const tc = TEXT_COLORS[s.textColor] || TEXT_COLORS.auto;
  if (tc[1]) {
    root.setProperty('--adhkar-light', tc[1]);
    root.setProperty('--adhkar-dark', tc[2]);
  } else {
    root.removeProperty('--adhkar-light');
    root.removeProperty('--adhkar-dark');
  }
  if (s.awake) keepAwake(true);
  root.setProperty('--text-weight', s.textWeight || 500);
  root.setProperty('--font-tsb', FONTS[s.fontTsb] || FONTS.tajawal);
  root.setProperty('--tsb-weight', s.tsbWeight || 700);
  root.setProperty('--ui-weight', s.uiWeight || 400);
  root.setProperty('--head-scale', s.headScale || 1);
}
media.addEventListener?.('change', applyTheme);
window.addEventListener('app:theme', applyTheme); // a setting of the look changed (js/views/settings.js)

// ---- Radio mini player (above the tabs while a station is on) ----

function renderMini() {
  const el = $('#mini');
  const { status, station } = radioStatus();
  // Not on the player's own pages, nor over the buttons of the pages that fill the screen (the counting ones, the ruqyah).
  if (!station || /^#\/(radio|audio)$/.test(location.hash) || ['tasbeeh', 'counter', 'pager'].includes(document.body.dataset.tab)) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  const live = status === 'playing' || status === 'loading';
  el.innerHTML = `
    <a href="#/radio" class="mini-info">${icon('radio', 20)}<span><b>${esc(station.name)}</b><small>${station.clip ? `${esc(station.sub || '')} • ${radioView.statusText(status, true)}` : radioView.statusText(status)}</small></span></a>
    <button class="icon-btn ghost sm" data-mini="toggle" aria-label="${live ? 'إيقاف مؤقت' : 'تشغيل'}">${icon(live ? 'pause' : 'play', 20)}</button>
    <button class="icon-btn ghost sm" data-mini="stop" aria-label="إيقاف">${icon('close', 20)}</button>`;
}
$('#mini').addEventListener('click', (e) => {
  const a = e.target.closest('[data-mini]')?.dataset.mini;
  if (a === 'toggle') toggleRadio();
  if (a === 'stop') stopRadio();
});
onRadio(renderMini);

// ---- Install hint (iPhone Safari, not yet on the home screen) ----

function installHint() {
  if (!isIOS() || isStandalone()) return;
  try {
    if (localStorage.getItem('adhkar-app:install-hint')) return;
    localStorage.setItem('adhkar-app:install-hint', '1');
  } catch (e) {
    return;
  }
  setTimeout(
    () =>
      toast(
        `${icon('share', 18)} لتثبيت التطبيق: اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»`,
        'reminder long'
      ),
    1500
  );
}

// ---- Without a connection ----

// A little after the app opens, once the first download has given the app a worker, and whenever the connection
// comes back: what is missing of the app on the device is fetched, and the mushaf's colour fonts with it, so
// everything read opens offline. What did not come is asked for again after a while, and when the app is come back to.
let keepingOffline = false;
let offlineTries = 0;
let offlineAgain = 0;
async function keepOffline(delay = 6000) {
  await new Promise((ok) => setTimeout(ok, delay));
  if (keepingOffline || navigator.onLine === false) return;
  clearTimeout(offlineAgain);
  keepingOffline = true;
  let files = null;
  try {
    files = await offlineFiles(true);
    // The app's own files before the colours; but one that never comes does not hold the colours back for ever.
    if (files && (files.kept >= files.total || offlineTries > 1) && qcfOn() && tajweedOn() && !navigator.connection?.saveData) await keepTajweed(null, true);
  } catch {
    // Tried again below.
  }
  keepingOffline = false;
  if (files?.kept >= files?.total) offlineTries = 0;
  else if (offlineTries < 5) offlineAgain = setTimeout(keepOffline, [20, 60, 180, 600, 1800][offlineTries++] * 1000, 0);
}
function resumeOffline() {
  if (!offlineTries) return; // all here, or not looked at yet
  offlineTries = 0;
  keepOffline(1500);
}
window.addEventListener('online', () => {
  checkForUpdate();
  offlineTries = 0;
  keepOffline(1500);
  if (view.querySelector('[data-missing]')) route(); // the page that had not come
  loadRest();
});
navigator.serviceWorker?.addEventListener('controllerchange', () => keepOffline(1500));

// ---- Start ----

applyTheme();
renderTabs();
// Back from Google's sign-in: the token in the address is taken, and the app opens where it was.
const signedIn = takeRedirect();
if (signedIn) history.replaceState(null, '', location.pathname + signedIn.back); // without Google's ?code=… or #access_token=…
route();
if (signedIn?.error) toast(signedIn.error);
window.addEventListener('hashchange', () => route());
onChange(() => {
  applyTheme();
  renderTabs();
});
window.addEventListener('app:hold', () => toast('في حسابك نسخة أحدث من جهاز آخر، فتوقّف الحفظ التلقائي. اختر من «حساب Google» في الإعدادات.', 'reminder long'));
window.addEventListener('app:unsaved', () => toast('لم يُحفظ آخر تغيير: امتلأت مساحة التطبيق على الجهاز. احذف صوراً من «دفتري» أو «اشتراكاتي».', 'reminder long'));

// What another window of the app has saved is taken in while this one is looked at, or as it is come back to.
let shown = taken; // how much of it the page shows
const catchUp = () => {
  if (document.visibilityState === 'visible') takeIn();
};
window.addEventListener('storage', catchUp);

// Each second: the page's countdowns; and the page drawn again when the day it shows is over, or its moment
// has passed. Not while something is being written (busy): the next second is soon enough.
const beat = () => {
  if (document.visibilityState !== 'visible') return;
  checkTimers();
  const newDay = shownDay !== today().key && DAY_PAGES.test(location.hash);
  const behind = shown !== taken;
  if (!(current?.tick?.() === 'rerender' || newDay || behind) || busy()) return;
  if (behind) {
    shown = taken;
    applyTheme();
    renderTabs();
  }
  route();
};
setInterval(beat, 1000);

// Moving between screens replaces the page in the history instead of adding to it, so the
// iPhone's swipe from the edge does not go back to the screen before; the back buttons lead along the
// trail above. `data-back` marks one of them; with a value («here») it goes to its own address.
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#/"]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || a.target) return;
  e.preventDefault();
  let to = a.getAttribute('href');
  if (a.dataset.back === '') to = trail.at(-1)?.hash || to;
  if (to === location.hash) return;
  move = a.dataset.back !== undefined ? 'back' : a.closest('#tabs') ? 'menu' : a.getAttribute('role') === 'tab' ? 'tab' : 'link';
  if (to === '#/search' && move === 'link' && search.ready) search.begin();
  location.replace(to);
});

// Pull down from the top of the home screen to refresh it (and take a new release, if any).
{
  const PULL = 80;
  let y0 = null;
  let pulled = 0;
  const ring = document.createElement('div');
  ring.className = 'ptr';
  ring.innerHTML = icon('reset', 22);
  document.body.appendChild(ring);
  const show = (d) => {
    ring.style.opacity = String(Math.min(1, d / PULL));
    ring.style.transform = `translate(-50%, ${Math.min(d, PULL + 20) * 0.7}px) rotate(${d * 3}deg)`;
    ring.classList.toggle('ready', d >= PULL);
  };
  document.addEventListener('touchstart', (e) => {
    y0 = document.body.dataset.tab === 'home' && !document.body.classList.contains('nav-open') && window.scrollY <= 0 && e.touches.length === 1 && !document.querySelector('.sheet-wrap.open') ? e.touches[0].clientY : null;
    pulled = 0;
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    pulled = e.touches[0].clientY - y0;
    if (pulled < 0 || window.scrollY > 0) {
      pulled = 0;
      return show(0);
    }
    show(pulled);
  }, { passive: true });
  document.addEventListener('touchcancel', () => {
    y0 = null;
    show(0);
  });
  document.addEventListener('touchend', () => {
    if (y0 === null) return;
    y0 = null;
    if (pulled >= PULL) {
      ring.classList.add('spin');
      checkForUpdate();
      setTimeout(() => location.reload(), 450);
    } else show(0);
  });
}

// Back to the app after a long sleep (iOS may resume it without a visibility change, or from its
// page cache): a new day, or a new moment, draws the screen again at once. Otherwise the page stays
// as it was left, with the answers opened in it and its cards where they were.
const wake = () => {
  catchUp();
  beat();
};
window.addEventListener('pageshow', wake);
window.addEventListener('focus', wake);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  wake();
  checkForUpdate();
  resumeOffline();
  // The screen lock is dropped when the app is hidden; take it again for a running timer
  // or the full-screen clock.
  if (anyTimerRunning() || state.settings.awake || document.querySelector('.clock-full')) keepAwake(true);
});

setTimeout(settlePictures, 4000);
persistStorage();
installHint();
document.documentElement.classList.add('ready');
const drawn = document.readyState === 'complete' ? Promise.resolve() : new Promise((ok) => window.addEventListener('load', ok, { once: true }));
const rest = drawn.then(loadRest);
// On a first visit the copy kept on the device (sw.js: every font too) waits for the pages, for on a slow connection
// they would come many times later beside it; but not for ever, if one of them hangs.
const newcomer = 'serviceWorker' in navigator && !navigator.serviceWorker.controller;
Promise.race([newcomer ? rest : null, new Promise((ok) => setTimeout(ok, 30000))]).then(() => {
  registerServiceWorker();
  keepOffline();
});

// With Latin digits chosen, numbers written into the pages' text (references, counts, labels) follow
// the choice too, everywhere, as each page is drawn.
// Text the user is editing (a textarea's content, an editable block) is left as typed.
function editable(n) {
  return !!n.parentElement?.closest('textarea, [contenteditable], script, style, [data-raw]');
}
function fixDigits(root) {
  if (!latinDigits() || !root) return;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) if (ARABIC.test(n.nodeValue) && !editable(n)) n.nodeValue = toLatin(n.nodeValue);
  for (const el of [root, ...(root.querySelectorAll?.('input[placeholder], [aria-label]') || [])]) {
    if (!el.getAttribute) continue;
    if (el.placeholder && ARABIC.test(el.placeholder)) el.placeholder = toLatin(el.placeholder);
    const label = el.getAttribute('aria-label');
    if (label && ARABIC.test(label)) el.setAttribute('aria-label', toLatin(label));
  }
}
new MutationObserver((list) => {
  if (!latinDigits()) return;
  for (const m of list) {
    if (m.type === 'characterData') {
      if (ARABIC.test(m.target.nodeValue) && !editable(m.target)) m.target.nodeValue = toLatin(m.target.nodeValue);
    } else for (const n of m.addedNodes) n.nodeType === 3 ? ARABIC.test(n.nodeValue) && !editable(n) && (n.nodeValue = toLatin(n.nodeValue)) : fixDigits(n);
  }
}).observe(document.body, { childList: true, subtree: true, characterData: true });
