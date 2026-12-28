// «حاسبة الوقت»: how long between two moments, and the moment a length of time before or
// after another. For hours and minutes; «حاسبة التاريخ» is for whole days and calendars.

import { amount, counted, daysText, fieldNum, GREG_MONTHS, num, weekday } from '../dates.js';
import { icon } from '../icons.js';
import { save, state } from '../store.js';
import { esc, haptic, pageHeader, toast, toggle } from '../ui.js';

function calc() {
  const c = (state.tools.timecalc ??= { tab: 'diff', precise: false, dir: 1, h: 1, m: 0, s: 0, log: [] });
  if (c.tab !== 'add') c.tab = 'diff';
  return c;
}
const pad = (n) => String(n).padStart(2, '0');
const dateValue = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const timeValue = (d, sec) => `${pad(d.getHours())}:${pad(d.getMinutes())}${sec ? `:${pad(d.getSeconds())}` : ''}`;
// A date and a time field read as one moment; an empty or broken field falls back to now.
function moment(dateStr, timeStr) {
  const [y, mo, d] = String(dateStr || '').split('-').map(Number);
  const [h, mi, s] = String(timeStr || '').split(':').map(Number);
  if (!y || !mo || !d) return new Date();
  return new Date(y, mo - 1, d, h || 0, mi || 0, s || 0, 0);
}
const dateText = (d) => `${num(d.getDate())} ${GREG_MONTHS[d.getMonth()]} ${num(d.getFullYear())}`;
// As the app shows its times, 12 or 24 hours (the settings), with the seconds when they are asked for.
const clockText = (d, sec) => {
  const h = d.getHours();
  const [hours, period] = state.settings.clock24 ? [pad(h), ''] : [h % 12 || 12, h < 12 ? '\u00a0ص' : '\u00a0م'];
  return num(`${hours}:${pad(d.getMinutes())}${sec ? `:${pad(d.getSeconds())}` : ''}`) + period;
};

// A length of milliseconds in words: «يومان و٣ ساعات و١٥ دقيقة»; `after`: the words follow «بعد» or
// «قبل» (يومين, not يومان).
function spanText(ms, withSeconds, after = false) {
  const two = (word) => word + (after ? 'ين' : 'ان');
  const total = Math.floor(Math.abs(ms) / 1000);
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const out = [
    d && daysText(d, after),
    h && counted(h, 'ساعة', two('ساعت'), 'ساعات', 'ساعة'),
    m && counted(m, 'دقيقة', two('دقيقت'), 'دقائق', 'دقيقة'),
    withSeconds && s && counted(s, 'ثانية', two('ثانيت'), 'ثوانٍ', 'ثانية'),
  ].filter(Boolean);
  return out.length ? out.join(' و') : total ? 'أقل من دقيقة' : 'لا فرق';
}

export function render(view) {
  const c = calc();
  const now = new Date();
  // The fields keep what the user typed while the screen is open.
  const f = {
    fromDate: dateValue(now),
    fromTime: timeValue(now, false),
    toDate: dateValue(now),
    toTime: timeValue(now, false),
    baseDate: dateValue(now),
    baseTime: timeValue(now, false),
  };
  let result = null;

  const dateRow = (key, label) => `<div class="row tc-row">
      <span class="row-label">${label}</span>
      <span class="tc-fields">
        <input type="date" max="9999-12-31" data-f="${key}Date" value="${f[`${key}Date`]}" aria-label="${label}: التاريخ">
        <input type="time" step="${c.precise ? 1 : 60}" data-f="${key}Time" value="${f[`${key}Time`]}" aria-label="${label}: الوقت">
      </span>
    </div>`;

  const part = (key, name) => `<label><input inputmode="numeric" maxlength="5" autocomplete="off" data-d="${key}" value="${fieldNum(c[key])}"><small>${name}</small></label>`;

  const resultCard = () => {
    if (!result) return '';
    if (result.kind === 'diff') {
      const ms = Math.abs(result.ms);
      const sec = c.precise;
      return `<section class="card tc-out">
        <small>${result.ms < 0 ? 'الفرق (الوقت الثاني قبل الأول)' : 'الفرق'}</small>
        <b>${spanText(ms, sec)}</b>
        <div class="group list tc-forms">
          <div class="row"><span class="row-label">بالساعات</span><b dir="ltr">${num(Math.round((ms / 3600000) * 100) / 100)}</b></div>
          <div class="row"><span class="row-label">بالدقائق</span><b dir="ltr">${num(Math.round(ms / 60000))}</b></div>
          <div class="row"><span class="row-label">بالثواني</span><b dir="ltr">${num(Math.round(ms / 1000))}</b></div>
        </div>
        <div class="tc-ends">
          <div><small>من</small><b>${clockText(result.a, sec)}</b><i>${dateText(result.a)}</i></div>
          <div><small>إلى</small><b>${clockText(result.b, sec)}</b><i>${dateText(result.b)}</i></div>
        </div>
      </section>`;
    }
    return `<section class="card tc-out">
      <small>${result.dir > 0 ? 'الوقت بعد' : 'الوقت قبل'} ${spanText(result.ms, c.precise, true)}</small>
      <b>${clockText(result.b, c.precise)}</b>
      <i>${weekday({ y: result.b.getFullYear(), m: result.b.getMonth() + 1, d: result.b.getDate() })} · ${dateText(result.b)}</i>
    </section>`;
  };

  const draw = () => {
    view.innerHTML = `
      ${pageHeader('حاسبة الوقت', { back: '#/tools', sub: 'الفرق بين وقتين، والوقت بعد مدة أو قبلها' })}
      <div class="seg-tabs">
        <button class="${c.tab === 'diff' ? 'on' : ''}" data-tab="diff">${icon('clock', 16)} الفرق بين وقتين</button>
        <button class="${c.tab === 'add' ? 'on' : ''}" data-tab="add">${icon('plus', 16)} إضافة وطرح</button>
      </div>
      ${
        c.tab === 'diff'
          ? `<section class="group tc-in">
              ${dateRow('from', 'من')}
              ${dateRow('to', 'إلى')}
              <div class="row"><span class="row-icon">${icon('clock', 20)}</span><span class="row-label">دقيق إلى الثانية</span>${toggle('precise', c.precise, 'دقيق إلى الثانية')}</div>
            </section>`
          : `<section class="group tc-in">
              ${dateRow('base', 'ابدأ من')}
              <div class="row">
                <span class="row-label">الاتجاه</span>
                <span class="seg-mini" data-dir>
                  <button class="${c.dir > 0 ? 'on' : ''}" data-v="1">${icon('plus', 15)} بعد</button>
                  <button class="${c.dir < 0 ? 'on' : ''}" data-v="-1">${icon('minus', 15)} قبل</button>
                </span>
              </div>
              <div class="row tc-dur">
                <span class="row-label">المدة</span>
                <span class="tc-fields">
                  ${part('h', 'ساعة')}${part('m', 'دقيقة')}${c.precise ? part('s', 'ثانية') : ''}
                </span>
              </div>
              <div class="row"><span class="row-icon">${icon('clock', 20)}</span><span class="row-label">دقيق إلى الثانية</span>${toggle('precise', c.precise, 'دقيق إلى الثانية')}</div>
            </section>`
      }
      <button class="btn primary wide" data-go>${icon('check', 18)} احسب</button>
      ${resultCard()}
      ${
        c.log?.length
          ? `<h3 class="section-title">${icon('history', 18)} آخر العمليات<button class="link" data-clear>مسح</button></h3>
             <section class="group list">
               ${c.log
                 .slice(0, 6)
                 .map((l) => `<div class="row"><span class="row-label">${esc(l.title)}<small>${esc(num(l.sub))}</small></span><b class="tc-log">${esc(num(l.out))}</b></div>`)
                 .join('')}
             </section>`
          : ''
      }
      <p class="hint center">للفرق بين تاريخين بالأيام والأشهر والسنين، هجرياً أو ميلادياً، استعمل <a href="#/datecalc">حاسبة التاريخ</a>.</p>`;
  };

  const remember = (title, sub, out) => {
    c.log = [{ title, sub, out, at: Date.now() }, ...(c.log || [])].slice(0, 12);
    save();
  };
  const run = () => {
    if (c.tab === 'diff') {
      const a = moment(f.fromDate, f.fromTime);
      const b = moment(f.toDate, f.toTime);
      result = { kind: 'diff', a, b, ms: b - a };
      remember('الفرق بين وقتين', `${clockText(a, c.precise)} ← ${clockText(b, c.precise)}`, spanText(Math.abs(result.ms), c.precise));
    } else {
      const a = moment(f.baseDate, f.baseTime);
      const ms = Math.round((c.h || 0) * 3600 + (c.m || 0) * 60 + (c.precise ? c.s || 0 : 0)) * 1000;
      if (!ms) return toast('اكتب المدة');
      const b = new Date(a.getTime() + c.dir * ms);
      result = { kind: 'add', a, b, ms, dir: c.dir };
      remember(c.dir > 0 ? 'إضافة وقت' : 'طرح وقت', `${clockText(a, c.precise)} ${c.dir > 0 ? '+' : '−'} ${spanText(ms, c.precise)}`, clockText(b, c.precise));
    }
    save();
    draw();
  };

  draw();
  view.onclick = (e) => {
    const tab = e.target.closest('.seg-tabs [data-tab]');
    if (tab) {
      c.tab = tab.dataset.tab;
      result = null;
      save();
      return draw();
    }
    const dir = e.target.closest('[data-dir] [data-v]');
    if (dir) {
      c.dir = Number(dir.dataset.v);
      save();
      return draw();
    }
    if (e.target.closest('[data-clear]')) {
      c.log = [];
      save();
      return draw();
    }
    if (e.target.closest('[data-go]')) {
      haptic();
      run();
    }
  };
  view.oninput = (e) => {
    const field = e.target.closest('[data-f]');
    if (field) return void (f[field.dataset.f] = field.value);
    const d = e.target.closest('[data-d]');
    if (d) {
      c[d.dataset.d] = amount(d.value); // «٩٠ دقيقة» too
      save();
    }
  };
  view.onchange = (e) => {
    if (!e.target.matches('[name="precise"]')) return;
    c.precise = e.target.checked;
    // The time fields gain or lose their seconds, so they are drawn again.
    for (const k of ['fromTime', 'toTime', 'baseTime']) f[k] = f[k].split(':').slice(0, c.precise ? 3 : 2).join(':');
    save();
    draw();
  };
  return { destroy: () => ((view.onclick = null), (view.oninput = null), (view.onchange = null)) };
}
