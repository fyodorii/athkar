// «إحصائية السبحة والعداد»: every count is kept by day, with how many of each dhikr, and shown
// as a total, a column for each day (or month) and the adhkar said most.

import { GREG_MONTHS, num, WEEKDAYS } from './dates.js';
import { icon } from './icons.js';
import { addDays, dayKey } from './prayer.js';
import { save, state } from './store.js';
import { today } from './today.js';
import { esc, openSheet } from './ui.js';

const KEEP = 400; // days of history
const TOP = 8; // adhkar listed one by one; the rest are counted together

// One count of `text`, on the tasbeeh (kind 's') or the counter ('c'). The caller saves.
export function record(kind, text) {
  const st = state.stats;
  const key = today().key;
  if (!st.days[key]) {
    st.days[key] = {};
    const keys = Object.keys(st.days).sort();
    for (const old of keys.slice(0, Math.max(0, keys.length - KEEP))) delete st.days[old];
  }
  const d = st.days[key];
  d[kind] = (d[kind] || 0) + 1;
  let i = st.names.indexOf(text);
  if (i < 0) i = st.names.push(text) - 1;
  (d.n ??= {})[i] = (d.n[i] || 0) + 1;
}

// Counts made on the day this was added, before the history began.
if (!state.migrated.stats135) {
  const t = state.tasbeeh;
  if (t.day === today().key && t.today > 0) state.stats.days[t.day] = { s: t.today };
  state.migrated.stats135 = true;
  save();
}

const parse = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return { y, m, d };
};
const utc = ({ y, m, d }) => Date.UTC(y, m - 1, d);
const dow = (day) => new Date(utc(day)).getUTCDay();
const dayName = (day) => `${WEEKDAYS[dow(day)]} ${num(day.d)} ${GREG_MONTHS[day.m - 1]}`;
const totalOf = (x) => x.s + x.c;

// The columns of a range: one per day, or one per month when everything spans more than a month.
export function series(range) {
  const now = today().day;
  const keys = Object.keys(state.stats.days).sort();
  const first = keys[0] || dayKey(now);
  const span = Math.round((utc(now) - utc(parse(first))) / 86400000) + 1;
  const length = range === 'all' ? Math.max(1, span) : Number(range);
  const monthly = range === 'all' && length > 31;
  const columns = [];
  const names = {};
  for (let k = length - 1; k >= 0; k--) {
    const day = addDays(now, -k);
    const rec = state.stats.days[dayKey(day)] || {};
    const id = monthly ? `${day.y}-${day.m}` : dayKey(day);
    let col = columns.at(-1);
    if (col?.id !== id) {
      col = { id, day, s: 0, c: 0, label: monthly ? `${GREG_MONTHS[day.m - 1]} ${num(day.y)}` : dayName(day) };
      columns.push(col);
    }
    col.s += rec.s || 0;
    col.c += rec.c || 0;
    for (const [i, n] of Object.entries(rec.n || {})) names[i] = (names[i] || 0) + n;
  }
  const sum = columns.reduce((a, x) => ({ s: a.s + x.s, c: a.c + x.c }), { s: 0, c: 0 });
  const top = Object.entries(names)
    .map(([i, n]) => [state.stats.names[i], n])
    .sort((a, b) => b[1] - a[1]);
  return {
    columns,
    monthly,
    sum,
    // The daily average counts only the days since the first one recorded.
    days: Math.max(1, Math.min(length, span)),
    since: keys.length ? parse(first) : null,
    top: top.slice(0, TOP),
    rest: top.slice(TOP).reduce((a, [, n]) => a + n, 0),
  };
}

const RANGES = [
  ['7', '٧ أيام', 'في آخر ٧ أيام'],
  ['30', '٣٠ يوماً', 'في آخر ٣٠ يوماً'],
  ['all', 'الكل', 'منذ بدأ العدّ'],
];

// The label under a column: every day of a week, every fifth of a month, the months by name.
const axisLabel = (x, k, n, monthly) => {
  if (monthly) return GREG_MONTHS[x.day.m - 1];
  if (n <= 7) return WEEKDAYS[dow(x.day)].replace(/^ال/, '');
  return (n - 1 - k) % 5 === 0 ? num(x.day.d) : '';
};

export function statsSheet() {
  let range = '7';
  let at = -1; // the column whose numbers are shown (-1: the latest)
  openSheet(
    `<div data-body></div>`,
    (el) => {
      const body = el.querySelector('[data-body]');
      const readout = (x) => `<b>${esc(x.label)}</b><span>السبحة ${num(x.s)} • العداد ${num(x.c)}</span><em>${num(totalOf(x))}</em>`;
      const draw = () => {
        const s = series(range);
        const n = s.columns.length;
        const max = Math.max(1, ...s.columns.map(totalOf));
        const peak = s.columns.findIndex((x) => totalOf(x) === max);
        const sel = at >= 0 && at < n ? at : n - 1;
        const all = totalOf(s.sum);
        const rangeText = RANGES.find(([k]) => k === range)[2];
        body.innerHTML = `
          <div class="seg-mini wide" role="group" aria-label="المدة">${RANGES.map(([k, label]) => `<button class="${k === range ? 'on' : ''}" data-range="${k}" aria-pressed="${k === range}">${label}</button>`).join('')}</div>
          <div class="st-hero"><b>${num(all)}</b><small>ذكراً ${rangeText}</small></div>
          <div class="st-tiles">
            <div><small>السبحة</small><b>${num(s.sum.s)}</b></div>
            <div><small>العداد</small><b>${num(s.sum.c)}</b></div>
            <div><small>المعدل اليومي</small><b>${num(Math.round(all / s.days))}</b></div>
          </div>
          ${
            all
              ? `<h4 class="sheet-sub">${s.monthly ? 'كل شهر' : 'كل يوم'}</h4>
                 <div class="st-chart ${n > 10 ? 'dense' : ''}" role="img" aria-label="أعمدة العدّ ${s.monthly ? 'لكل شهر' : 'لكل يوم'}، والأرقام في الجدول أسفلها">
                   ${s.columns
                     .map(
                       (x, k) => `<button class="st-col ${k === sel ? 'on' : ''}" data-col="${k}" aria-label="${esc(x.label)}: ${num(totalOf(x))}" tabindex="-1">
                         <span class="st-plot"><i style="height:${totalOf(x) ? Math.max(2, (totalOf(x) / max) * 100) : 0}%">${k === peak ? `<em>${num(max)}</em>` : ''}</i></span>
                         <small>${axisLabel(x, k, n, s.monthly)}</small></button>`
                     )
                     .join('')}
                 </div>
                 <div class="st-read" data-read aria-live="polite">${readout(s.columns[sel])}</div>
                 <h4 class="sheet-sub">الأكثر ذكراً</h4>
                 <ul class="st-rank">
                   ${s.top
                     .map(([text, count]) => `<li><p>${esc(text)}</p><b>${num(count)}</b><i style="width:${(count / s.top[0][1]) * 100}%"></i></li>`)
                     .join('')}
                   ${s.rest ? `<li class="st-rest"><p>أذكار أخرى</p><b>${num(s.rest)}</b></li>` : ''}
                 </ul>
                 <details class="st-table"><summary>${icon('rows', 18)} الأرقام في جدول</summary>
                   <table><thead><tr><th>${s.monthly ? 'الشهر' : 'اليوم'}</th><th>السبحة</th><th>العداد</th><th>المجموع</th></tr></thead>
                   <tbody>${[...s.columns].reverse().filter(totalOf).map((x) => `<tr><td>${esc(x.label)}</td><td>${num(x.s)}</td><td>${num(x.c)}</td><td>${num(totalOf(x))}</td></tr>`).join('')}</tbody></table>
                 </details>`
              : '<p class="hint center">لا عدّ في هذه المدة بعد. اعدد في السبحة أو العداد فتظهر إحصائيتك هنا.</p>'
          }
          ${s.since ? `<p class="hint center">تُحسب الإحصائية من ${dayName(s.since)}.</p>` : ''}`;
      };
      draw();
      const pick = (k) => {
        const s = series(range);
        if (!s.columns[k]) return;
        at = k;
        body.querySelectorAll('[data-col]').forEach((b) => b.classList.toggle('on', Number(b.dataset.col) === k));
        body.querySelector('[data-read]').innerHTML = readout(s.columns[k]);
      };
      body.addEventListener('click', (e) => {
        const r = e.target.closest('[data-range]');
        if (r) {
          range = r.dataset.range;
          at = -1;
          return draw();
        }
        const c = e.target.closest('[data-col]');
        if (c) pick(Number(c.dataset.col));
      });
      body.addEventListener('pointerover', (e) => {
        const c = e.target.closest('[data-col]');
        if (c && e.pointerType === 'mouse') pick(Number(c.dataset.col));
      });
      // A finger slid along the columns reads each one (a month's are too thin to aim at).
      body.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'mouse' || !e.target.closest('.st-chart')) return;
        const c = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-col]');
        if (c && Number(c.dataset.col) !== at) pick(Number(c.dataset.col));
      });
    },
    { title: 'إحصائية السبحة والعداد' }
  );
}
