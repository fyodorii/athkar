// Search across the app: its sections, the adhkar of every set, «أذكاري» and «أدعيتي».

import { CATEGORIES } from '../adhkar-data.js';
import { icon } from '../icons.js';
import { state } from '../store.js';
import { esc, norm, pageHeader, script, shorten } from '../ui.js';
import { TOOLS } from './tools.js';

// The pictures are those of the menu, the home and the tools (a tool's own is read from TOOLS).
const SECTIONS = [
  ['#/home', 'الرئيسية', 'f-home'],
  ['#/mine', 'دفتري: أذكاري', 'f-notebook'],
  ['#/notebook', 'دفتري: أدعيتي', 'f-notebook'],
  ['#/ruqyah', 'الرقية الشرعية', 'f-shield_checkmark'],
  ['#/breathe', 'تمارين التنفّس ٥-٣-٧ و٤-٧-٨'],
  ['#/baqarah', 'سورة البقرة للرقية', 'f-book_star'],
  ['#/tasbeeh', 'السبحة', 'f-beads'],
  ['#/counter', 'العدّاد', 'f-number_symbol_square'],
  ['#/worship', 'متابعة العبادات', 'f-checkmark_circle'],
  ['#/radio', 'الإذاعة', 'f-mic'],
  ['#/audio', 'الصوتيات', 'f-headphones'],
  ['#/calendar', 'التقويم', 'f-calendar'],
  ['#/prayers', 'مواقيت الصلاة'],
  ['#/ends', 'خروج الصلوات'],
  ['#/khatma', 'الختمات'],
  ['#/rawatib', 'النوافل'],
  ['#/debts', 'الديون'],
  ['#/subs', 'اشتراكاتي'],
  ['#/datecalc', 'حاسبة التاريخ'],
  ['#/tools', 'الأدوات', 'f-toolbox'],
  ['#/sahw', 'سجود السهو'],
  ['#/nahy', 'أوقات النهي'],
  ['#/settings', 'الإعدادات', 'f-settings'],
  ['#/settings/notify', 'الإقامة', 'clock'],
  ['#/settings/fonts', 'الخطوط والألوان', 'type'],
  ['#/settings/location', 'الموقع', 'pin'],
];

// A few words around the match. The match is found without the harakat, so its place is
// counted back in the text as written.
const snip = (text, q) => {
  const t = String(text).replace(/\s+/g, ' ');
  const at = []; // the place in `t` of each letter `norm` keeps
  for (let k = 0; k < t.length; k++) if (norm(t[k])) at.push(k);
  const i = at[norm(t).indexOf(q)] ?? 0;
  let from = Math.max(0, i - 30);
  if (from) from = t.lastIndexOf(' ', from) + 1; // not from the middle of a word
  return (from ? '…' : '') + shorten(t.slice(from), 90);
};

let query = '';

// The search as a page of its own: a field at the top, the results under it as you type.
export function render(view) {
  view.innerHTML = `
    ${pageHeader('البحث', { back: '#/home' })}
    <label class="sr-field">${icon('search', 20)}<input type="search" enterkeyhint="search" placeholder="بحث…" value="${esc(query)}" data-q></label>
    <div class="sr-res" data-res></div>`;
  const input = view.querySelector('[data-q]');
  const res = view.querySelector('[data-res]');
  const run = () => {
    query = input.value;
    const q = norm(query.trim());
    if (q.length < 2) {
      res.innerHTML = query.trim() ? '<p class="hint center">اكتب حرفين أو أكثر.</p>' : '<p class="hint center">ابحث في الأقسام والأذكار وأذكاري وأدعيتي.</p>';
      return;
    }
    const out = [];
    for (const [href, name, ic] of SECTIONS) if (norm(name).includes(q)) out.push([href, ic || TOOLS.find((t) => t[0] === href)[3], name, 'قسم']);
    for (const [href, name, sub, ic] of TOOLS) if (!SECTIONS.some((s) => s[0] === href) && norm(`${name} ${sub}`).includes(q)) out.push([href, ic, name, 'أداة']);
    for (const c of CATEGORIES) {
      if (norm(c.title).includes(q)) out.push([`#/adhkar/${c.id}`, c.icon || 'book', c.title, 'أذكار']);
      for (const x of c.items) {
        if (!norm(`${x.title || ''} ${x.text}`).includes(q)) continue;
        out.push([`#/adhkar/${c.id}`, c.icon || 'book', x.title && norm(x.title).includes(q) ? x.title : snip(x.text, q), c.title]);
      }
    }
    for (const x of state.custom) if (norm(x.text).includes(q)) out.push([`#/mine/${x.id}`, 'heart', snip(x.text, q), 'أذكاري']);
    for (const x of state.notebook) if (norm(`${x.title} ${x.text}`).includes(q)) out.push(['#/notebook', 'dua', x.title || snip(x.text, q), 'أدعيتي']);
    res.innerHTML = out.length
      ? `<div class="menu">${out.slice(0, 60).map(([href, ic, title, sub]) => `<a class="search-hit" href="${href}">${icon(ic, 20)}<span><b class="${script(title)}">${esc(title)}</b><small>${esc(sub)}</small></span></a>`).join('')}</div>`
      : '<p class="hint center">لا نتائج.</p>';
  };
  input.addEventListener('input', run);
  run();
  if (!query) setTimeout(() => input.focus(), 50);
  return {
    // The words stay while a result is looked at, and go with the page.
    destroy() {
      if (location.hash === '#/home') query = '';
    },
  };
}
