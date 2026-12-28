// «اشتراكاتي»: what is paid again and again (an app, a gym, a phone line), how much it costs a month
// and a year, and when each one renews; with a free trial, an end date, the way it is paid and a
// photo of its invoice. Without reminders, by choice.
// The list is #/subs; a subscription is added at #/subs/new and edited at #/subs/<id>.
// Each subscription: { id, name, amount, cur, color, img, every, unit, start, trial, trialEnd,
// ends, end, method, note, invoice, cancelled, cancelledAt } (state.subs). An invoice photo is kept
// on the device in IndexedDB (too big for the saved state); `invoice` only says there is one.

import { amount, counted, daysText, fieldNum, gregText, num, price } from '../dates.js';
import { icon } from '../icons.js';
import { addDays, dayKey, daysBetween } from '../prayer.js';
import { save, state, uid } from '../store.js';
import { today } from '../today.js';
import { confirmSheet, esc, openSheet, pageHeader, toast, toggle } from '../ui.js';

export const CURRENCIES = { SAR: 'ر.س', USD: '$', EUR: '€', GBP: '£', AED: 'د.إ', KWD: 'د.ك', QAR: 'ر.ق', BHD: 'د.ب', OMR: 'ر.ع', EGP: 'ج.م', JOD: 'د.أ', TRY: '₺' };
const CUR_NAMES = { SAR: 'ريال سعودي', USD: 'دولار أمريكي', EUR: 'يورو', GBP: 'جنيه إسترليني', AED: 'درهم إماراتي', KWD: 'دينار كويتي', QAR: 'ريال قطري', BHD: 'دينار بحريني', OMR: 'ريال عُماني', EGP: 'جنيه مصري', JOD: 'دينار أردني', TRY: 'ليرة تركية' };
const COLORS = ['#c2416f', '#d0453b', '#e06a2c', '#c38f22', '#6f9a2c', '#2f9466', '#2c8a80', '#2f7fa6', '#3b6fe0', '#5a4fd6', '#8a4fc0', '#59606e'];
const COLOR_NAMES = ['وردي', 'أحمر', 'برتقالي', 'ذهبي', 'أخضر فاتح', 'أخضر', 'فيروزي', 'أزرق بترولي', 'أزرق', 'نيلي', 'بنفسجي', 'رمادي'];
// How often: the choices of the list, then «مخصص» (every n days, weeks, months or years).
const PRESETS = [
  ['1week', 'أسبوعي'],
  ['1month', 'شهري'],
  ['3month', 'كل ٣ أشهر'],
  ['6month', 'كل ٦ أشهر'],
  ['1year', 'سنوي'],
];
// The unit after «كل»: for one, for two, for three to ten, from eleven.
const UNITS = { day: ['يوم', 'يومين', 'أيام', 'يوماً'], week: ['أسبوع', 'أسبوعين', 'أسابيع', 'أسبوعاً'], month: ['شهر', 'شهرين', 'أشهر', 'شهراً'], year: ['سنة', 'سنتين', 'سنوات', 'سنة'] };
const PER_MONTH = { day: 30.4375, week: 30.4375 / 7, month: 1, year: 1 / 12 };

const keyDay = (k) => {
  const [y, m, d] = k.split('-').map(Number);
  return { y, m, d };
};
const money = (n, cur) => `${price(n)} <i>${CURRENCIES[cur] || esc(cur)}</i>`;

export function cycleText(s) {
  const p = PRESETS.find(([k]) => k === `${s.every}${s.unit}`);
  if (p) return p[1];
  return `كل ${counted(s.every, ...UNITS[s.unit])}`;
}

// The k-th payment after the anchor (the first payment): months and years keep the anchor's day
// (the 31st falls on the month's last day), days and weeks are counted.
function nth(anchor, s, k) {
  if (s.unit === 'day' || s.unit === 'week') return addDays(anchor, k * s.every * (s.unit === 'week' ? 7 : 1));
  const months = k * s.every * (s.unit === 'year' ? 12 : 1);
  const t = anchor.m - 1 + months;
  const y = anchor.y + Math.floor(t / 12);
  const m = (((t % 12) + 12) % 12) + 1;
  return { y, m, d: Math.min(anchor.d, new Date(Date.UTC(y, m, 0)).getUTCDate()) };
}

// The first payment: the day the free trial ends, else the start.
const firstPay = (s) => keyDay(s.trial && s.trialEnd ? s.trialEnd : s.start);
export const inTrial = (s, now = today().day) => !!(s.trial && s.trialEnd && daysBetween(now, keyDay(s.trialEnd)) >= 0);

// The next payment from today (today included), or null when the subscription has ended.
export function nextPay(s, now = today().day) {
  const a = firstPay(s);
  let k = 0;
  if (daysBetween(a, now) > 0) {
    // a near guess, then on
    const per = { day: 1, week: 7, month: 30.44, year: 365.25 }[s.unit] * s.every;
    k = Math.max(0, Math.floor(daysBetween(a, now) / per) - 1);
    while (daysBetween(nth(a, s, k), now) > 0) k++;
  }
  const d = nth(a, s, k);
  if (s.ends && s.end && daysBetween(d, keyDay(s.end)) < 0) return null;
  return d;
}

const isLive = (s, now) => !s.cancelled && !!nextPay(s, now);
const monthly = (s) => (s.amount * PER_MONTH[s.unit]) / s.every;

const whenText = (left) => (left === 0 ? 'اليوم' : left === 1 ? 'غداً' : `بعد ${daysText(left, true)}`);

// The subscription's mark: its photo, or its first letter on its colour.
export function subIcon(s, size = 46) {
  const st = `width:${size}px;height:${size}px;border-radius:${Math.round(size * 0.28)}px`;
  if (s.img) return `<span class="sb-ic" style="${st}"><img src="${esc(s.img)}" alt=""></span>`;
  const ch = [...(s.name || '').trim().replace(/^ال(?=\S{2})/, '')][0] || '';
  return `<span class="sb-ic" style="${st};background:${esc(s.color || COLORS[6])};font-size:${Math.round(size * 0.44)}px">${esc(ch.toUpperCase())}</span>`;
}

// ---- The invoices' photos, on the device (IndexedDB) ----

let dbp;
const db = () =>
  (dbp ||= new Promise((ok, no) => {
    const r = indexedDB.open('mawaqit-files', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  }));
const tx = async (mode, fn) => {
  const d = await db();
  return new Promise((ok, no) => {
    const t = d.transaction('files', mode);
    const req = fn(t.objectStore('files'));
    t.oncomplete = () => ok(req?.result);
    t.onerror = () => no(t.error);
  });
};
// Kept as bytes, not as a Blob: Safari has not always kept Blobs in IndexedDB.
const getFile = (k) =>
  tx('readonly', (s) => s.get(k))
    .then((v) => (v ? new Blob([v.data], { type: v.type }) : null))
    .catch(() => null);
const putFile = async (k, blob) => {
  const data = await blob.arrayBuffer();
  return tx('readwrite', (s) => s.put({ type: blob.type, data }, k));
};
const delFile = (k) => tx('readwrite', (s) => s.delete(k)).catch(() => {});

// A picture shrunk to fit `max` px (a square cut from its middle when `square`), as JPEG.
function shrink(file, max, square, quality = 0.82) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width: w, height: h } = img;
      let sx = 0, sy = 0, sw = w, sh = h;
      if (square) {
        const m = Math.min(w, h);
        sx = (w - m) / 2;
        sy = (h - m) / 2;
        sw = sh = m;
        w = h = Math.min(max, m);
      } else {
        const f = Math.min(1, max / Math.max(w, h));
        w = Math.round(w * f);
        h = Math.round(h * f);
      }
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, w, h);
      g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      if (square) ok(c.toDataURL('image/jpeg', quality));
      else c.toBlob((b) => (b ? ok(b) : no(new Error('blob'))), 'image/jpeg', quality);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      no(new Error('image'));
    };
    img.src = url;
  });
}

function viewImage(src) {
  openSheet(`<div class="sb-photo"><img src="${src}" alt="الفاتورة"></div>`, null, { title: 'الفاتورة' });
}

// ---- The list ----

export function render(view) {
  state.subs ||= [];
  const now = today().day;
  const live = state.subs
    .filter((s) => isLive(s, now))
    .map((s) => ({ s, next: nextPay(s, now) }))
    .map((x) => ({ ...x, left: daysBetween(now, x.next) }))
    .sort((a, b) => a.left - b.left || b.s.amount - a.s.amount);
  const gone = state.subs.filter((s) => !isLive(s, now)).sort((a, b) => (b.cancelledAt || 0) - (a.cancelledAt || 0));

  // The totals in each currency, the most used first.
  const byCur = {};
  for (const { s } of live) byCur[s.cur] = (byCur[s.cur] || 0) + monthly(s);
  const uses = (c) => live.filter((x) => x.s.cur === c).length + (c === state.subsCur ? 0.5 : 0);
  const curs = Object.keys(byCur).sort((a, b) => uses(b) - uses(a));
  const main = curs[0] || state.subsCur || 'SAR';
  const first = live[0];

  const row = ({ s, next, left }) => `<a class="sb-row" href="#/subs/${s.id}">
      ${subIcon(s)}
      <span class="sb-text"><b>${esc(s.name)}</b><small>${inTrial(s, now) ? '<em class="sb-trial">تجربة مجانية</em>' : ''}${cycleText(s)}${s.method ? ` · ${esc(s.method)}` : ''}</small></span>
      <span class="sb-amt"><b>${money(s.amount, s.cur)}</b><small class="${left <= 3 ? 'soon' : ''}">${whenText(left)}</small></span>
    </a>`;
  const goneRow = (s) => {
    const why = s.cancelled ? `أُلغي${s.cancelledAt ? ` ${gregText(dateOf(s.cancelledAt))}` : ''}` : `انتهى ${gregText(keyDay(s.end))}`;
    return `<a class="sb-row gone" href="#/subs/${s.id}">${subIcon(s)}<span class="sb-text"><b>${esc(s.name)}</b><small>${why}</small></span><span class="sb-amt"><b>${money(s.amount, s.cur)}</b><small>${cycleText(s)}</small></span></a>`;
  };
  const groups = [
    ['خلال أسبوع', (x) => x.left <= 7],
    ['خلال الشهر', (x) => x.left > 7 && x.left <= 31],
    ['لاحقاً', (x) => x.left > 31],
  ]
    .map(([t, f]) => [t, live.filter(f)])
    .filter(([, l]) => l.length);
  const open = sessionStorage.getItem('subs-gone') === '1';

  view.innerHTML = `
    ${pageHeader('اشتراكاتي', { back: '#/tools', actions: `<a class="icon-btn primary" href="#/subs/new" aria-label="اشتراك جديد">${icon('plus', 22)}</a>` })}
    ${
      state.subs.length
        ? `<section class="sb-hero">
        <small>تدفع شهرياً</small>
        <b class="sb-total">${money(byCur[main] || 0, main)}</b>
        ${curs.length > 1 ? `<p class="sb-more">${curs.slice(1).map((c) => `+ ${money(byCur[c], c)}`).join(' ')}</p>` : ''}
        <div class="sb-stats">
          <div><span>${icon('calendar', 18)}</span><small>سنوياً</small><b>${money((byCur[main] || 0) * 12, main)}</b></div>
          <div><span>${icon('repeat', 18)}</span><small>نشطة</small><b>${num(live.length)}</b></div>
        </div>
        ${
          first
            ? `<a class="sb-next" href="#/subs/${first.s.id}">${subIcon(first.s, 38)}<span><small>${inTrial(first.s, now) ? 'تنتهي التجربة' : 'التجديد القادم'}</small><b>${esc(first.s.name)}</b></span><span class="sb-next-amt"><b>${money(first.s.amount, first.s.cur)}</b><small>${whenText(first.left)}</small></span></a>`
            : ''
        }
      </section>
      ${groups.map(([t, l]) => `<h3 class="section-title small">${t}</h3><div class="sb-list">${l.map(row).join('')}</div>`).join('')}
      ${live.length ? '' : '<p class="hint center">لا اشتراكات نشطة الآن.</p>'}
      ${
        gone.length
          ? `<details class="sb-gone" ${open ? 'open' : ''}><summary>الملغاة والمنتهية <small>${num(gone.length)}</small>${icon('chevron', 16)}</summary><div class="sb-list">${gone.map(goneRow).join('')}</div></details>`
          : ''
      }`
        : `<div class="empty sb-empty"><div class="empty-art">${icon('repeat', 40)}</div><b>كل اشتراكاتك في مكان واحد</b><p>سجّل ما تدفعه بانتظام: تعرف كم يكلّفك في الشهر والسنة، ومتى يتجدد كل اشتراك ومتى تنتهي فترته المجانية.</p><a class="btn primary" href="#/subs/new">${icon('plus', 20)} أضف اشتراكاً</a></div>`
    }`;
  const det = view.querySelector('.sb-gone');
  det?.addEventListener('toggle', () => {
    try {
      sessionStorage.setItem('subs-gone', det.open ? '1' : '0');
    } catch (e) {
      /* private mode */
    }
  });
  return null;
}

function dateOf(ms) {
  const d = new Date(ms);
  return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
}

// ---- A subscription: new or edited ----

export function renderEdit(view, id) {
  state.subs ||= [];
  const old = id === 'new' ? null : state.subs.find((s) => s.id === id);
  if (id !== 'new' && !old) {
    location.replace('#/subs');
    return null;
  }
  const now = today().day;
  const s = old
    ? JSON.parse(JSON.stringify(old))
    : { name: '', amount: '', cur: state.subsCur || 'SAR', color: COLORS[Math.floor(Math.random() * COLORS.length)], img: '', every: 1, unit: 'month', start: dayKey(now), trial: false, trialEnd: dayKey(addDays(now, 7)), ends: false, end: dayKey(nth(now, { every: 1, unit: 'year' }, 1)), method: '', note: '', invoice: false };
  let invoice = null; // a new photo (Blob) to keep, or 'drop'
  let invoiceUrl = '';
  const custom = !PRESETS.some(([k]) => k === `${s.every}${s.unit}`);

  view.innerHTML = `
    ${pageHeader(old ? 'تعديل اشتراك' : 'اشتراك جديد', { back: '#/subs', actions: `<button class="btn primary sb-save" data-save>${old ? 'حفظ' : 'أضف'}</button>` })}
    <form class="sb-form" novalidate>
      <section class="group sb-top">
        <label class="sb-pick" title="صورة الاشتراك">
          <span data-icon>${subIcon(s, 84)}</span>
          <span class="sb-cam">${icon('camera', 16)}</span>
          <input type="file" accept="image/*" data-img hidden>
        </label>
        ${s.img ? '<button type="button" class="sb-link" data-noimg>إزالة الصورة</button>' : ''}
        <input class="sb-name" name="name" maxlength="40" placeholder="اسم الاشتراك" value="${esc(s.name)}" autocomplete="off">
        <div class="sb-price">
          <input name="amount" inputmode="decimal" maxlength="12" autocomplete="off" aria-label="المبلغ" placeholder="${num(0)}" value="${fieldNum(s.amount)}">
          <label class="sb-cur"><select name="cur">${Object.keys(CURRENCIES)
            .map((c) => `<option value="${c}" ${c === s.cur ? 'selected' : ''}>${CURRENCIES[c]} · ${CUR_NAMES[c]}</option>`)
            .join('')}</select><span>${CURRENCIES[s.cur]} ${icon('chevron', 14)}</span></label>
        </div>
        <div class="sb-colors" role="group" aria-label="اللون">${COLORS.map((c, i) => `<button type="button" data-color="${c}" class="${c === s.color ? 'on' : ''}" style="--c:${c}" aria-label="${COLOR_NAMES[i]}" aria-pressed="${c === s.color}"></button>`).join('')}</div>
      </section>

      <h3 class="section-title small">الدفع</h3>
      <section class="group list">
        <div class="row">${tile('repeat')}<span class="row-label">يتكرر</span>
          <label class="sb-select"><select name="cycle" aria-label="يتكرر">${PRESETS.map(([k, l]) => `<option value="${k}" ${!custom && k === `${s.every}${s.unit}` ? 'selected' : ''}>${l}</option>`).join('')}<option value="custom" ${custom ? 'selected' : ''}>مخصص</option></select></label></div>
        <div class="row sb-custom" ${custom ? '' : 'hidden'}><span class="row-label">كل</span>
          <input name="every" inputmode="numeric" maxlength="3" autocomplete="off" aria-label="عدد الوحدات بين الدفعتين" value="${fieldNum(s.every)}">
          <label class="sb-select"><select name="unit" aria-label="وحدة التكرار">${Object.entries(UNITS).map(([k, [, , few]]) => `<option value="${k}" ${k === s.unit ? 'selected' : ''}>${few}</option>`).join('')}</select></label></div>
        <div class="row">${tile('calendar')}<span class="row-label">تاريخ البدء</span><input name="start" type="date" max="9999-12-31" aria-label="تاريخ البدء" value="${s.start}"></div>
        <div class="row sb-next-row"><span class="row-label">الدفعة القادمة</span><span class="row-value" data-next></span></div>
      </section>

      <section class="group list">
        <div class="row">${tile('gift')}<span class="row-label">فترة تجربة مجانية<small>أول دفعة عند نهايتها</small></span>${toggle('trial', s.trial, 'فترة تجربة مجانية')}</div>
        <div class="row sub" data-show="trial" ${s.trial ? '' : 'hidden'}><span class="row-label">تنتهي التجربة في</span><input name="trialEnd" type="date" max="9999-12-31" aria-label="تنتهي التجربة في" value="${s.trialEnd}"></div>
        <div class="row">${tile('clock')}<span class="row-label">له تاريخ انتهاء<small>لا يتجدد بعده</small></span>${toggle('ends', s.ends, 'له تاريخ انتهاء')}</div>
        <div class="row sub" data-show="ends" ${s.ends ? '' : 'hidden'}><span class="row-label">ينتهي في</span><input name="end" type="date" max="9999-12-31" aria-label="ينتهي في" value="${s.end}"></div>
      </section>

      <h3 class="section-title small">تفاصيل</h3>
      <section class="group list">
        <div class="row">${tile('card')}<input class="sb-line" name="method" maxlength="40" placeholder="طريقة الدفع، مثل: بطاقة الراتب" value="${esc(s.method || '')}"></div>
        <div class="row">${tile('edit')}<textarea class="sb-line" name="note" maxlength="300" rows="1" placeholder="ملاحظة">${esc(s.note || '')}</textarea></div>
      </section>

      <h3 class="section-title small">الفاتورة</h3>
      <section class="group list sb-inv" data-inv></section>

      ${
        old
          ? `<section class="group list sb-actions">
        <button type="button" class="row" data-cancel>${tile(old.cancelled ? 'reset' : 'xCircle')}<span class="row-label">${old.cancelled ? 'أعده اشتراكاً نشطاً' : 'ألغيت الاشتراك'}</span></button>
        <button type="button" class="row danger" data-del>${tile('trash')}<span class="row-label">حذف الاشتراك</span></button>
      </section>`
          : ''
      }
      <input type="file" accept="image/*" data-invfile hidden>
    </form>`;

  const f = view.querySelector('form');
  const F = f.elements;
  const $ = (sel) => view.querySelector(sel);

  // An amount is written: more than zero, or a zero itself (what costs nothing).
  const priced = () => amount(F.amount.value) > 0 || /^[0٠]+([.,٫][0٠]*)?$/.test(F.amount.value.trim());
  const read = () => {
    const [every, unit] = F.cycle.value === 'custom' ? [Math.max(1, Math.min(99, Math.round(amount(F.every.value)))), F.unit.value] : [Number(F.cycle.value.match(/\d+/)[0]), F.cycle.value.replace(/\d+/, '')];
    return {
      ...s,
      name: F.name.value.trim(),
      amount: Math.round(amount(F.amount.value) * 100) / 100,
      cur: F.cur.value,
      every,
      unit,
      start: F.start.value || dayKey(now),
      trial: F.trial.checked,
      trialEnd: F.trialEnd.value || s.trialEnd,
      ends: F.ends.checked,
      end: F.end.value || s.end,
      method: F.method.value.trim(),
      note: F.note.value.trim(),
    };
  };

  // The next payment, as the form stands.
  const showNext = () => {
    const x = read();
    const d = x.start ? nextPay(x, now) : null;
    $('[data-next]').innerHTML = d ? `${gregText(d)} · ${whenText(daysBetween(now, d))}` : '<span class="sb-off">لا دفعات بعد تاريخ الانتهاء</span>';
    $('.sb-save').disabled = !(x.name && priced());
  };

  const drawInvoice = async () => {
    const box = $('[data-inv]');
    let src = '';
    if (invoice instanceof Blob) src = invoiceUrl ||= URL.createObjectURL(invoice);
    else if (invoice !== 'drop' && s.invoice && old) {
      const b = await getFile(`inv:${old.id}`);
      if (b) src = invoiceUrl ||= URL.createObjectURL(b);
    }
    box.innerHTML = src
      ? `<button type="button" class="sb-inv-img" data-viewinv><img src="${src}" alt="الفاتورة"></button>
         <button type="button" class="row" data-addinv>${tile('camera')}<span class="row-label">استبدل الصورة</span></button>
         <button type="button" class="row danger" data-dropinv>${tile('trash')}<span class="row-label">أزل الفاتورة</span></button>`
      : `<button type="button" class="row" data-addinv>${tile('receipt')}<span class="row-label">أرفق صورة الفاتورة أو الإيصال<small>تبقى على هذا الجهاز</small></span></button>`;
  };

  const setIcon = () => {
    $('[data-icon]').innerHTML = subIcon({ ...s, name: F.name.value }, 84);
  };

  f.addEventListener('input', (e) => {
    if (e.target.name === 'name') setIcon();
    if (e.target.name === 'note') autosize(e.target);
    showNext();
  });
  f.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.name === 'cycle') $('.sb-custom').hidden = t.value !== 'custom';
    if (t.name === 'cur') $('.sb-cur span').innerHTML = `${CURRENCIES[t.value]} ${icon('chevron', 14)}`;
    if (t.name === 'trial' || t.name === 'ends') $(`[data-show="${t.name}"]`).hidden = !t.checked;
    if (t.matches('[data-img]') && t.files[0]) {
      try {
        s.img = await shrink(t.files[0], 160, true);
        setIcon();
        if (!$('[data-noimg]')) $('.sb-pick').insertAdjacentHTML('afterend', '<button type="button" class="sb-link" data-noimg>إزالة الصورة</button>');
      } catch (err) {
        toast('تعذّر فتح الصورة');
      }
      t.value = '';
    }
    if (t.matches('[data-invfile]') && t.files[0]) {
      try {
        invoice = await shrink(t.files[0], 1600, false, 0.78);
        if (invoiceUrl) URL.revokeObjectURL(invoiceUrl);
        invoiceUrl = '';
        drawInvoice();
      } catch (err) {
        toast('تعذّر فتح الصورة');
      }
      t.value = '';
    }
    showNext();
  });

  const onClick = async (e) => {
    const c = e.target.closest('[data-color]');
    if (c) {
      s.color = c.dataset.color;
      for (const b of view.querySelectorAll('[data-color]')) b.setAttribute('aria-pressed', b.classList.toggle('on', b === c));
      if (!s.img) setIcon();
      return;
    }
    if (e.target.closest('[data-noimg]')) {
      s.img = '';
      e.target.closest('[data-noimg]').remove();
      return setIcon();
    }
    if (e.target.closest('[data-addinv]')) return $('[data-invfile]').click();
    if (e.target.closest('[data-viewinv]')) return viewImage(invoiceUrl);
    if (e.target.closest('[data-dropinv]')) {
      invoice = 'drop';
      if (invoiceUrl) URL.revokeObjectURL(invoiceUrl);
      invoiceUrl = '';
      return drawInvoice();
    }
    if (e.target.closest('[data-save]')) return keep();
    if (e.target.closest('[data-cancel]')) {
      Object.assign(old, { cancelled: !old.cancelled, cancelledAt: old.cancelled ? 0 : Date.now() });
      save();
      toast(old.cancelled ? 'نُقل إلى الملغاة' : 'عاد اشتراكاً نشطاً');
      return location.replace('#/subs');
    }
    if (e.target.closest('[data-del]')) {
      if (!(await confirmSheet(`حذف «${old.name}» نهائياً؟`))) return;
      state.subs = state.subs.filter((x) => x !== old);
      delFile(`inv:${old.id}`);
      save();
      return location.replace('#/subs');
    }
  };

  let keeping = false; // the invoice's photo takes a moment: a second tap must not add it twice
  const keep = async () => {
    if (keeping) return;
    const x = read();
    if (!x.name) return toast('اكتب اسم الاشتراك');
    if (!priced()) return toast('اكتب المبلغ');
    if (x.trial && x.trialEnd < x.start) x.trialEnd = x.start;
    keeping = true;
    const sub = old || { id: uid(), cancelled: false, cancelledAt: 0 };
    try {
      if (invoice instanceof Blob) {
        await putFile(`inv:${sub.id}`, invoice);
        x.invoice = true;
      } else if (invoice === 'drop') {
        await delFile(`inv:${sub.id}`);
        x.invoice = false;
      }
    } catch (err) {
      toast('تعذّر حفظ صورة الفاتورة');
    }
    delete x.id;
    Object.assign(sub, x);
    if (!old) state.subs.push(sub);
    state.subsCur = x.cur;
    save();
    location.replace('#/subs');
  };

  view.addEventListener('click', onClick);
  f.addEventListener('submit', (e) => e.preventDefault());
  autosize(F.note);
  showNext();
  drawInvoice();
  if (!old) setTimeout(() => F.name.focus({ preventScroll: true }), 300);
  return {
    destroy() {
      view.removeEventListener('click', onClick);
      if (invoiceUrl) URL.revokeObjectURL(invoiceUrl);
    },
  };
}

const tile = (name) => `<span class="row-icon">${icon(name, 19)}</span>`;
function autosize(t) {
  t.style.height = 'auto';
  t.style.height = `${t.scrollHeight}px`;
}
