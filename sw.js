// Service worker: keeps the app on the device so it opens instantly and offline, and opens
// the app at the right screen when a reminder is tapped.

const VERSION = 'v158'; // raise on every release (with APP_VERSION in js/config.js) so phones fetch the new files

// Every file of the app with the start of its SHA-256, written by `node scripts/offline.mjs` (the
// deployment runs it too). The print names the file's content: what a phone already has is not fetched
// again, and what comes damaged, old, or from a public network's sign-in page is never kept.
// <files>
const FILES = {
  'index.html': '60555eb6f6df',
  'manifest.webmanifest': 'd3dc3d15f1e6',
  'privacy.html': 'b09b2087dcf2',
  'css/app.css': 'da23a39abd8b',
  'fonts/amiri-bold.woff2': 'e0bbd3153015',
  'fonts/amiri-regular.woff2': '92c7723d893c',
  'fonts/cairo-arabic.woff2': '748022f50c42',
  'fonts/cairo-latin.woff2': '82c13cbd1352',
  'fonts/calligraphy.woff2': 'cda458c899b9',
  'fonts/el-messiri-400.woff2': '1132f86f15bd',
  'fonts/el-messiri-700.woff2': 'c4e333be8a1c',
  'fonts/el-messiri-latin-400.woff2': 'cc0f2239cf4f',
  'fonts/el-messiri-latin-700.woff2': '81db2a64f20f',
  'fonts/kufam-400.woff2': '3d340d83695b',
  'fonts/kufam-700.woff2': '32338050edfd',
  'fonts/kufam-latin-400.woff2': '456f7a96a7dd',
  'fonts/kufam-latin-700.woff2': '063467e778df',
  'fonts/lateef-arabic-400.woff2': '37556c8b09bc',
  'fonts/lateef-arabic-700.woff2': '85fb15b03e50',
  'fonts/lateef-latin-400.woff2': '2a4752592455',
  'fonts/lateef-latin-700.woff2': 'cd365d7b2e89',
  'fonts/markazi-text-400.woff2': 'a1d8b43e8881',
  'fonts/markazi-text-700.woff2': '43f5b89a2712',
  'fonts/markazi-text-latin-400.woff2': 'cb933e858221',
  'fonts/markazi-text-latin-700.woff2': '99a6340f1a2f',
  'fonts/noto-kufi-arabic-400.woff2': 'd287128ffedd',
  'fonts/noto-kufi-arabic-700.woff2': 'c964525ff0ef',
  'fonts/noto-kufi-latin-400.woff2': 'fc19e68a1020',
  'fonts/noto-kufi-latin-700.woff2': 'd096450fc5f5',
  'fonts/noto-naskh-400.woff2': '9cc2d2e90f7b',
  'fonts/noto-naskh-700.woff2': 'd2d8e6b15524',
  'fonts/noto-naskh-latin-400.woff2': 'ec2056faaad2',
  'fonts/noto-naskh-latin-700.woff2': 'f493b218ed5b',
  'fonts/plex-arabic-400.woff2': '6a3956c7d217',
  'fonts/plex-arabic-600.woff2': '4ddead374376',
  'fonts/plex-arabic-700.woff2': 'ab04eadb5d5c',
  'fonts/plex-latin-400.woff2': '4a917a99a5b6',
  'fonts/plex-latin-600.woff2': '08b108227ae9',
  'fonts/plex-latin-700.woff2': '1b848320d4a6',
  'fonts/qcf2/p1.woff2': '3974e22f3eb1',
  'fonts/qcf2/p16.woff2': '5d0826540759',
  'fonts/qcf2/p164.woff2': '022ca002d243',
  'fonts/qcf2/p165.woff2': '686b1f3e6d4d',
  'fonts/qcf2/p2.woff2': '8de491df1e7d',
  'fonts/qcf2/p207.woff2': '71dfab6dbe23',
  'fonts/qcf2/p215.woff2': 'fffc93a36a4e',
  'fonts/qcf2/p218.woff2': '659a31e16536',
  'fonts/qcf2/p274.woff2': '54feae9a998f',
  'fonts/qcf2/p290.woff2': 'ba03edd1d943',
  'fonts/qcf2/p316.woff2': '8cf59fc6700c',
  'fonts/qcf2/p329.woff2': '8cc55bad4b51',
  'fonts/qcf2/p354.woff2': '4c1b500836a0',
  'fonts/qcf2/p370.woff2': 'cf10945243a3',
  'fonts/qcf2/p415.woff2': '302dda29b5af',
  'fonts/qcf2/p416.woff2': '9e8e68b76c27',
  'fonts/qcf2/p417.woff2': 'b94d1d3dffd1',
  'fonts/qcf2/p42.woff2': '16e0693b74ec',
  'fonts/qcf2/p440.woff2': '1371adc826a1',
  'fonts/qcf2/p446.woff2': 'aa4a542eade1',
  'fonts/qcf2/p481.woff2': 'bd5f0948f229',
  'fonts/qcf2/p49.woff2': 'c50fe27340b8',
  'fonts/qcf2/p548.woff2': '3a795ac3bebd',
  'fonts/qcf2/p562.woff2': '91333e833af1',
  'fonts/qcf2/p563.woff2': '38fc697319ce',
  'fonts/qcf2/p564.woff2': '047aed6a44a7',
  'fonts/qcf2/p603.woff2': '02842d594c06',
  'fonts/qcf2/p604.woff2': '66c3b04ae7a5',
  'fonts/qcf2/p75.woff2': '4730bb0269ec',
  'fonts/qcf2/p76.woff2': '0daa28b5a052',
  'fonts/readex-pro-400.woff2': '2c23706a72ee',
  'fonts/readex-pro-700.woff2': 'eb35ca966ffd',
  'fonts/readex-pro-latin-400.woff2': 'e846a3aa9fd6',
  'fonts/readex-pro-latin-700.woff2': '35fe80e4cad4',
  'fonts/ruqaa-arabic-400.woff2': '721a946be0d0',
  'fonts/ruqaa-arabic-700.woff2': '4b6eae8574f2',
  'fonts/ruqaa-latin-400.woff2': '76fa53c03565',
  'fonts/ruqaa-latin-700.woff2': 'da291d8fd9d3',
  'fonts/scheherazade-new-400.woff2': '667b988ea3f6',
  'fonts/scheherazade-new-700.woff2': '1418369ec004',
  'fonts/scheherazade-new-latin-400.woff2': '24e1e2226a8d',
  'fonts/scheherazade-new-latin-700.woff2': '1549b0ed51c1',
  'fonts/tajawal-arabic-200.woff2': 'a9ae23690b3c',
  'fonts/tajawal-arabic-300.woff2': '60547515e5d2',
  'fonts/tajawal-arabic-400.woff2': '159c9e60d82d',
  'fonts/tajawal-arabic-500.woff2': '85defdd7dd5f',
  'fonts/tajawal-arabic-700.woff2': 'df06706b1845',
  'fonts/tajawal-arabic-800.woff2': '55d8d3f2861f',
  'fonts/tajawal-arabic-900.woff2': '6992e5a6f8d6',
  'fonts/tajawal-latin-200.woff2': '350afd4fd919',
  'fonts/tajawal-latin-300.woff2': 'd2c657214a23',
  'fonts/tajawal-latin-400.woff2': 'b081f7bf7906',
  'fonts/tajawal-latin-500.woff2': '9986de5db80e',
  'fonts/tajawal-latin-700.woff2': 'de8f431c146a',
  'fonts/tajawal-latin-800.woff2': '00241262004f',
  'fonts/tajawal-latin-900.woff2': '518d9efed800',
  'fonts/uthmanic-hafs-v2.ttf': 'd560bbbc7a90',
  'fonts/vazirmatn-arabic.woff2': '84a382e46c30',
  'fonts/vazirmatn-latin.woff2': 'd29c041cd429',
  'icons/alt/emerald.png': '56a626f71487',
  'icons/alt/night.png': 'f8a25cec444c',
  'icons/alt/parchment.png': '18df80461746',
  'icons/apple-touch-icon.png': '56a626f71487',
  'icons/fluent/arrow_sync.svg': 'f06a2cc1ecbd',
  'icons/fluent/beads.svg': '69136b80739c',
  'icons/fluent/book_open.svg': 'c77c32d35d55',
  'icons/fluent/book_star.svg': '8c9cd5b956cb',
  'icons/fluent/breath.svg': '48be93870eec',
  'icons/fluent/calculator.svg': 'f6640ef91009',
  'icons/fluent/calendar.svg': 'baf82fa0d478',
  'icons/fluent/calendar_clock.svg': '039dd789f869',
  'icons/fluent/calendar_data_bar.svg': '12a1dae1cc70',
  'icons/fluent/calendar_sync.svg': '8d7d78890431',
  'icons/fluent/checkmark_circle.svg': 'c09068d0a97c',
  'icons/fluent/clipboard_task.svg': '4255eafc655c',
  'icons/fluent/clock.svg': '1299577f5ad2',
  'icons/fluent/clock_alarm.svg': '4cf6f4f2da49',
  'icons/fluent/coin_multiple.svg': 'f7f364221e65',
  'icons/fluent/drop.svg': 'c9cd3b4489e4',
  'icons/fluent/food.svg': '7a3571fe37e5',
  'icons/fluent/headphones.svg': '6e022c28db0e',
  'icons/fluent/heart.svg': '7ee9f316ac02',
  'icons/fluent/history.svg': '56aa47636103',
  'icons/fluent/home.svg': '3e447e3baeaf',
  'icons/fluent/khuff.svg': '0c132673c3da',
  'icons/fluent/lantern.svg': '6e50a806e030',
  'icons/fluent/library.svg': '2e714d4bfecb',
  'icons/fluent/mic.svg': 'cb213a019df8',
  'icons/fluent/mosque.svg': '3a512b602b00',
  'icons/fluent/nap.svg': 'f9e28cc1b701',
  'icons/fluent/notebook.svg': '517952f34277',
  'icons/fluent/number_symbol_square.svg': 'c467447f16fa',
  'icons/fluent/people.svg': 'b23901e203fb',
  'icons/fluent/person_heart.svg': 'a459afa9231f',
  'icons/fluent/plane.svg': '5c9bb2a0e5cd',
  'icons/fluent/question_circle.svg': '9b7c53181216',
  'icons/fluent/receipt.svg': 'e8c24c0a7728',
  'icons/fluent/ribbon_star.svg': 'e0e27b99058d',
  'icons/fluent/rug.svg': '2db0995a8e5d',
  'icons/fluent/search.svg': 'f5d6146d735d',
  'icons/fluent/settings.svg': '6a3d610ce145',
  'icons/fluent/shield_checkmark.svg': '167f2569f31d',
  'icons/fluent/stopwatch.svg': '78e01933cdbd',
  'icons/fluent/ten.svg': '4f3fa49f01e5',
  'icons/fluent/tomato.svg': 'c8e40a8715f1',
  'icons/fluent/toolbox.svg': 'd6301e20ba22',
  'icons/fluent/walk.svg': 'b95123fe215c',
  'icons/fluent/zakat.svg': '5084127e1e94',
  'icons/icon-192.png': '6e542df1e1c7',
  'icons/icon-512.png': 'e1aeaf4b20bb',
  'icons/icon-maskable-512.png': '9fefd6daa831',
  'icons/icon.svg': '6a0b1504f92a',
  'icons/meteo/clear-day.svg': '4ce7aaa5161b',
  'icons/meteo/clear-night.svg': 'b31f6612d2e8',
  'icons/meteo/falling-stars.svg': '485bdf031dd7',
  'icons/meteo/horizon.svg': '9c8e582f2703',
  'icons/meteo/moonset.svg': '7685d1172cce',
  'icons/meteo/partly-cloudy-day.svg': '080a8d9ded11',
  'icons/meteo/starry-night.svg': '513a597fc4f6',
  'icons/meteo/sun-hot.svg': '1ac2d84cf72b',
  'icons/meteo/sunrise.svg': 'e5bee6d88452',
  'icons/meteo/sunset.svg': '42911f300a9d',
  'js/a11y.js': '390f31be1260',
  'js/adhkar-data.js': '4f7064448f21',
  'js/app.js': '1bfd6cf34e0e',
  'js/audio-data.js': 'abc82c0b4457',
  'js/blend.js': '053c4542c4c9',
  'js/cities.js': 'afc6a52be69a',
  'js/clean.js': 'd38127189b61',
  'js/config.js': 'c9e7f411a4cf',
  'js/daily-data.js': '6fcab6d5ab7e',
  'js/dates.js': '2c35e043de7a',
  'js/day-data.js': '8fbc02a39b7b',
  'js/ends.js': '765c0721d695',
  'js/files.js': '02f62ff0a66a',
  'js/find.js': '05182ee4afd5',
  'js/google.js': '44e5bc4d9c16',
  'js/icons-fluent.js': '0d669fce3303',
  'js/icons.js': 'f10f78e07f62',
  'js/jumuah.js': 'a7a4c228c1ea',
  'js/khatma.js': 'fac48f23b9c9',
  'js/khuff-data.js': '78e0acd51e60',
  'js/khuff.js': 'dd57d3b11bd3',
  'js/menu.js': '9ec516d3878e',
  'js/mushaf-data.js': '1d496d4a7c10',
  'js/nahy-data.js': '2af1f1700c66',
  'js/order.js': '26ca9e266132',
  'js/prayer.js': 'a592fa92d525',
  'js/push.js': 'cff20c136a74',
  'js/qailulah-data.js': '451dff780b41',
  'js/qcf-data.js': '049dcc613eab',
  'js/qcf-verses.js': 'fb83e3953c38',
  'js/qcf.js': '6fc193296118',
  'js/quotes.js': 'e60a419885d6',
  'js/quran-data.js': 'b3b90a719c4c',
  'js/radio.js': 'b3d9342511e5',
  'js/ramadan-data.js': '78cfc9f979ec',
  'js/ramadan.js': '3cce280be2ed',
  'js/safar-data.js': 'd27538a3d99b',
  'js/sahw-data.js': 'b2f63de453b7',
  'js/store.js': '41e28b9ff94d',
  'js/tajweed.js': '7c13053a8fb2',
  'js/timers.js': '88804a9db8a5',
  'js/today.js': 'f8176e9fe185',
  'js/ui.js': '67d7301a1217',
  'js/views/account.js': '839bfac4af07',
  'js/views/adhkar.js': 'fc6905d8a927',
  'js/views/audio.js': '9e0bb535c75c',
  'js/views/baqarah.js': '14979f4e9ae7',
  'js/views/breathe.js': 'ab7219552848',
  'js/views/calc.js': '1a82fd6bd4a9',
  'js/views/calendar.js': '9fb1574d1266',
  'js/views/clock.js': '383a21709c57',
  'js/views/convert.js': 'b96981dc080d',
  'js/views/counter.js': 'a27197845478',
  'js/views/datecalc.js': '4611970cff21',
  'js/views/day.js': '2e67691b8658',
  'js/views/debts.js': '39cbf94e2ea3',
  'js/views/home.js': 'fde023ec54bf',
  'js/views/khatma.js': '8f4f5d6ea6e3',
  'js/views/khuff.js': 'f2dacd7a7db0',
  'js/views/notebook.js': 'cd949d55471b',
  'js/views/pager.js': '0e3cbcba3f1a',
  'js/views/pomodoro.js': 'b6068f1f20d3',
  'js/views/prayers.js': '749299a93a22',
  'js/views/radio.js': '866da8fcbb94',
  'js/views/ramadan.js': '6cae19e3989d',
  'js/views/rawatib.js': 'ce2390f47d16',
  'js/views/safar.js': 'cdaaecec5fd2',
  'js/views/search.js': '93ef3541cb28',
  'js/views/settings.js': '6661cb47c021',
  'js/views/subs.js': 'fb8451be6a37',
  'js/views/surah.js': 'a17161c28b38',
  'js/views/timecalc.js': '6f364ebd16b2',
  'js/views/tip.js': 'd84522b452a5',
  'js/views/tools.js': '94c1f3798f72',
  'js/views/worship.js': '054f63bcc085',
  'js/views/zakat.js': 'c527681608e8',
  'js/wird-data.js': 'dad06be7ef99',
  'js/zakat-data.js': '8f340a3360a6',
  'js/zakat.js': '83f745776264',
};
// </files>

// The release's own box, named by its content, so two releases never share one.
const CACHE = `adhkar-${VERSION}-${print(Object.values(FILES).join(''))}`;
const COLOURS = 'qcf4-fonts'; // the mushaf's colour fonts, from quran.com (js/qcf.js), kept across releases
const INDEX = 'index.html';
// What the app opens and works without, so a slow connection brings it after the rest: the fonts to choose from in the
// settings, the mushaf's page fonts (until they come its verses show in the Hafs font) and the largest icons. Any other
// file, and any new one, is needed: a release is not used before it is here. scripts/check.mjs looks after this list.
const LATER = /^fonts\/(?:qcf2\/|(?:cairo|vazirmatn|lateef|scheherazade|markazi|noto-kufi|noto-naskh|kufam|el-messiri|readex)-|plex-\w+-[67]00|ruqaa-(?:latin|arabic-400))|^icons\/(?:icon-512|icon-maskable-512|apple-touch-icon)\.png$/;
const BASE = new URL('./', self.location).href;

function print(text) {
  let x = 5381;
  for (let i = 0; i < text.length; i++) x = (Math.imul(x, 33) ^ text.charCodeAt(i)) >>> 0;
  return x.toString(36);
}

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

// A request that gives up when nothing comes, however long the whole takes: a slow connection is let finish, and one
// that has stopped, or lets a few bytes through now and then, is cut. Side by side, a file may wait for its turn while
// the others come: `among` counts what they all bring.
const LEAST = 4096; // bytes in each `ms`
let moved = 0;
async function get(url, ms, options = {}, among = false) {
  const stop = new AbortController();
  let mine = 0;
  let before = 0;
  const timer = setInterval(() => {
    const now = among ? moved : mine;
    if (now - before < LEAST) stop.abort();
    before = now;
  }, ms);
  if (among) before = moved;
  try {
    const res = await fetch(url, { ...options, signal: stop.signal });
    const parts = [];
    const from = res.body?.getReader();
    for (let part; from && !(part = await from.read()).done; ) {
      parts.push(part.value);
      mine += part.value.length;
      moved += part.value.length;
    }
    return { ok: res.ok, status: res.status, body: await new Blob(parts).arrayBuffer(), type: res.headers.get('content-type') || '' };
  } finally {
    clearInterval(timer);
  }
}

async function genuine(file, body) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', body));
  return [...d.slice(0, 6)].map((b) => b.toString(16).padStart(2, '0')).join('') === FILES[file];
}

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', ttf: 'font/ttf', webmanifest: 'application/manifest+json' };
const answer = (file, body) => new Response(body, { headers: { 'content-type': TYPES[file.split('.').pop()] || 'application/octet-stream' } });

const FILE_LIST = Object.keys(FILES);
const boxesBut = async () => Promise.all((await caches.keys()).filter((k) => k !== CACHE && (k.startsWith('adhkar-') || k === 'qcf2-fonts')).map((k) => caches.open(k)));
const held = async (box) => new Set((await box.keys()).map((r) => r.url.slice(BASE.length).split('?')[0]));

// A file as this release has it, from another release's box: true when it was there.
async function copied(cache, file, boxes) {
  for (const box of boxes) {
    const old = await box.match(file, { ignoreSearch: true, ignoreVary: true });
    const body = await old?.arrayBuffer().catch(() => null); // a copy that can no longer be read is fetched again
    if (body && (await genuine(file, body))) {
      await cache.put(file, answer(file, body));
      return true;
    }
  }
  return false;
}
// The same, from what the browser itself has kept of the page's own requests. Nothing is asked of the network.
async function stored(file) {
  const res = await get(file, 30000, { cache: 'only-if-cached', mode: 'same-origin' }, true).catch(() => null);
  return res?.ok && (await genuine(file, res.body)) ? res.body : null;
}

// One file from the site into the box: { body, kept }, `kept` false when the device has no room for it.
// Two that ask for the same file at once get the one download.
const coming = new Map();
function bring(file, turns = 1, enough = () => false) {
  if (!coming.has(file)) coming.set(file, download(file, turns, enough).finally(() => coming.delete(file)));
  return coming.get(file);
}
async function download(file, turns, enough) {
  let body = await stored(file);
  for (let turn = 0; !body; turn++) {
    try {
      // The print in the address, so no copy on the way (the browser's, GitHub's) can be an older one.
      const res = await get(`${file}?v=${FILES[file]}${turn ? `-${turn}` : ''}`, 30000, { cache: 'reload' }, true);
      if (!res.ok || !(await genuine(file, res.body))) throw new Error(`${file}: ${res.status}`);
      body = res.body;
    } catch (e) {
      if (enough() || turn >= turns - 1) throw e;
      await wait(700 * (turn + 1));
    }
  }
  const kept = await caches.open(CACHE).then((c) => c.put(file, answer(file, body))).then(() => true, () => false);
  return { body, kept };
}

// The files into the box, `lanes` at a time, those of `first` before the others. What came stays, so a download cut
// short goes on from there. It ends early when nothing comes any more (no connection, a public network's sign-in
// page), when the device is full, or when `over` says so. Returns those that are not here.
async function fill(files, lanes, first = [], over = () => false) {
  const cache = await caches.open(CACHE);
  const boxes = await boxesBut();
  const here = await held(cache);
  const queue = files.filter((f) => !here.has(f));
  const missing = [];
  let failed = 0; // one after the other
  let full = false;
  const enough = () => full || failed >= lanes * 3 || over();
  const next = () => {
    const f = first.find((x) => queue.includes(x)) || queue[0];
    if (f) queue.splice(queue.indexOf(f), 1);
    return f;
  };
  await Promise.all(
    Array.from({ length: lanes }, async () => {
      for (let f; !enough() && (f = next()); ) {
        try {
          if (await copied(cache, f, boxes)) continue;
          const { kept } = await bring(f, 3, () => ++failed && enough());
          if (kept) failed = 0;
          else full = true;
          if (kept) continue;
        } catch {}
        missing.push(f);
      }
    })
  );
  return [...missing, ...queue];
}

// A release is taken whole or not at all: if a needed file did not come, the one on the device stays, and the next try
// fetches only what is missing. Needed too is every file the release before has: an update takes nothing away.
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const had = new Set();
      for (const box of await boxesBut()) for (const f of await held(box)) had.add(f);
      const needed = FILE_LIST.filter((f) => !LATER.test(f) || had.has(f));
      const missing = await fill(needed, 6);
      if (missing.length) throw new Error(`not complete: ${missing.join(', ')}`);
      // Of the others, those the page has shown already.
      const cache = await caches.open(CACHE);
      for (const f of FILE_LIST) {
        const body = LATER.test(f) && !had.has(f) && (await stored(f));
        if (body) await cache.put(f, answer(f, body)).catch(() => {});
      }
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // What the release before went on fetching while this one was coming.
      const cache = await caches.open(CACHE);
      const boxes = await boxesBut();
      const here = await held(cache);
      for (const f of FILE_LIST) if (!here.has(f)) await copied(cache, f, boxes).catch(() => {});
      for (const key of await caches.keys()) if ((key.startsWith('adhkar-') && key !== CACHE) || key === 'qcf2-fonts') await caches.delete(key);
      await self.clients.claim();
    })()
  );
});

// The rest of the files, one download for whoever asks (two windows, the settings): those of the fonts in use first.
// It leaves the connection to the page (two at a time), and stops for a new release that is ready to take over.
let first = [];
let rest = null;
const bringRest = () => (rest ||= fill([...FILE_LIST].sort((a, b) => LATER.test(a) - LATER.test(b)), 2, first, () => !!self.registration.waiting).finally(() => (rest = null)));

// The files of the font families a page names: css/app.css has them, and qcf2-p<n> is a page of the mushaf (js/qcf.js).
async function fontFiles(families) {
  const css = await (await (await caches.open(CACHE)).match('css/app.css'))?.text();
  const faces = [...(css || '').matchAll(/@font-face\s*\{\s*font-family:\s*'([^']+)';\s*src:\s*url\('\.\.\/([^']+)'/g)];
  return families.flatMap((name) => (/^qcf2-p\d+$/.test(name) ? [`fonts/qcf2/${name.slice(5)}.woff2`] : faces.filter((f) => f[1] === name).map((f) => f[2])));
}

// The app asks how much of it is on the device: { kept, total, opens, busy }, `opens` when all it needs to open is.
// With `repair` the rest is fetched, and the answer comes within seconds; while `busy` it asks again, so it knows how
// far that is, and the browser does not end a worker still at work.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'go') return event.waitUntil(self.skipWaiting()); // js/push.js: this release is whole and still waiting
  if (event.data?.type !== 'offline') return;
  const { repair, fonts = [] } = event.data;
  event.waitUntil(
    (async () => {
      const count = async () => {
        const here = await held(await caches.open(CACHE));
        const gone = FILE_LIST.filter((f) => !here.has(f));
        return { kept: FILE_LIST.length - gone.length, total: FILE_LIST.length, opens: gone.every((f) => LATER.test(f)) };
      };
      let now = await count();
      if (now.kept < now.total && repair) {
        first.unshift(...(await fontFiles(fonts)).filter((f) => !first.includes(f)));
        const work = bringRest();
        event.waitUntil(Promise.race([work, wait(240000)]));
        await Promise.race([work, wait(4000)]);
        now = await count();
      }
      event.ports[0]?.postMessage({ ...now, busy: !!rest });
    })()
  );
});

// Shown only when nothing of the app is left on the device and there is no connection.
const nothing = () =>
  new Response(
    `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>مواقيت</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:14px;text-align:center;padding:24px;box-sizing:border-box;font:17px/1.8 system-ui;background:#f4f3ee;color:#22332e"><b style="font-size:21px">لا يوجد اتصال</b><span>يحتاج التطبيق إلى الإنترنت مرة واحدة ليُحفظ على جهازك، ثم يعمل بدونه.</span><button onclick="location.reload()" style="font:inherit;font-weight:700;border:0;border-radius:16px;padding:12px;background:#2f6b5c;color:#fff">إعادة المحاولة</button></body></html>`,
    { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } }
  );

// The app's own files come from the device: all of them from the same release, so the app never
// runs half old and half new (a new release arrives whole, as a new service worker).
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.hostname === 'verses.quran.foundation' && url.pathname.startsWith('/fonts/quran/')) return event.respondWith(colourFont(request));
  if (!url.href.startsWith(BASE)) return;
  const path = url.href.slice(BASE.length).split(/[?#]/)[0];
  const file = request.mode === 'navigate' && !FILES[path] ? (path === '' ? INDEX : '') : path;
  if (!FILES[file]) return; // not a file of the app: the network's business
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const saved = await cache.match(file);
      if (saved) return saved;
      if (LATER.test(file)) return laterFile(event, cache, file);
      // Removed by the system: fetched again, and kept when it is this release's own.
      try {
        const res = await get(`${file}?v=${FILES[file]}`, 15000);
        if (!res.ok) throw new Error(String(res.status));
        if (await genuine(file, res.body)) event.waitUntil(cache.put(file, answer(file, res.body.slice(0))));
        return answer(file, res.body);
      } catch {
        return (await caches.match(file, { ignoreSearch: true, ignoreVary: true })) || (request.mode === 'navigate' ? nothing() : Response.error());
      }
    })()
  );
});

// A file that may not have come yet: only as this release has it, for a page font of another would draw other words.
// A page of the mushaf is not waited for long (its verses show in their text instead), but it goes on into the box.
async function laterFile(event, cache, file) {
  try {
    if (await copied(cache, file, await boxesBut())) return (await cache.match(file)) || Response.error();
    const work = bring(file);
    event.waitUntil(work.catch(() => {}));
    const { body } = await (file.startsWith('fonts/qcf2/') ? Promise.race([work, wait(15000).then(() => Promise.reject(new Error('slow')))]) : work);
    return answer(file, body);
  } catch {
    return Response.error();
  }
}

// A colour font of the mushaf: from the device, else from quran.com, and not waited for long (the
// verse shows in the plain font meanwhile).
async function colourFont(request) {
  const cache = await caches.open(COLOURS);
  const saved = await cache.match(request, { ignoreVary: true });
  if (saved) return saved;
  try {
    const res = await get(request.url, 12000, { mode: 'cors', credentials: 'omit' });
    // A font file starts with «wOF2»; anything else is not one.
    if (!res.ok || String.fromCharCode(...new Uint8Array(res.body, 0, 4)) !== 'wOF2') return Response.error();
    await cache.put(request.url, answer('font.woff2', res.body.slice(0)));
    return answer('font.woff2', res.body);
  } catch {
    return Response.error();
  }
}
