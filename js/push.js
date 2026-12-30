// The service worker keeps the app on the device (opens instantly, works offline) and
// installs new releases; plus two checks for the iPhone home-screen install hint.

import { busy, FONTS, QURAN_FONTS } from './ui.js';
import { state } from './store.js';

export const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const isStandalone = () =>
  window.navigator.standalone === true || !!window.matchMedia?.('(display-mode: standalone)').matches;

let registration;
export let renewed = false; // a new release has taken over, and the page is about to be loaded again
export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return Promise.resolve(null);
  if (!registration) {
    // A new release takes over the page while it is open: reload once so the new
    // files show now rather than on the next launch. Not on the very first install.
    let controlled = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!controlled) return void (controlled = true); // the first install takes over quietly
      if (renewed) return;
      renewed = true;
      reloadWhenFree();
    });
    start();
  }
  return registration;
}

const PAUSES = [5, 20, 60, 180]; // seconds before a download cut short is taken up again
let tries = 0;
let again = 0;

function start() {
  clearTimeout(again);
  registration = navigator.serviceWorker.register('sw.js').then(
    (reg) => {
      if (!reg) return null;
      watch(reg);
      reg.addEventListener('updatefound', () => watch(reg));
      return reg;
    },
    () => null
  );
  registration.then((reg) => reg || retry());
}

// A download that ended without all the files (the connection was cut, or the site was still changing) is
// started again after a while; the files that came are kept, so it goes on from there.
function watch(reg) {
  if (reg.waiting) takeOver(reg.waiting); // whole already, but not in use yet
  const worker = reg.installing;
  if (!worker || worker.seen) return;
  worker.seen = true;
  let whole = false;
  worker.addEventListener('statechange', () => {
    if (worker.state === 'installed') {
      whole = true;
      takeOver(worker);
    }
    if (whole) tries = 0;
    else if (worker.state === 'redundant') retry();
  });
}
// A release that is whole asks to take over once, and the browser may leave it waiting when the one in
// use was busy at that moment (saving the colour fonts): it is asked again until it does.
let asked = null; // the release being asked
function takeOver(worker) {
  if (asked === worker) return;
  asked = worker;
  let turns = 40;
  const ask = () => {
    if (worker.state !== 'installed' || !turns--) return void (asked === worker && (asked = null));
    worker.postMessage({ type: 'go' });
    setTimeout(ask, 3000);
  };
  setTimeout(ask, 3000);
}
function retry() {
  if (tries >= PAUSES.length) return; // the next opening, or the connection coming back, tries again
  clearTimeout(again);
  again = setTimeout(checkForUpdate, PAUSES[tries++] * 1000);
}

// Not while something is being written (a note, a debt, a subscription): after it.
function reloadWhenFree() {
  if (busy()) return void setTimeout(reloadWhenFree, 1000);
  location.reload();
}

// Asks the server for a newer release; an iPhone home-screen app can stay open for days.
export function checkForUpdate() {
  registerServiceWorker().then((reg) => {
    // A first download that was cut short leaves no worker behind: it is started again.
    if (!reg || (!reg.active && !reg.installing && !reg.waiting)) return 'serviceWorker' in navigator && start();
    return reg.update().then(() => watch(reg), () => {});
  });
}

// The font families chosen in the settings, and those this page has shown: their files come first (sw.js).
function fontsInUse() {
  const s = state.settings;
  const chosen = [FONTS[s.fontText], FONTS[s.fontUi], FONTS[s.fontTsb], QURAN_FONTS[s.fontQuran]?.[1]].map((f) => f?.match(/^'([^']+)'/)?.[1]);
  const shown = [...(document.fonts || [])].filter((f) => f.status !== 'unloaded').map((f) => f.family.replace(/["']/g, ''));
  return [...new Set([...chosen, ...shown].filter(Boolean))];
}

// How much of the app is on the device: { kept, total, opens } (`opens`: all it needs to open without a connection), or
// null when it cannot be known (no service worker, or the first download is not over). With `repair`, what is missing is
// fetched first, to its end or until no more comes; `onStep` is told how far it is.
export async function offlineFiles(repair = false, onStep) {
  const reg = await Promise.race([registerServiceWorker(), new Promise((ok) => setTimeout(ok, 5000))]);
  const worker = reg?.active;
  if (!worker) return null;
  const ask = () =>
    new Promise((ok) => {
      const line = new MessageChannel();
      const timer = setTimeout(() => ok(null), repair ? 30000 : 5000);
      line.port1.onmessage = (e) => {
        clearTimeout(timer);
        ok(e.data);
      };
      worker.postMessage({ type: 'offline', repair, fonts: repair ? fontsInUse() : [] }, [line.port2]);
    });
  let last = null;
  for (let silent = 0; silent < 3; ) {
    const now = await ask();
    if (!repair || (now && !now.busy)) return now;
    if (now) onStep?.((last = now));
    silent = now ? 0 : silent + 1; // a worker the system has ended starts again with the next question
  }
  return last;
}
