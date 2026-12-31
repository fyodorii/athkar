// Settings: location, calculation, display and backup.

import { CITIES, nearestCity } from '../cities.js';
import { googleAccount } from '../google.js';
import { APP_NAME, APP_VERSION, DESIGNER } from '../config.js';
import { clockText, counted, hijriText, num } from '../dates.js';
import { icon } from '../icons.js';
import { METHODS, PRAYER_NAMES } from '../prayer.js';
import { exportData, importData, save, state } from '../store.js';
import { keepTajweed, qcfHtml, qcfOn, tajweedKept, tajweedOn } from '../qcf.js';
import { checkForUpdate, offlineFiles } from '../push.js';
import { QCF_SAMPLE, QCF_SAMPLE_SHORT } from '../qcf-verses.js';
import { legend as tajweedLegend } from '../tajweed.js';
import { PRAYERS, today } from '../today.js';
import { anyTimerRunning, keepAwake } from '../timers.js';
import { $, ACCENTS, confirmSheet, copyText, esc, FONT_NAMES, FONTS, haptic, norm, openSheet, pageHeader, QURAN_COLORS, QURAN_FONTS, QURAN_WEIGHTS, TEXT_COLORS, toast, toggle, WEIGHTS } from '../ui.js';

// A row whose icon sits on a coloured tile, as in the phone's own settings.
const tile = (ic, tone) => `<span class="row-icon tile t-${tone}">${icon(ic, 18)}</span>`;
const row = (href, ic, tone, label, value = '') =>
  `<a class="row" href="${href}">${tile(ic, tone)}<span class="row-label">${label}</span>${value ? `<span class="row-value">${value}</span>` : ''}${icon('chevron', 18, 'muted')}</a>`;
const iconName = (id) => (APP_ICONS.some((x) => x[0] === id) ? id : 'emerald');

// ---- Main list ----

export function render(view) {
  const s = state.settings;
  view.innerHTML = `
    ${pageHeader('الإعدادات', { back: '#/home' })}
    <a class="set-hero" href="#/settings/location">
      <img src="icons/alt/${iconName(s.appIcon)}.png" alt="" width="58" height="58">
      <span><b>${APP_NAME}</b><small>${icon('pin', 14)} ${esc(s.location.name)} · تقويم أم القرى</small></span>
      ${icon('chevron', 18, 'muted')}
    </a>
    <div class="group set">
      <h4>الصلاة</h4>
      ${row('#/settings/location', 'pin', 'red', 'الموقع', esc(s.location.name))}
      ${row('#/settings/method', 'sun', 'amber', 'الحساب والتعديل', 'أم القرى')}
      ${row('#/settings/notify', 'clock', 'indigo', 'الإقامة', 'بعد الأذان')}
      <div class="row">${tile('calendar', 'teal')}<span class="row-label">التاريخ الهجري<small>${hijriText(today().day, s.hijriAdjust)}</small></span>
        <div class="stepper" data-hijri><button data-d="-1" aria-label="يوم قبل">−</button><b>${num(s.hijriAdjust > 0 ? '+' + s.hijriAdjust : s.hijriAdjust)}</b><button data-d="1" aria-label="يوم بعد">+</button></div></div>
    </div>
    <div class="group set">
      <h4>المظهر</h4>
      <div class="row">${tile('palette', 'violet')}<span class="row-label">الوضع</span>
        <div class="seg-mini" data-theme>
          ${[['auto', 'تلقائي'], ['light', 'فاتح'], ['dark', 'داكن']].map(([v, l]) => `<button class="${s.theme === v ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}
        </div></div>
      ${row('#/settings/fonts', 'type', 'green', 'الخطوط والألوان', `<i class="set-dot" style="--c:${ACCENTS.find((a) => a[0] === s.accent)?.[2] || ACCENTS[0][2]}"></i>${esc(FONT_NAMES[s.fontText] || '')}`)}
      ${row('#/settings/icon', 'stars', 'gold', 'أيقونة التطبيق', APP_ICONS.find((x) => x[0] === iconName(s.appIcon))[1])}
      <div class="row">${tile('layers', 'gray')}<span class="row-label">تصميم مسطّح<small>بلا زجاج سائل</small></span>${toggle('flat', s.flat, 'تصميم مسطّح')}</div>
      <div class="row">${tile('digits', 'blue')}<span class="row-label">الأرقام</span>
        <div class="seg-mini" data-digits>
          ${[['arab', '١٢٣'], ['latn', '123']].map(([v, l]) => `<button data-raw class="${s.digits === v ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}
        </div></div>
      <div class="row">${tile('clock', 'indigo')}<span class="row-label">نظام ٢٤ ساعة</span>${toggle('clock24', s.clock24, 'نظام ٢٤ ساعة')}</div>
    </div>
    <div class="group set">
      <h4>الرئيسية والأدوات</h4>
      ${row('#/settings/order', 'grid', 'teal', 'الترتيب والتخصيص<small>الرئيسية والأدوات والقائمة الجانبية</small>')}
      <div class="row">${tile('clock', 'gray')}<span class="row-label">ساعة أعلى الرئيسية</span>${toggle('topClock', s.topClock, 'ساعة أعلى الرئيسية')}</div>
    </div>
    <div class="group set">
      <h4>السبحة والعدّاد</h4>
      <button class="row" data-tasbeeh>${tile('beads', 'green')}<span class="row-label">إعدادات السبحة<small>الذكر والهدف والألوان وتنبيه الأعداد</small></span>${icon('chevron', 18, 'muted')}</button>
      <button class="row" data-counter>${tile('hash', 'blue')}<span class="row-label">إعدادات العدّاد<small>الاهتزاز والتنبيه والخط وشكل الصفحات</small></span>${icon('chevron', 18, 'muted')}</button>
      <div class="row">${tile('vibrate', 'red')}<span class="row-label">الاهتزاز<small>${s.haptics ? 'عند العدّ والتسجيل وتنبيه الأعداد' : 'متوقف في كل التطبيق'}</small></span>${toggle('haptics', s.haptics, 'الاهتزاز')}</div>
      <div class="row">${tile('sun', 'amber')}<span class="row-label">إبقاء الشاشة مضاءة<small>والتطبيق مفتوح</small></span>${toggle('awake', s.awake, 'إبقاء الشاشة مضاءة')}</div>
      <p class="hint">على الآيفون يُحَسّ الاهتزاز بعد تفعيل «اللمس الاهتزازي للنظام» في إعدادات الجهاز ← الأصوات واللمس.</p>
    </div>
    <div class="group set">
      <h4>بياناتك</h4>
      <div class="row" data-offline>${tile('wifiOff', 'teal')}<span class="row-label">العمل دون إنترنت<small data-offline-state>جارٍ الفحص…</small></span><button class="btn ghost sm" data-offline-get hidden>حفظ</button></div>
      ${row('#/settings/account', 'cloud', 'blue', 'حساب Google', googleAccount().email ? esc(googleAccount().email) : 'الحفظ في Drive')}
      <button class="row" data-export>${tile('download', 'green')}<span class="row-label">نسخة احتياطية</span><span class="row-value">تصدير</span></button>
      <label class="row">${tile('upload', 'gray')}<span class="row-label">استعادة نسخة</span><span class="row-value">استيراد</span><input type="file" accept="application/json,.json" hidden data-import></label>
      <p class="hint">بياناتك محفوظة على جهازك. ادخل بحساب Google لتُحفظ في حسابك، أو صدّر نسخة إلى ملفاتك أو iCloud بين حين وآخر.</p>
    </div>
    <div class="group about">
      <img src="icons/alt/${iconName(s.appIcon)}.png" alt="" width="72" height="72">
      <b>${APP_NAME}</b>
      <p>«ألا بذكر الله تطمئن القلوب»</p>
      <button class="btn primary" data-share-app>${icon('share', 20)} شارك التطبيق</button>
      <p class="credit">تصميم التطبيق <b>${DESIGNER}</b></p>
      <small>الإصدار ${num(APP_VERSION)}</small>
    </div>`;

  const onChange = (e) => {
    const t = e.target;
    if (t.name === 'clock24') s.clock24 = t.checked;
    if (t.name === 'haptics') s.haptics = t.checked;
    if (t.name === 'haptics' && s.haptics) haptic(30, true); // a buzz to feel it on
    if (t.name === 'flat') s.flat = t.checked;
    if (t.name === 'topClock') s.topClock = t.checked;
    if (t.name === 'awake') {
      s.awake = t.checked;
      if (s.awake || !anyTimerRunning()) keepAwake(s.awake);
      if (s.awake && !navigator.wakeLock) toast('هذا الجهاز لا يدعم إبقاء الشاشة مضاءة (يحتاج iOS 16.4 أو أحدث)');
    }
    if (t.matches('[data-import]')) {
      const file = t.files[0];
      t.value = ''; // the same file can be chosen again
      if (file) importBackup(file, view);
      return;
    }
    save();
    if (t.name === 'haptics') render(view);
  };
  const again = () => {
    const y = window.scrollY;
    save();
    render(view);
    window.scrollTo(0, y);
  };
  const onClick = (e) => {
    const dg = e.target.closest('[data-digits] [data-v]');
    if (dg) return ((s.digits = dg.dataset.v), again());
    const th = e.target.closest('[data-theme] [data-v]');
    if (th) return ((s.theme = th.dataset.v), again());
    const hd = e.target.closest('[data-hijri] [data-d]');
    if (hd) return ((s.hijriAdjust = Math.max(-2, Math.min(2, s.hijriAdjust + Number(hd.dataset.d)))), again());
    if (e.target.closest('[data-offline-get]')) return void offlineShow(view, true);
    if (e.target.closest('[data-tasbeeh]')) import('./adhkar.js').then((m) => m.tasbeehSettings());
    if (e.target.closest('[data-counter]')) import('./counter.js').then((m) => m.counterSettings());
    if (e.target.closest('[data-export]')) exportBackup();
    if (e.target.closest('[data-share-app]')) shareApp();
  };
  view.onchange = onChange;
  view.onclick = onClick;
  offlineShow(view);
  return {
    destroy() {
      view.onchange = view.onclick = null;
    },
  };
}

// The app as a card to pass on: what it holds, its link, and the share sheet of the phone.
export function shareApp() {
  const url = `${location.origin}${location.pathname}`;
  const text = `تطبيق «${APP_NAME}» 🌙\nمواقيت الصلاة والأذكار، السبحة، متابعة العبادات، الختمة والسنن الرواتب — بلا إعلانات، ويعمل دون إنترنت.\n«من دلّ على خير فله مثل أجر فاعله»`;
  openSheet(
    `<div class="share-card">
       <img src="icons/alt/emerald.png" alt="" width="84" height="84">
       <b>${APP_NAME}</b>
       <p>مواقيت الصلاة والأذكار، السبحة، متابعة العبادات، الختمة والسنن الرواتب</p>
       <ul><li>${icon('check', 16)} بلا إعلانات</li><li>${icon('check', 16)} يعمل دون إنترنت</li><li>${icon('check', 16)} بياناتك على جهازك</li></ul>
       <span class="share-url">${esc(url.replace(/^https?:\/\//, ''))}</span>
       <small>تصميم ${DESIGNER}</small>
     </div>
     <p class="hint center">«من دلّ على خير فله مثل أجر فاعله» — رواه مسلم</p>
     <div class="sheet-actions">
       <button class="btn primary" data-go>${icon('share', 20)} مشاركة</button>
       <button class="btn ghost" data-copy>${icon('copy', 20)} نسخ الرابط</button>
     </div>`,
    (el, close) =>
      el.addEventListener('click', async (e) => {
        if (e.target.closest('[data-copy]')) return copyText(`${text}\n${url}`);
        if (!e.target.closest('[data-go]')) return;
        if (navigator.share) {
          try {
            await navigator.share({ title: APP_NAME, text, url });
            close();
          } catch (err) {
            if (err.name !== 'AbortError') copyText(`${text}\n${url}`);
          }
        } else copyText(`${text}\n${url}`);
      }),
    { title: 'شارك التطبيق' }
  );
}

// Replaces the app's data with a backup file, once the user has said so.
async function importBackup(file, view) {
  if (!(await confirmSheet('يحلّ ما في الملف محلّ بيانات هذا الجهاز؟', { ok: 'استعد', danger: false }))) return;
  try {
    await importData(await file.text());
    toast(`${icon('check', 18)} استُعيدت بياناتك`);
    render(view);
  } catch (err) {
    toast(err.constructor === Error ? err.message : 'الملف ليس نسخة احتياطية سليمة');
  }
}

async function exportBackup() {
  let text;
  try {
    text = await exportData();
  } catch (e) {
    return toast(e.message);
  }
  const name = `adhkar-backup-${today().key}.json`;
  const file = new File([text], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    // An iPhone shares only straight after a tap: when reading the pictures took longer than that, one more is asked for.
    for (const again of [false, true]) {
      if (again && !(await confirmSheet('ملف النسخة الاحتياطية جاهز.', { ok: 'احفظه', danger: false }))) return;
      try {
        return await navigator.share({ files: [file], title: 'نسخة احتياطية — مواقيت' });
      } catch (e) {
        if (e.name === 'AbortError') return;
        if (e.name !== 'NotAllowedError' || !state.notebook.some((n) => n.pic)) break;
      }
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// «العمل دون إنترنت»: how much of the app and of the mushaf's colours is on the device, and fetching the rest.
async function offlineShow(view, get = false) {
  const at = () => $('[data-offline]', view);
  const say = (text, button) => {
    const row = at();
    if (!row) return;
    $('[data-offline-state]', row).textContent = text;
    $('[data-offline-get]', row).hidden = !button;
  };
  const colours = qcfOn() && tajweedOn();
  if (get) {
    if (navigator.onLine === false) return toast('لا يوجد اتصال الآن؛ أعد المحاولة عند الاتصال');
    say('جارٍ الحفظ…');
    checkForUpdate();
  }
  const part = (f) => `${num(f.kept)} من ${counted(f.total, 'ملف', 'ملفين', 'ملفات', 'ملفاً')}`;
  const files = await offlineFiles(get, (f) => say(`جارٍ الحفظ… ${part(f)}`));
  const tj = colours ? await (get ? keepTajweed((d, t) => say(`ألوان التجويد… ${num(d)} من ${num(t)}`)) : tajweedKept()) : null;
  if (!at()) return;
  if (!files) return say('لم يُحفظ التطبيق على جهازك بعد؛ أبقه مفتوحاً قليلاً وأنت متصل', true);
  if (files.kept < files.total) return say(`${files.opens ? 'يفتح دون إنترنت؛ وبقيت خطوط وأيقونات: ' : ''}حُفظ ${part(files)}`, true);
  if (tj && tj.kept < tj.total) return say('التطبيق محفوظ كله؛ بقيت ألوان التجويد', true);
  say('محفوظ كله على جهازك. الإذاعة والصوتيات وحساب Google وحدها تحتاج اتصالاً');
}

export function renderLocation(view) {
  const s = state.settings;
  let q = '';
  const draw = () => {
    const list = CITIES.filter((c) => norm(c.name).includes(q) || norm(c.country).includes(q));
    $('[data-cities]', view).innerHTML = list
      .map(
        (c) => `<button class="row city ${s.location.name === c.name ? 'on' : ''}" data-city="${CITIES.indexOf(c)}">
          <span class="row-label">${esc(c.name)}<small>${esc(c.country)}</small></span>${s.location.name === c.name ? icon('check', 20) : ''}</button>`
      )
      .join('') || '<p class="hint center">ليست في القائمة. اختر أقرب مدينة إليك، أو «تحديد موقعي تلقائياً».</p>';
  };
  view.innerHTML = `
    ${pageHeader('الموقع', { back: '#/settings' })}
    <div class="group">
      <div class="loc-now">${icon('pin', 22)}<div><b>${esc(s.location.name)}</b><small>${num(s.location.lat.toFixed(3))}، ${num(s.location.lng.toFixed(3))}</small></div></div>
      <button class="btn primary wide" data-gps>${icon('locate', 20)} تحديد موقعي تلقائياً</button>
      <p class="hint">الموقع يُستعمل لحساب المواقيت على جهازك. وإن لم تكن قرب مدينة في القائمة أُرسلت إحداثياتك إلى خدمة BigDataCloud لمعرفة اسم مكانك.</p>
    </div>
    <label class="search">${icon('search', 18)}<input type="search" placeholder="ابحث عن مدينة" data-q></label>
    <div class="group list" data-cities></div>`;
  draw();

  const pick = (loc) => {
    s.location = loc;
    save();
  };

  view.oninput = (e) => {
    if (!e.target.matches('[data-q]')) return;
    q = norm(e.target.value.trim()); // «جده»، «ابها»، «مكه» too
    draw();
  };
  view.onclick = (e) => {
    const c = e.target.closest('[data-city]');
    if (c) {
      const city = CITIES[Number(c.dataset.city)];
      pick({ name: city.name, lat: city.lat, lng: city.lng, tz: city.tz, source: 'city' });
      toast(`${icon('check', 18)} ${esc(city.name)}`);
      location.replace('#/home');
      return;
    }
    if (e.target.closest('[data-gps]')) locate(pick);
  };
  return {
    destroy() {
      view.oninput = view.onclick = null;
    },
  };
}

function locate(pick) {
  if (!navigator.geolocation) return toast('تحديد الموقع غير متاح في هذا المتصفح');
  toast('جارٍ تحديد موقعك…');
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const lat = Number(pos.coords.latitude.toFixed(4));
      const lng = Number(pos.coords.longitude.toFixed(4));
      const near = nearestCity(lat, lng);
      let name = near.km < 35 ? near.city.name : '';
      if (!name) {
        try {
          const res = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=ar`,
            { signal: AbortSignal.timeout?.(8000) } // the place is known; its name is not worth a long wait
          );
          const d = await res.json();
          name = d.city || d.locality || d.principalSubdivision || '';
        } catch (e) {
          // Offline, or too slow: fall back to a generic name.
        }
      }
      // The device's own zone, since this is where the phone is now.
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || null;
      pick({ name: name || 'موقعي الحالي', lat, lng, tz, source: 'gps' });
      toast(`${icon('check', 18)} ${esc(name || 'موقعك الحالي')}`);
      // Home, unless another page was opened while the phone was finding the place.
      if (location.hash === '#/settings/location') location.replace('#/home');
    },
    (err) => {
      toast(err.code === 1 ? 'لم يُسمح بالوصول إلى الموقع. فعّله من الإعدادات ← الخصوصية ← خدمات الموقع ← Safari' : 'تعذّر تحديد الموقع، اختر مدينتك من القائمة');
    },
    { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 }
  );
}

// ---- Calculation method ----

// What each manual correction moves, now that the five prayers themselves are not listed.
const EDIT_NOTE = {
  fajr: 'ونهاية الليل',
  sunrise: 'والضحى بعده',
  dhuhr: 'ووقت النهي قبله',
  asr: 'ووقت النهي بعده',
  maghrib: 'والعشاء معه',
};

// «الحساب والتعديل»: the times follow the Umm al-Qura calendar; a few minutes' correction each
// brings them to the local mosque.
export function renderMethod(view) {
  const s = state.settings;
  const m = METHODS.umm_al_qura;
  const draw = () => {
    const t = today().times;
    const at = (k) => clockText(t[k].hours, s.clock24);
    view.innerHTML = `
      ${pageHeader('الحساب والتعديل', { back: '#/settings' })}
      <section class="card calc-card">
        <div class="calc-head"><span>${icon('sun', 24)}</span><div><b>${esc(m.name)}</b><small>المعتمد في المملكة العربية السعودية</small></div></div>
        <ul class="calc-rules">
          <li><b>الفجر</b><span>انخفاض الشمس ${num(m.fajr)}° تحت الأفق</span></li>
          <li><b>الظهر</b><span>زوال الشمس عن وسط السماء</span></li>
          <li><b>العصر</b><span>مصير ظل الشيء مثله</span></li>
          <li><b>المغرب</b><span>غروب قرص الشمس</span></li>
          <li><b>العشاء</b><span>${num(m.ishaMinutes)} دقيقة بعد المغرب، و${num(m.ramadanIshaMinutes)} في رمضان</span></li>
        </ul>
        <p class="hint">تُحسب على جهازك من موقع الشمس في ${esc(s.location.name)}، وتُقرَّب إلى الدقيقة كما في التقويم: وقت الصلاة لا يُعرض قبل دخوله، والشروق لا يُعرض بعد طلوعه.</p>
      </section>
      <div class="group">
        <h4>تعديل يدوي بالدقائق</h4>
        ${['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
          .map(
            (k) => `<div class="row"><span class="row-label">${PRAYER_NAMES[k]}<small>${at(k)}${EDIT_NOTE[k] ? ` · ${EDIT_NOTE[k]}` : ''}</small></span>
              <div class="stepper" data-off="${k}"><button data-d="-1" aria-label="دقيقة قبل">−</button><b>${num(s.offsets[k] > 0 ? '+' + s.offsets[k] : s.offsets[k] || 0)}</b><button data-d="1" aria-label="دقيقة بعد">+</button></div></div>`
          )
          .join('')}
        ${Object.values(s.offsets).some(Boolean) ? `<button class="btn ghost wide" data-zero>${icon('reset', 18)} إلغاء التعديل</button>` : ''}
        <p class="hint">استعمله ليطابق التطبيق تقويم مسجدك. والعشاء تتبع تعديل المغرب، وتتبع الصلواتِ أوقاتُ الضحى ومنتصف الليل والثلث الأخير وأوقات النهي.</p>
      </div>`;
  };
  draw();
  view.onclick = (e) => {
    const o = e.target.closest('[data-off] [data-d]');
    if (o) {
      const k = o.closest('[data-off]').dataset.off;
      s.offsets[k] = Math.max(-30, Math.min(30, (s.offsets[k] || 0) + Number(o.dataset.d)));
    }
    if (e.target.closest('[data-zero]')) for (const k of Object.keys(s.offsets)) s.offsets[k] = 0;
    if (o || e.target.closest('[data-zero]')) {
      save();
      const y = window.scrollY;
      draw();
      window.scrollTo(0, y);
    }
  };
  return { destroy: () => (view.onclick = null) };
}

export const APP_ICONS = [
  ['emerald', 'زمردي', 'محراب ذهبي على أخضر'],
  ['night', 'ليلي', 'محراب ذهبي في سماء الليل'],
  ['parchment', 'عاجي', 'محراب أخضر على ورق المصحف'],
];

// The home-screen icon. iOS takes it when the app is added to the home screen, so a new
// choice shows after adding it again from Safari (the link carries the choice).
export function renderIcon(view) {
  const s = state.settings;
  const draw = () => {
    const link = `${location.origin}${location.pathname}?icon=${s.appIcon}`;
    view.innerHTML = `
      ${pageHeader('أيقونة التطبيق', { back: '#/settings', sub: 'اختر أيقونة جديدة للتطبيق' })}
      <div class="icon-grid three">
        ${APP_ICONS.map(([id, name, sub]) => `<button class="icon-pick ${s.appIcon === id ? 'on' : ''}" data-icon="${id}"><img src="icons/alt/${id}.png?v=5" alt="" width="96" height="96"><span>${name}</span><small>${sub}</small>${s.appIcon === id ? `<i>${icon('check', 14)}</i>` : ''}</button>`).join('')}
      </div>
      <div class="group">
        <h4>كيف تظهر الأيقونة الجديدة؟</h4>
        <p class="hint">آبل تأخذ أيقونة تطبيقات الويب عند إضافتها إلى الشاشة الرئيسية فقط، فلا تتغير وحدها بعد ذلك.</p>
        <ol class="steps" style="list-style-type:${s.digits === 'latn' ? 'decimal' : 'arabic-indic'}">
          <li>اختر الأيقونة أعلاه، ثم اضغط «نسخ رابط التطبيق بهذه الأيقونة».</li>
          <li>افتح الرابط في <b>Safari</b> ← زر المشاركة ← <b>إضافة إلى الشاشة الرئيسية</b>.</li>
          <li>انقل بياناتك إلى النسخة الجديدة: من <b>الإعدادات ← بياناتك</b> صدّر «نسخة احتياطية» في القديمة، ثم افتحها من «استعادة نسخة» في الجديدة، ثم احذف القديمة.</li>
        </ol>
        <button class="btn primary wide" data-icon-link="${esc(link)}">${icon('copy', 20)} نسخ رابط التطبيق بهذه الأيقونة</button>
      </div>`;
  };
  draw();
  view.onclick = (e) => {
    const b = e.target.closest('[data-icon]');
    if (b) {
      s.appIcon = b.dataset.icon;
      save();
      const l = document.querySelector('link[rel=apple-touch-icon]');
      if (l) l.href = `icons/alt/${s.appIcon}.png?v=5`; // ?v= as in index.html: a new address so iOS fetches the icon afresh
      return draw();
    }
    const c = e.target.closest('[data-icon-link]');
    if (c) copyText(c.dataset.iconLink);
  };
  return { destroy: () => (view.onclick = null) };
}

// ---- Fonts and colours ----
// Four tabs: the app (its colour, the interface font, the headings), the adhkar, the verses and the
// tasbeeh; each shows a live sample at its head.

let fontTab = 'app';
const restyle = () => window.dispatchEvent(new Event('app:theme'));

export function renderFonts(view, tab) {
  if (tab) fontTab = tab;
  const s = state.settings;
  const T = state.tasbeeh;
  // Each size: its value, bounds and step, and how it reads.
  const SIZES = {
    head: { get: () => s.headScale || 1, set: (v) => (s.headScale = v), min: 0.8, max: 1.3, step: 0.02, pct: true },
    text: { get: () => s.textScale || 1, set: (v) => (s.textScale = v), min: 0.85, max: 1.6, step: 0.05, pct: true },
    ayah: { get: () => s.ayahScale || 1, set: (v) => (s.ayahScale = v), min: 0.8, max: 1.6, step: 0.05, pct: true },
    tsb: { get: () => T.fontSize || 40, set: (v) => (T.fontSize = v), min: 22, max: 110, step: 2 },
  };
  const shown = (k) => (SIZES[k].pct ? `${num(Math.round(SIZES[k].get() * 100))}٪` : num(SIZES[k].get()));
  const head = (title, value = '') => `<div class="f-head"><h4>${title}</h4><span>${value}</span></div>`;
  const fonts = (key) => `
    <div class="f-grid" data-font="${key}">
      ${Object.keys(FONTS)
        .map((v) => `<button class="${s[key] === v ? 'on' : ''}" data-v="${v}"><small>${FONT_NAMES[v]}</small>${s[key] === v ? `<i>${icon('check', 14)}</i>` : ''}<b style="font-family:${FONTS[v]}">أبجد هوز · ${num(123)}</b></button>`)
        .join('')}
    </div>`;
  const weights = (key, fontKey) => `
    <div class="chips scroll" data-weight="${key}">
      ${WEIGHTS.map(([w, l]) => `<button class="chip-opt ${s[key] === w ? 'on' : ''}" data-v="${w}" style="font-family:${FONTS[s[fontKey]]};font-weight:${w}">${l}</button>`).join('')}
    </div>`;
  const sizer = (k) => `
    <div class="f-size">
      <button class="icon-btn ghost" data-size="${k}" data-d="-1" aria-label="أصغر">${icon('minus', 22)}</button>
      <input type="range" min="${SIZES[k].min}" max="${SIZES[k].max}" step="${SIZES[k].step}" value="${SIZES[k].get()}" data-size-range="${k}" aria-label="الحجم">
      <button class="icon-btn ghost" data-size="${k}" data-d="1" aria-label="أكبر">${icon('plus', 22)}</button>
    </div>`;
  const swatches = (name, map, cur) => `
    <div class="q-colors" data-swatch="${name}">
      ${Object.entries(map)
        .map(([v, [label, light, dark]]) => `<button class="${cur === v ? 'on' : ''} ${light ? '' : 'auto'}" data-v="${v}" style="--c1:${light || 'var(--ink)'};--c2:${dark || 'var(--ink)'}" aria-label="${label}" title="${label}">${cur === v ? icon('check', 16) : ''}</button>`)
        .join('')}
    </div>`;
  const sample = (k) =>
    ({
      app: `<div class="fx-prev app"><b>مواقيت الصلاة</b><p>نص الواجهة بخط ${FONT_NAMES[s.fontUi]}، وهذا لون التطبيق.</p><span class="fx-btn">${icon('check', 16)} زر</span></div>`,
      adhkar: `<div class="fx-prev"><p class="dhikr-text" style="--scale:${s.textScale || 1}">سبحان الله وبحمده، سبحان الله العظيم</p></div>`,
      quran: `<div class="fx-prev quran"><p class="dhikr-text hafs ${qcfOn() ? 'qcf' : ''}">﴿${qcfOn() ? qcfHtml(QCF_SAMPLE) : 'ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِينَ'}﴾</p></div>`,
      tsb: `<div class="fx-prev fx-tsb"><p class="tsb-sample" style="font-size:${Math.min(56, T.fontSize || 40)}px">سبحان الله وبحمده</p></div>`,
    })[k];
  const panes = {
    app: () => `
      <div class="group fonts">
        ${head('لون التطبيق', esc(ACCENTS.find((a) => a[0] === s.accent)?.[1] || ''))}
        <div class="accent-pick named" data-accent-pick>
          ${ACCENTS.map(([id, name, c]) => `<button class="${s.accent === id ? 'on' : ''}" data-v="${id}" style="--c:${c}"><i>${s.accent === id ? icon('check', 18) : ''}</i><small>${name}</small></button>`).join('')}
        </div>
      </div>
      <div class="group fonts">${head('خط الواجهة', FONT_NAMES[s.fontUi])}${fonts('fontUi')}${head('وزن الخط', WEIGHTS.find((w) => w[0] === s.uiWeight)?.[1] || '')}${weights('uiWeight', 'fontUi')}</div>
      <div class="group fonts">${head('حجم العناوين', `<span data-size-out="head">${shown('head')}</span>`)}${sizer('head')}</div>`,
    adhkar: () => `
      <div class="group fonts">${head('حجم الخط', `<span data-size-out="text">${shown('text')}</span>`)}${sizer('text')}
        ${head('لون الخط', (TEXT_COLORS[s.textColor] || TEXT_COLORS.auto)[0])}${swatches('textColor', TEXT_COLORS, s.textColor || 'auto')}</div>
      <div class="group fonts">${head('نوع الخط', FONT_NAMES[s.fontText])}${fonts('fontText')}${head('وزن الخط', WEIGHTS.find((w) => w[0] === s.textWeight)?.[1] || '')}${weights('textWeight', 'fontText')}</div>`,
    quran: () => `
      <div class="group fonts">${head('حجم الخط', `<span data-size-out="ayah">${shown('ayah')}</span>`)}${sizer('ayah')}
        <p class="hint">${icon('zoomIn', 16)} وفي صفحات الأذكار والسور: باعد بين إصبعين على النص للتكبير، وقرّبهما للتصغير.</p>
        ${head('لون الآيات', (QURAN_COLORS[s.quranColor] || QURAN_COLORS.blue)[0])}${swatches('quranColor', QURAN_COLORS, s.quranColor || 'blue')}${
          qcfOn() && tajweedOn() ? '<p class="hint">ألوان التجويد مفعّلة، فتبقى الآيات الكاملة بألوان المصحف. أوقفها أدناه ليعمّها هذا اللون.</p>' : ''
        }</div>
      <div class="group fonts">${head('نوع الخط', (QURAN_FONTS[s.fontQuran || 'qcf'] || QURAN_FONTS.qcf)[0])}
        <div class="f-grid q-grid" data-qfont>
          ${Object.entries(QURAN_FONTS).map(([v, [name, fam]]) => `<button class="${(s.fontQuran || 'qcf') === v ? 'on' : ''}" data-v="${v}"><small>${name}</small>${(s.fontQuran || 'qcf') === v ? `<i>${icon('check', 14)}</i>` : ''}${v === 'qcf' ? `<b class="qcf">${qcfHtml(QCF_SAMPLE_SHORT, false)}</b>` : `<b style="font-family:${fam}">ٱلۡحَمۡدُ لِلَّهِ</b>`}</button>`).join('')}
        </div>
        ${
          qcfOn()
            ? `<p class="hint">${icon('info', 16)} خط المصحف كما طبعه مجمع الملك فهد: لكل صفحة من المصحف خطها، فلا يتغير وزنه. وما ليس آيات كاملة من المصحف يبقى بخط حفص.</p>`
            : `${head('وزن الخط', QURAN_WEIGHTS.find((w) => w[0] === (s.quranWeight || 400))?.[1] || '')}
        <div class="chips scroll" data-qweight>${QURAN_WEIGHTS.map(([w, l]) => `<button class="chip-opt ${(s.quranWeight || 400) === w ? 'on' : ''}" data-v="${w}">${l}</button>`).join('')}</div>`
        }
      </div>
      <div class="group">
        <div class="row">${tile('palette', 'green')}<span class="row-label">ألوان التجويد<small>${qcfOn() ? 'في آيات الأذكار وسورتي السجدة والملك' : 'في سورتي السجدة والملك، ومع «مصحف المجمع» في كل الآيات'}</small></span>${toggle('msTajweed', s.msTajweed !== false, 'ألوان التجويد')}</div>
        ${
          s.msTajweed !== false
            ? `<div class="tj-in-set">${tajweedLegend()}</div>
               <div class="row tj-keep" data-tj-keep>
                 ${tile('download', 'indigo')}
                 <span class="row-label">حفظها للعمل دون إنترنت<small data-tj-state>جارٍ الفحص…</small></span>
                 <button class="btn ghost sm" data-tj-get hidden>حفظ</button>
               </div>`
            : ''
        }
      </div>`,
    tsb: () => `
      <div class="group fonts">${head('حجم الخط', `<span data-size-out="tsb">${shown('tsb')}</span>`)}${sizer('tsb')}</div>
      <div class="group fonts">${head('نوع الخط', FONT_NAMES[s.fontTsb])}${fonts('fontTsb')}${head('وزن الخط', WEIGHTS.find((w) => w[0] === s.tsbWeight)?.[1] || '')}${weights('tsbWeight', 'fontTsb')}</div>
      <p class="hint center">وألوان السبحة وهدفها في «إعدادات السبحة».</p>`,
  };
  const TABS = [['app', 'التطبيق'], ['adhkar', 'الأذكار'], ['quran', 'الآيات'], ['tsb', 'السبحة']];
  const draw = () => {
    view.innerHTML = `
      ${pageHeader('الخطوط والألوان', { back: '#/settings' })}
      <div class="fx-tabs" role="tablist">${TABS.map(([k, l]) => `<button role="tab" aria-selected="${fontTab === k}" class="${fontTab === k ? 'on' : ''}" data-pane="${k}">${l}</button>`).join('')}</div>
      <div class="fx-sample" data-sample>${sample(fontTab)}</div>
      ${panes[fontTab]()}`;
    fitSamples();
  };
  // Each font's sample on one line, smaller where a wide font would be cut at the card's edges
  // (again once the fonts have loaded, since their widths change then).
  const fitSamples = () => {
    for (const b of view.querySelectorAll('.f-grid b')) {
      b.style.fontSize = '';
      let size = parseFloat(getComputedStyle(b).fontSize);
      while (b.scrollWidth > b.clientWidth + 1 && size > 12) b.style.fontSize = `${(size -= 1)}px`;
    }
  };
  const onFonts = () => view.isConnected && fitSamples();
  document.fonts?.addEventListener?.('loadingdone', onFonts);
  document.fonts?.ready?.then(onFonts);

  // «حفظها للعمل دون إنترنت»: how many of the colour fonts are on the device, and fetching the rest.
  let keeping = false;
  const pages = (n) => counted(n, 'صفحة واحدة', 'صفحتان', 'صفحات', 'صفحة');
  const tjState = (text, button) => {
    const row = $('[data-tj-keep]', view);
    if (!row) return;
    $('[data-tj-state]', row).textContent = text;
    const b = $('[data-tj-get]', row);
    b.hidden = !button;
    b.disabled = keeping;
    if (button) b.textContent = button;
  };
  const tjShow = async () => {
    if (!$('[data-tj-keep]', view) || keeping) return;
    const { kept, total } = await tajweedKept();
    if (!view.isConnected) return;
    if (kept >= total) tjState(`محفوظة كلها (${pages(total)}) · تعمل دون إنترنت`, '');
    else if (!kept) tjState(`لم تُحفظ بعد (${pages(total)} من quran.com)`, 'حفظ');
    else tjState(`حُفظ ${num(kept)} من ${pages(total)}`, 'إكمال');
  };
  const tjGet = async () => {
    keeping = true;
    tjState('جارٍ الحفظ…', 'حفظ');
    const { kept, total } = await keepTajweed((d, t) => view.isConnected && tjState(`جارٍ الحفظ… ${num(d)} من ${num(t)}`, 'حفظ'));
    keeping = false;
    if (!view.isConnected) return;
    if (kept >= total) toast(`${icon('check', 18)} حُفظت ألوان التجويد`);
    else toast('تعذّر حفظ بعضها؛ تحقّق من الاتصال وأعد المحاولة', 'long');
    tjShow();
  };

  // A tab as it opens: the weight in use in sight, in the middle of its row.
  const open = () => {
    draw();
    tjShow();
    for (const line of view.querySelectorAll('.chips.scroll')) {
      const [on, box] = [$('.on', line)?.getBoundingClientRect(), line.getBoundingClientRect()];
      if (on) line.scrollLeft += on.left + on.width / 2 - box.left - box.width / 2;
    }
  };
  open();
  // A redraw that keeps the page where it was (and its row of weights where it was scrolled).
  const redraw = () => {
    const y = window.scrollY;
    const x = $('.chips.scroll', view)?.scrollLeft;
    draw();
    tjShow();
    window.scrollTo(0, y);
    const line = $('.chips.scroll', view);
    if (line && x) line.scrollLeft = x;
  };
  const setSize = (k, v) => {
    const z = SIZES[k];
    const round = z.pct ? 100 : 1;
    z.set(Math.round(Math.max(z.min, Math.min(z.max, v)) * round) / round);
    save();
    restyle();
    $(`[data-size-out="${k}"]`, view).textContent = shown(k);
    $(`[data-size-range="${k}"]`, view).value = z.get();
    $('[data-sample]', view).innerHTML = sample(fontTab);
  };
  view.onclick = (e) => {
    if (e.target.closest('[data-tj-get]')) return void tjGet();
    const tb = e.target.closest('[data-pane]');
    if (tb) {
      fontTab = tb.dataset.pane;
      return open();
    }
    const ac = e.target.closest('[data-accent-pick] [data-v]');
    if (ac) s.accent = ac.dataset.v;
    const sw = e.target.closest('[data-swatch] [data-v]');
    if (sw) s[sw.closest('[data-swatch]').dataset.swatch] = sw.dataset.v;
    const qw = e.target.closest('[data-qweight] [data-v]');
    if (qw) s.quranWeight = Number(qw.dataset.v);
    const qf = e.target.closest('[data-qfont] [data-v]');
    if (qf) s.fontQuran = qf.dataset.v;
    const f = e.target.closest('[data-font] [data-v]');
    if (f) s[f.closest('[data-font]').dataset.font] = f.dataset.v;
    const w = e.target.closest('[data-weight] [data-v]');
    if (w) s[w.closest('[data-weight]').dataset.weight] = Number(w.dataset.v);
    if (ac || sw || qw || qf || f || w) {
      save();
      restyle();
      return redraw();
    }
    const z = e.target.closest('[data-size]');
    if (z) setSize(z.dataset.size, SIZES[z.dataset.size].get() + Number(z.dataset.d) * SIZES[z.dataset.size].step);
  };
  view.oninput = (e) => {
    if (e.target.matches('[data-size-range]')) setSize(e.target.dataset.sizeRange, Number(e.target.value));
  };
  view.onchange = (e) => {
    if (e.target.name !== 'msTajweed') return;
    s.msTajweed = e.target.checked;
    save();
    redraw();
  };
  return {
    destroy: () => {
      view.onclick = view.oninput = view.onchange = null;
      document.fonts?.removeEventListener?.('loadingdone', onFonts);
    },
  };
}

// ---- The iqama ----

// «الإقامة»: the minutes between each adhan and its iqama, shown on the home screen after the adhan.
export function renderNotify(view) {
  const s = state.settings;
  const draw = () => {
    view.innerHTML = `
      ${pageHeader('الإقامة', { back: '#/settings' })}
      <div class="group">
        <h4>الإقامة بعد الأذان بالدقائق</h4>
        ${PRAYERS.map(
          (k) => `<div class="row"><span class="row-label">${PRAYER_NAMES[k]}</span>
            <div class="stepper" data-iqama="${k}"><button data-d="-1" aria-label="${PRAYER_NAMES[k]}: دقيقة أقل">−</button><b>${num(s.iqama[k])}</b><button data-d="1" aria-label="${PRAYER_NAMES[k]}: دقيقة أكثر">+</button></div></div>`
        ).join('')}
        <p class="hint">تظهر في الرئيسية بعد الأذان: «مضى على الأذان… الإقامة بعد…». اجعلها صفراً لإخفائها.</p>
      </div>`;
  };
  draw();
  view.onclick = (e) => {
    const q = e.target.closest('[data-iqama] [data-d]');
    if (!q) return;
    const k = q.closest('[data-iqama]').dataset.iqama;
    s.iqama[k] = Math.max(0, Math.min(60, s.iqama[k] + Number(q.dataset.d)));
    save();
    const y = window.scrollY;
    draw();
    window.scrollTo(0, y);
  };
  return { destroy: () => (view.onclick = null) };
}

// «الترتيب والتخصيص»: three tabs (the home's sections, its shortcuts, the tools). Each item
// is dragged by its handle to a new place, or hidden with the eye and shown again from below.
let orderTab = 'sections';

export async function renderOrder(view) {
  const [{ QUICK, SECTIONS }, { TOOLS }, { ordered }, { MENU }] = await Promise.all([import('./home.js'), import('./tools.js'), import('../order.js'), import('../menu.js')]);
  if (location.hash !== '#/settings/order') return; // the user left while it loaded
  const LISTS = { sections: ['الأقسام', SECTIONS], home: ['الاختصارات', QUICK], tools: ['الأدوات', TOOLS], menu: ['القائمة', MENU] };
  const s = state.settings;
  const conf = (k) => (s.order ??= {})[k] ??= { list: [], hidden: [] };
  const iconOf = (k, x) => (k === 'tools' ? x[3] : x[2]);
  const draw = () => {
    const k = orderTab;
    const all = ordered(k, LISTS[k][1], true);
    const hidden = conf(k).hidden;
    const shown = all.filter((x) => !hidden.includes(x[0]));
    const off = all.filter((x) => hidden.includes(x[0]));
    view.innerHTML = `
      ${pageHeader('الترتيب والتخصيص', { back: '#/settings' })}
      <div class="fx-tabs" role="tablist">${Object.entries(LISTS)
        .map(([id, [title, list]]) => `<button role="tab" aria-selected="${id === k}" class="${id === k ? 'on' : ''}" data-pane="${id}">${title}<small>${num(ordered(id, list).length)}</small></button>`)
        .join('')}</div>
      ${k === 'menu' ? `<p class="hint ord-hint">${icon('f-settings', 16)} «الإعدادات» تبقى دائماً في آخر القائمة.</p>` : ''}
      <p class="hint ord-hint">${icon('grip', 16)} اسحب من المقبض لتغيير الترتيب، و${icon('eye', 16)} للإخفاء.</p>
      <div class="group ord-list" data-list>
        ${shown
          .map(
            (x) => `<div class="ord" data-href="${esc(x[0])}">
              <button class="ord-grip" data-grip aria-label="اسحب لتغيير الترتيب">${icon('grip', 20)}</button>
              <span class="ord-ic">${icon(iconOf(k, x), 22)}</span><b>${esc(x[1])}</b>
              <button class="ord-move" data-mv="-1" aria-label="لأعلى">${icon('up', 16)}</button>
              <button class="ord-eye" data-hide="${esc(x[0])}" aria-label="إخفاء">${icon('eye', 20)}</button>
            </div>`
          )
          .join('') || '<p class="hint center">كل العناصر مخفية</p>'}
      </div>
      ${
        off.length
          ? `<h3 class="section-title small">${icon('eyeOff', 16)} مخفية · ${num(off.length)}</h3>
        <div class="group ord-list off">
          ${off.map((x) => `<div class="ord"><span class="ord-ic">${icon(iconOf(k, x), 22)}</span><b>${esc(x[1])}</b><button class="btn ghost sm" data-show="${esc(x[0])}">${icon('plus', 16)} إظهار</button></div>`).join('')}
        </div>`
          : ''
      }
      <button class="btn ghost wide" data-reset-order>${icon('reset', 18)} الترتيب الأصلي لـ«${LISTS[k][0]}»</button>`;
  };
  draw();
  // The order on the page, the hidden ones after it, kept as the saved order.
  const commit = () => {
    const c = conf(orderTab);
    const now = [...view.querySelectorAll('[data-list] [data-href]')].map((el) => el.dataset.href);
    c.list = [...now, ...ordered(orderTab, LISTS[orderTab][1], true).map((x) => x[0]).filter((h) => !now.includes(h))];
    save();
  };
  const keep = (fn) => {
    const y = window.scrollY;
    fn();
    draw();
    window.scrollTo(0, y);
  };

  // Dragging: the row follows the finger, and the others make way as it passes their middle. Near the top and the
  // bottom of the screen the page moves too, so a row can go from one end of a long list to the other.
  let drag = null; // { rowEl, id, at: the finger's height on the screen, y: where on the page it took the row }
  const follow = () => {
    const { rowEl, at } = drag;
    const list = rowEl.parentElement;
    const place = () => (rowEl.style.transform = `translateY(${at + window.scrollY - drag.y}px)`);
    const put = (before) => {
      const top = rowEl.getBoundingClientRect().top;
      list.insertBefore(rowEl, before);
      drag.y += rowEl.getBoundingClientRect().top - top;
      place();
      haptic(8);
    };
    place();
    for (const r of [...list.children]) {
      if (r === rowEl || !r.matches('.ord')) continue;
      const b = r.getBoundingClientRect();
      const mid = b.top + b.height / 2;
      if (rowEl.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_PRECEDING) {
        if (at < mid) return put(r);
      } else if (at > mid) put(r.nextSibling);
    }
  };
  const creep = () => {
    if (!drag) return;
    const box = drag.rowEl.parentElement.getBoundingClientRect();
    const top = $('.fx-tabs', view).getBoundingClientRect().bottom;
    const bottom = window.innerHeight - 30;
    const [up, down] = [top + 60 - drag.at, drag.at - bottom + 60];
    const speed = (deep) => Math.min(14, 2 + Math.round(deep / 6));
    const by = up > 0 && box.top < top ? -speed(up) : down > 0 && box.bottom > bottom ? speed(down) : 0;
    if (by) {
      window.scrollBy(0, by);
      follow();
    }
    requestAnimationFrame(creep);
  };
  const onDown = (e) => {
    const g = e.target.closest('[data-grip]');
    if (!g || drag) return;
    e.preventDefault();
    drag = { rowEl: g.closest('.ord'), id: e.pointerId, at: e.clientY, y: e.clientY + window.scrollY };
    drag.rowEl.classList.add('dragging');
    g.setPointerCapture?.(e.pointerId);
    haptic(10);
    creep();
  };
  const onMove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    e.preventDefault();
    drag.at = e.clientY;
    follow();
  };
  const onUp = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.rowEl.classList.remove('dragging');
    drag.rowEl.style.transform = '';
    drag = null;
    commit();
  };
  view.addEventListener('pointerdown', onDown);
  // On the window: the finger may be lifted outside the page (over the player's bar).
  const WATCH = [['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp]];
  for (const [type, fn] of WATCH) window.addEventListener(type, fn);

  view.onclick = (e) => {
    const tb = e.target.closest('[data-pane]');
    if (tb) {
      orderTab = tb.dataset.pane;
      return draw();
    }
    const mv = e.target.closest('[data-mv]');
    if (mv) {
      const r = mv.closest('.ord');
      if (r.previousElementSibling) r.parentElement.insertBefore(r, r.previousElementSibling);
      return keep(commit);
    }
    const h = e.target.closest('[data-hide]');
    if (h)
      return keep(() => {
        conf(orderTab).hidden.push(h.dataset.hide);
        save();
      });
    const sh = e.target.closest('[data-show]');
    if (sh)
      return keep(() => {
        const c = conf(orderTab);
        c.hidden = c.hidden.filter((x) => x !== sh.dataset.show);
        save();
      });
    if (e.target.closest('[data-reset-order]'))
      keep(() => {
        s.order[orderTab] = { list: [], hidden: [] };
        save();
      });
  };
  return {
    destroy() {
      drag = null;
      view.removeEventListener('pointerdown', onDown);
      for (const [type, fn] of WATCH) window.removeEventListener(type, fn);
    },
  };
}
