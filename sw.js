// Service worker: keeps the app on the device so it opens instantly and offline, and opens
// the app at the right screen when a reminder is tapped.

const VERSION = 'v145'; // raise on every release (with APP_VERSION in js/config.js) so phones fetch the new files

// Every file of the app with the start of its SHA-256, written by `node scripts/offline.mjs` (the
// deployment runs it too). The print names the file's content: what a phone already has is not fetched
// again, and what comes damaged, old, or from a public network's sign-in page is never kept.
// <files>
const FILES = {
  'index.html': '8c141b101bc2',
  'manifest.webmanifest': 'd3dc3d15f1e6',
  'privacy.html': 'c531792e39e9',
  'css/app.css': '013061be7c1f',
  'fonts/amiri-bold.woff2': 'e0bbd3153015',
  'fonts/amiri-regular.woff2': '92c7723d893c',
  'fonts/cairo-arabic.woff2': '748022f50c42',
  'fonts/cairo-latin.woff2': '82c13cbd1352',
  'fonts/calligraphy.woff2': 'cda458c899b9',
  'fonts/el-messiri-400.woff2': '1132f86f15bd',
  'fonts/el-messiri-700.woff2': 'c4e333be8a1c',
  'fonts/kufam-400.woff2': '3d340d83695b',
  'fonts/kufam-700.woff2': '32338050edfd',
  'fonts/lateef-arabic-400.woff2': '37556c8b09bc',
  'fonts/lateef-arabic-700.woff2': '85fb15b03e50',
  'fonts/lateef-latin-400.woff2': '2a4752592455',
  'fonts/lateef-latin-700.woff2': 'cd365d7b2e89',
  'fonts/markazi-text-400.woff2': 'a1d8b43e8881',
  'fonts/markazi-text-700.woff2': '43f5b89a2712',
  'fonts/noto-kufi-arabic-400.woff2': 'd287128ffedd',
  'fonts/noto-kufi-arabic-700.woff2': 'c964525ff0ef',
  'fonts/noto-naskh-400.woff2': '9cc2d2e90f7b',
  'fonts/noto-naskh-700.woff2': 'd2d8e6b15524',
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
  'fonts/ruqaa-arabic-400.woff2': '721a946be0d0',
  'fonts/ruqaa-arabic-700.woff2': '4b6eae8574f2',
  'fonts/ruqaa-latin-400.woff2': '76fa53c03565',
  'fonts/ruqaa-latin-700.woff2': 'da291d8fd9d3',
  'fonts/scheherazade-new-400.woff2': '667b988ea3f6',
  'fonts/scheherazade-new-700.woff2': '1418369ec004',
  'fonts/tajawal-arabic-200.woff2': '3f3204106adc',
  'fonts/tajawal-arabic-300.woff2': '83e5971f8162',
  'fonts/tajawal-arabic-400.woff2': '6c9081fd00db',
  'fonts/tajawal-arabic-500.woff2': '52d638093aee',
  'fonts/tajawal-arabic-700.woff2': 'c3a304e4c137',
  'fonts/tajawal-arabic-800.woff2': '5fa525682b48',
  'fonts/tajawal-arabic-900.woff2': '4d7f3fca4a75',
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
  'icons/fluent/alert.svg': 'bf04beb3ac63',
  'icons/fluent/beach.svg': 'ebf4b5b57e87',
  'icons/fluent/beads.svg': '69136b80739c',
  'icons/fluent/book_open.svg': 'c77c32d35d55',
  'icons/fluent/book_star.svg': '8c9cd5b956cb',
  'icons/fluent/breath.svg': '48be93870eec',
  'icons/fluent/calendar.svg': 'baf82fa0d478',
  'icons/fluent/calendar_data_bar.svg': '12a1dae1cc70',
  'icons/fluent/checkmark_circle.svg': 'c09068d0a97c',
  'icons/fluent/clock.svg': '1299577f5ad2',
  'icons/fluent/clock_alarm.svg': '4cf6f4f2da49',
  'icons/fluent/coin_multiple.svg': 'f7f364221e65',
  'icons/fluent/headphones.svg': '6e022c28db0e',
  'icons/fluent/heart.svg': '7ee9f316ac02',
  'icons/fluent/home.svg': '3e447e3baeaf',
  'icons/fluent/khuff.svg': '0c132673c3da',
  'icons/fluent/lantern.svg': '6e50a806e030',
  'icons/fluent/lightbulb_filament.svg': 'e738b76db62a',
  'icons/fluent/mic.svg': 'cb213a019df8',
  'icons/fluent/notebook.svg': '517952f34277',
  'icons/fluent/number_symbol_square.svg': 'c467447f16fa',
  'icons/fluent/person_heart.svg': 'a459afa9231f',
  'icons/fluent/plane.svg': '5c9bb2a0e5cd',
  'icons/fluent/ribbon_star.svg': 'e0e27b99058d',
  'icons/fluent/settings.svg': '6a3d610ce145',
  'icons/fluent/shield_checkmark.svg': '167f2569f31d',
  'icons/fluent/sport.svg': '998508712eca',
  'icons/fluent/toolbox.svg': 'd6301e20ba22',
  'icons/fluent/warning.svg': 'cf901816220c',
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
  'icons/meteo/wind.svg': 'c947c5c87b56',
  'js/adhkar-data.js': '61e78f4a5595',
  'js/app.js': 'c4e705f26e35',
  'js/audio-data.js': '5d1b45884d68',
  'js/away.js': 'd9364f3a9d10',
  'js/cities.js': 'afc6a52be69a',
  'js/clean.js': 'de9749dc2d33',
  'js/config.js': 'c80b6e5c951d',
  'js/daily-data.js': '32128dd6ef5b',
  'js/dates.js': 'f08bcfba8fae',
  'js/ends.js': '765c0721d695',
  'js/google.js': '6eb88f569ea3',
  'js/icons-fluent.js': 'cbdd94ccdc09',
  'js/icons.js': 'a9a887d4cba6',
  'js/khatma.js': '70ab0c3983c7',
  'js/khuff-data.js': '08e5feb992a1',
  'js/khuff.js': 'dd57d3b11bd3',
  'js/menu.js': '0023129984cb',
  'js/mushaf-data.js': '1d496d4a7c10',
  'js/nahy-data.js': '60336df3f108',
  'js/notify.js': '79fa31d88ec3',
  'js/occasions.js': '38bb03fcf1a0',
  'js/order.js': '26ca9e266132',
  'js/prayer.js': '5b4fcfdc82d7',
  'js/push.js': '957075de7f31',
  'js/qailulah-data.js': '6bd569a1c08c',
  'js/qcf-data.js': '049dcc613eab',
  'js/qcf-verses.js': 'fb83e3953c38',
  'js/qcf.js': '6fc193296118',
  'js/quotes.js': '2008896eaba4',
  'js/quran-data.js': '1b583fcd39e3',
  'js/radio.js': 'cf3a3d95cc01',
  'js/ramadan-data.js': 'adec42a748a6',
  'js/ramadan.js': '549ff22f3811',
  'js/safar-data.js': 'a8ed1ba04665',
  'js/sahw-data.js': 'f4b88c84f844',
  'js/store.js': '04e4c7658933',
  'js/tajweed.js': 'ce088338be86',
  'js/timers.js': '6fe4ae1ab676',
  'js/today.js': 'c7368c91d1ab',
  'js/ui.js': '694670a8b393',
  'js/views/account.js': '1b49b12e25bf',
  'js/views/adhkar.js': '5cdbd0d0ee5d',
  'js/views/audio.js': '9e0bb535c75c',
  'js/views/baqarah.js': '484b689c26c0',
  'js/views/breathe.js': 'ca9ef271f793',
  'js/views/calc.js': '79f4dae1f1cd',
  'js/views/calendar.js': 'c3471703d4c8',
  'js/views/clock.js': 'fe2ac2bad4c0',
  'js/views/convert.js': '8e0fc16387d4',
  'js/views/counter.js': 'ad63cf0e1a32',
  'js/views/datecalc.js': '11d83673ddb9',
  'js/views/debts.js': 'd445f751442d',
  'js/views/home.js': '11d5898e12f6',
  'js/views/khatma.js': '376d60de01d2',
  'js/views/khuff.js': '4372cfe76e21',
  'js/views/notebook.js': 'b58ca600ed86',
  'js/views/pager.js': '7c3b18b87329',
  'js/views/pomodoro.js': 'c9bb040aa8ad',
  'js/views/prayers.js': 'db1d95d7865e',
  'js/views/radio.js': 'ec6b04241c3e',
  'js/views/ramadan.js': '57fee18f8f45',
  'js/views/rawatib.js': '52f817ac64ea',
  'js/views/safar.js': '22551b218b36',
  'js/views/search.js': 'f3cb3753eeef',
  'js/views/settings.js': '1829e72bc3db',
  'js/views/subs.js': 'e41009bdcddf',
  'js/views/surah.js': '0b7d07f05084',
  'js/views/timecalc.js': 'aa1e519e2ef2',
  'js/views/tip.js': '0bb37be2e0fe',
  'js/views/tools.js': 'fad41dc60cbe',
  'js/views/worship.js': '5e7264cb62cd',
  'js/views/zakat.js': 'd41f3f2cbff1',
  'js/wird-data.js': 'aa3cb9dd4a9a',
  'js/zakat-data.js': 'ffaf64a4cdd0',
  'js/zakat.js': 'd4f20c9886e9',
};
// </files>
// The app opens without these (it loads them on their own and copes when they are missing: a
// content blocker may keep one away).
const OPTIONAL = ['js/away.js'];

// The release's own box, named by its content, so two releases never share one.
const CACHE = `adhkar-${VERSION}-${print(Object.values(FILES).join(''))}`;
const COLOURS = 'qcf4-fonts'; // the mushaf's colour fonts, from quran.com (js/qcf.js), kept across releases
const INDEX = 'index.html';
const BASE = new URL('./', self.location).href;

function print(text) {
  let x = 5381;
  for (let i = 0; i < text.length; i++) x = (Math.imul(x, 33) ^ text.charCodeAt(i)) >>> 0;
  return x.toString(36);
}

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

// A request that gives up: on a weak network the browser would hold it for minutes.
async function get(url, ms, options = {}) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), ms);
  try {
    const res = await fetch(url, { ...options, signal: stop.signal });
    // The whole of it within the time, not its beginning only.
    const body = await res.arrayBuffer();
    return { ok: res.ok, status: res.status, body, type: res.headers.get('content-type') || '' };
  } finally {
    clearTimeout(timer);
  }
}

async function genuine(file, body) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', body));
  return [...d.slice(0, 6)].map((b) => b.toString(16).padStart(2, '0')).join('') === FILES[file];
}

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', ttf: 'font/ttf', webmanifest: 'application/manifest+json' };
const answer = (file, body) => new Response(body, { headers: { 'content-type': TYPES[file.split('.').pop()] || 'application/octet-stream' } });

// One file into the release's box: from an older box when it has the same one, else from the site.
async function keep(cache, file, boxes) {
  if (await cache.match(file)) return;
  for (const box of boxes) {
    const old = await box.match(file, { ignoreSearch: true, ignoreVary: true });
    const body = old && (await old.arrayBuffer());
    if (body && (await genuine(file, body))) return void (await cache.put(file, answer(file, body)));
  }
  for (let turn = 0; ; turn++) {
    try {
      // The print in the address, so no copy on the way (the browser's, GitHub's) can be an older one.
      const res = await get(`${file}?v=${FILES[file]}${turn ? `-${turn}` : ''}`, 30000, { cache: 'reload' });
      if (!res.ok || !(await genuine(file, res.body))) throw new Error(`${file}: ${res.status}`);
      return void (await cache.put(file, answer(file, res.body)));
    } catch (e) {
      if (turn === 2) throw e;
      await wait(700 * (turn + 1));
    }
  }
}

// All the files, a few at a time. What came stays, so a download cut short goes on from there.
async function fill() {
  const cache = await caches.open(CACHE);
  const others = (await caches.keys()).filter((k) => k !== CACHE && (k.startsWith('adhkar-') || k === 'qcf2-fonts'));
  const boxes = await Promise.all(others.map((k) => caches.open(k)));
  const queue = Object.keys(FILES);
  const missing = [];
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let f = queue.shift(); f; f = queue.shift()) {
        try {
          await keep(cache, f, boxes);
        } catch {
          missing.push(f);
        }
      }
    })
  );
  return missing;
}

// A release is taken whole or not at all: if a needed file did not come, the one on the device
// stays, and the next try fetches only what is missing.
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const missing = (await fill()).filter((f) => !OPTIONAL.includes(f));
      if (missing.length) throw new Error(`not complete: ${missing.join(', ')}`);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if ((key.startsWith('adhkar-') && key !== CACHE) || key === 'qcf2-fonts') await caches.delete(key);
      await self.clients.claim();
    })()
  );
});

// The app asks how much of it is on the device, and has what the system removed fetched again.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'go') return event.waitUntil(self.skipWaiting()); // js/push.js: this release is whole and still waiting
  if (event.data?.type !== 'offline') return;
  event.waitUntil(
    (async () => {
      const files = Object.keys(FILES);
      const count = async () => {
        const cache = await caches.open(CACHE);
        return (await Promise.all(files.map((f) => cache.match(f)))).filter(Boolean).length;
      };
      let kept = await count();
      if (kept < files.length && event.data.repair) {
        await fill();
        kept = await count();
      }
      event.ports[0]?.postMessage({ kept, total: files.length });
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

// A reminder sent by the push server while the app is closed (js/away.js, push/worker.js).
self.addEventListener('push', (event) => {
  let d = {};
  try {
    d = event.data ? event.data.json() : {};
  } catch (e) {
    d = { body: event.data?.text() };
  }
  event.waitUntil(
    self.registration.showNotification(d.title || 'مواقيت', {
      body: d.body || '',
      tag: d.tag || undefined,
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      lang: 'ar',
      dir: 'rtl',
      data: { url: d.url || '#/home' },
    })
  );
});

// A tapped reminder brings the app forward at its screen.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const to = String(event.notification.data?.url || '');
  const url = /^#\/[\w/-]*$/.test(to) ? to : '#/home'; // a screen of the app, nothing else
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = all[0];
      if (open) {
        await open.focus();
        return open.navigate ? open.navigate(new URL('./' + url, self.registration.scope).href).catch(() => {}) : null;
      }
      return self.clients.openWindow('./' + url);
    })()
  );
});
