// Search across the app: its sections, the adhkar of every set, «أذكاري» and «أدعيتي».

import { CATEGORIES } from '../adhkar-data.js';
import { icon } from '../icons.js';
import { state } from '../store.js';
import { esc, norm, pageHeader } from '../ui.js';
import { TOOLS } from './tools.js';

const SECTIONS = [
  ['#/home', 'الرئيسية', 'home'],
  ['#/mine', 'دفتري: أذكاري', 'heart'],
  ['#/notebook', 'دفتري: أدعيتي', 'hand'],
  ['#/ruqyah', 'الرقية الشرعية', 'shield'],
  ['#/breathe', 'تمارين التنفّس ٥-٣-٧ و٤-٧-٨', 'leaf'],
  ['#/baqarah', 'سورة البقرة للرقية', 'quran'],
  ['#/tasbeeh', 'السبحة', 'beads'],
  ['#/counter', 'العداد', 'hash'],
  ['#/worship', 'متابعة العبادات', 'check'],
  ['#/radio', 'الإذاعة', 'radio'],
  ['#/audio', 'الصوتيات', 'play'],
  ['#/calendar', 'التقويم', 'calendar'],
  ['#/prayers', 'مواقيت الصلاة', 'mosque'],
  ['#/ends', 'خروج الصلوات', 'clock'],
  ['#/khatma', 'الختمات', 'quran'],
  ['#/rawatib', 'النوافل', 'mosque'],
  ['#/debts', 'الديون', 'wallet'],
  ['#/subs', 'اشتراكاتي', 'repeat'],
  ['#/datecalc', 'حاسبة التاريخ', 'grid'],
  ['#/tools', 'الأدوات', 'widget'],
  ['#/sahw', 'سجود السهو', 'widget'],
  ['#/nahy', 'أوقات النهي', 'widget'],
  ['#/settings', 'الإعدادات', 'gear'],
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
  return (from ? '…' : '') + t.slice(from, from + 90) + (t.length > from + 90 ? '…' : '');
};

let query = '';

// The search as a page of its own: a field at the top, the results under it as you type.
export function render(view) {
  view.innerHTML = `
    ${pageHeader('البحث', { back: '#/home' })}
    <label class="sr-field">${icon('search', 20)}<input type="search" enterkeyhint="search" placeholder="بحث …" value="${esc(query)}" data-q></label>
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
    for (const [href, name, ic] of SECTIONS) if (norm(name).includes(q)) out.push([href, ic, name, 'قسم']);
    for (const [href, name, sub, ic] of TOOLS) if (!SECTIONS.some((s) => s[0] === href) && norm(`${name} ${sub}`).includes(q)) out.push([href, ic, name, 'أداة']);
    for (const c of CATEGORIES) {
      if (norm(c.title).includes(q)) out.push([`#/adhkar/${c.id}`, c.icon || 'book', c.title, 'أذكار']);
      for (const x of c.items) {
        if (!norm(`${x.title || ''} ${x.text}`).includes(q)) continue;
        out.push([`#/adhkar/${c.id}`, c.icon || 'book', x.title && norm(x.title).includes(q) ? x.title : snip(x.text, q), c.title]);
      }
    }
    for (const x of state.custom) if (norm(x.text).includes(q)) out.push([`#/mine/${x.id}`, 'heart', snip(x.text, q), 'أذكاري']);
    for (const x of state.notebook) if (norm(`${x.title} ${x.text}`).includes(q)) out.push(['#/notebook', 'hand', x.title || snip(x.text, q), 'أدعيتي']);
    res.innerHTML = out.length
      ? `<div class="menu">${out.slice(0, 60).map(([href, ic, title, sub]) => `<a class="search-hit" href="${href}">${icon(ic, 20)}<span><b>${esc(title)}</b><small>${esc(sub)}</small></span></a>`).join('')}</div>`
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
