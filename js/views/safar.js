// «السفر»: the rak'ahs of each prayer on a journey, today's times for joining two prayers, the
// supplications of a journey, and its rulings with their proofs.

import { clockText, num } from '../dates.js';
import { windows } from '../ends.js';
import { icon, PRAYER_ICONS } from '../icons.js';
import { dua, duaTap, quote, QUOTES_NOTE, questions } from '../quotes.js';
import { SAFAR_DUAS, SAFAR_PROOFS, SAFAR_QUESTIONS, SAFAR_RAKAAT, SAFAR_ROAD } from '../safar-data.js';
import { state } from '../store.js';
import { today } from '../today.js';
import { $, pageHeader } from '../ui.js';

// The two pairs, each joined in the time of its first prayer or of its second.
const PAIRS = [
  ['الظهر مع العصر', 'dhuhr', 'الظهر', 'asr', 'العصر'],
  ['المغرب مع العشاء', 'maghrib', 'المغرب', 'isha', 'العشاء'],
];

// The windows of the day; until the middle of the night, those of the evening before still hold.
function dayWindows() {
  const { yesterday, times, tomorrow } = today();
  const list = Date.now() < yesterday.midnight.at ? windows(yesterday, times) : windows(times, tomorrow);
  return Object.fromEntries(list.map((w) => [w.key, w]));
}
const isNow = (w) => Date.now() >= w.start.at && Date.now() < w.end.at;

export function render(view) {
  const h24 = state.settings.clock24;
  const { times } = today();
  let shown = '';

  const way = (w, name, prayer) => `<div class="${isNow(w) ? 'on' : ''}">
    <small>${name}${isNow(w) ? '<em>الآن</em>' : ''}</small>
    <b>${clockText(w.start.hours, h24)}</b>
    <i>إلى ${clockText(w.end.hours, h24)}، في وقت ${prayer}</i>
  </div>`;
  const joins = () => {
    const w = dayWindows();
    return PAIRS.map(([title, a, aName, b, bName]) => `<div class="sf-pair"><b>${title}</b><div class="tc-ends">${way(w[a], 'جمع تقديم', aName)}${way(w[b], 'جمع تأخير', bName)}</div></div>`).join('');
  };
  const draw = () => {
    const html = joins();
    if (html !== shown) $('[data-joins]', view).innerHTML = shown = html;
  };

  view.innerHTML = `
    ${pageHeader('السفر', { back: '#/tools', sub: 'القصر والجمع بأدلتهما، ودعاء السفر' })}
    <section class="card sf-card">
      <h4 class="rl-head">${icon('f-plane', 22)} صلاة المسافر</h4>
      <ul class="sf-rak">${SAFAR_RAKAAT.map(
        ([key, on, home]) => `<li class="${on < home ? 'cut' : ''}">${icon(PRAYER_ICONS[key], 22)}<b>${times[key].name}</b><strong>${num(on)}</strong><small>${on < home ? `بدل ${num(home)}` : 'كما هي'}</small></li>`
      ).join('')}</ul>
      <p class="hint">تُقصر الظهر والعصر والعشاء إلى ركعتين، وتبقى الفجر والمغرب كما هما.</p>
    </section>

    <section class="card sf-card">
      <h4 class="rl-head">${icon('clock', 18)} الجمع بين الصلاتين اليوم</h4>
      <div data-joins></div>
      <a class="link sf-more" href="#/ends">أوقات الصلوات كلها ${icon('chevron', 14)}</a>
    </section>

    <h3 class="section-title">${icon('dua', 18)} أدعية السفر</h3>
    ${SAFAR_DUAS.map(dua).join('')}
    <section class="card quotes"><h4>${icon('mountain', 18)} في الطريق</h4>${quote(SAFAR_ROAD)}</section>

    ${questions('أسئلة المسافر', SAFAR_QUESTIONS)}
    <section class="card quotes"><h4>${icon('book', 18)} أدلة القصر والجمع</h4>${SAFAR_PROOFS.map(quote).join('')}</section>
    <a class="card pt-link" href="#/khuff">${icon('f-khuff', 24)}<span><b>المسح على الخفين</b><small>ثلاثة أيام بلياليها للمسافر، مع مؤقّت</small></span>${icon('chevron', 18)}</a>
    ${QUOTES_NOTE}`;
  draw();
  view.onclick = (e) => void duaTap(e, SAFAR_DUAS); // its «false» would stop the page's links
  return { tick: draw };
}
