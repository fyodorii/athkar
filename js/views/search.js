// Search across the app: its pages, the adhkar and duas, the rulings, «زاد اليوم», and the user's own book.

import { CATEGORIES, DAILY } from '../adhkar-data.js';
import { FATIHA_QIRAAT, NASHEEDS, POEMS } from '../audio-data.js';
import { ADVICE, AYAT, HADITH } from '../daily-data.js';
import { DEEDS, JUMUAH_HADITH } from '../day-data.js';
import { num } from '../dates.js';
import { finder, nearest, readAhead } from '../find.js';
import { icon } from '../icons.js';
import { KHUFF_QUESTIONS } from '../khuff-data.js';
import { NAHY_RULINGS } from '../nahy-data.js';
import { STATIONS } from '../radio.js';
import { EID_QUESTIONS, EID_TAKBIR, RAMADAN_DUAS, RAMADAN_QUESTIONS } from '../ramadan-data.js';
import { ramadanNow } from '../ramadan.js';
import { SAFAR_DUAS, SAFAR_QUESTIONS } from '../safar-data.js';
import { SAHW_CASES } from '../sahw-data.js';
import { state } from '../store.js';
import { copyText, esc, joined, norm, openSheet, pageHeader, script, shareText, shorten, showAt } from '../ui.js';
import { ZAKAT_QUESTIONS } from '../zakat-data.js';
import { cardEntry, CARDS } from './home.js';
import { openNote } from './notebook.js';
import { turnTo } from './pager.js';
import { TOOLS } from './tools.js';

// The pages: [address, name, picture, what else is typed for it]. The pictures are those of the menu, the home and
// the tools; a page that is one of the tools takes its picture and its line from there.
const PAGES = [
  ['#/home', 'الرئيسية', 'f-home', 'زاد اليوم الوضوء الشروق منتصف الليل ثلث الليل الأخير'],
  ['#/mine', 'دفتري: أذكاري', 'f-notebook', 'إضافة ذكر خاص'],
  ['#/notebook', 'دفتري: أدعيتي', 'f-notebook', 'دعائي إضافة دعاء خاص'],
  ['#/ruqyah', 'الرقية الشرعية', 'f-shield_checkmark', 'العين والحسد والسحر'],
  ['#/breathe', 'تمارين التنفّس ٥-٣-٧ و٤-٧-٨', '', 'شهيق زفير القلق والتوتر'],
  ['#/baqarah', 'سورة البقرة للرقية', 'f-book_star', ''],
  ['#/tasbeeh', 'السبحة', 'f-beads', 'المسبحة التسبيح الاستغفار'],
  ['#/counter', 'العدّاد', 'f-number_symbol_square', 'عدّ التسبيح'],
  ['#/worship', 'متابعة العبادات', 'f-checkmark_circle', 'الصيام الوتر الضحى الصدقة السنن الرواتب ورد التلاوة ورد الحفظ الاستغفار سورة الكهف سورة الملك'],
  ['#/radio', 'الإذاعة', 'f-mic', 'الراديو بث مباشر'],
  ['#/audio', 'الصوتيات', 'f-headphones', 'التلاوات الأناشيد القصائد استماع'],
  ['#/calendar', 'التقويم', 'f-calendar', 'التقويم الهجري الميلادي أم القرى الشهر'],
  ['#/prayers', 'مواقيت الصلاة', '', 'المواقيت أوقات الصلاة وقت الصلاة مواعيد الصلاة موعد الأذان الفجر الشروق الظهر العصر المغرب العشاء'],
  ['#/ends', 'خروج الصلوات', '', 'نهاية آخر وقت صلاة الفجر الظهر العصر المغرب العشاء الضرورة الاختيار منتصف الليل'],
  ['#/khatma', 'الختمات', '', 'ختماتي الختمة قراءة القرآن المصحف'],
  ['#/rawatib', 'النوافل', '', 'السنن الرواتب نافلة السنة الراتبة سنة الفجر'],
  ['#/debts', 'الديون', '', 'الدين السلفة القرض'],
  ['#/subs', 'اشتراكاتي', '', 'الاشتراكات الفواتير التجديد'],
  ['#/datecalc', 'حاسبة التاريخ', '', ''],
  ['#/tools', 'الأدوات', 'f-toolbox', ''],
  ['#/sahw', 'سجود السهو', '', ''],
  ['#/nahy', 'أوقات النهي', '', 'وقت نهي وقت النهي عن الصلاة الكراهة'],
  ['#/settings', 'الإعدادات', 'f-settings', 'المظهر الوضع الداكن الليلي الفاتح تصميم مسطّح الأرقام نظام ٢٤ ساعة التاريخ الهجري الاهتزاز إبقاء الشاشة مضاءة العمل دون إنترنت بدون نت نسخة احتياطية نسخ احتياطي استعادة تصدير استيراد مشاركة التطبيق رقم الإصدار'],
  ['#/settings/notify', 'الإقامة', 'clock', 'بعد الأذان بالدقائق'],
  ['#/settings/fonts', 'الخطوط والألوان', 'type', 'حجم الخط نوع الخط كبير صغير لون التطبيق'],
  ['#/settings/location', 'الموقع', 'pin', 'المدينة مدينتي المكان'],
  ['#/settings/method', 'الحساب والتعديل', 'sun', 'طريقة حساب المواقيت أم القرى تقديم تأخير'],
  ['#/settings/icon', 'أيقونة التطبيق', 'stars', ''],
  ['#/settings/order', 'الترتيب والتخصيص', 'grid', 'ترتيب إخفاء إظهار الرئيسية الأدوات القائمة الجانبية الاختصارات'],
  ['#/settings/account', 'حساب Google', 'cloud', 'جوجل قوقل Drive درايف المزامنة حفظ البيانات تسجيل الدخول نسخة احتياطية'],
];
// The same for the tools that are not among the pages, and for the sets of adhkar.
const ALSO = {
  '#/day': 'من أعمال اليوم والليلة عمل اليوم جدول السنن وقت نهي',
  '#/jumuah': 'ساعة الجمعة يوم الجمعة الساعة الأولى البدنة التبكير',
  '#/zakat': 'حساب النصاب',
  '#/vat': 'القيمة المضافة VAT',
  '#/stopwatch': 'المؤقّت العدّ التنازلي تايمر',
  '#/pomodoro': 'المؤقّت التركيز المذاكرة الدراسة',
  '#/ramadan': 'الصيام الصوم السحور ليلة القدر',
  '#/khuff': 'الجوارب الشراب الوضوء',
  '#/safar': 'صلاة المسافر قصر الصلاة الجمع بين الصلاتين',
  '#/qailulah': 'نوم الظهر',
  '#/walk': 'الرياضة',
  '#/focus': 'التسويف',
  '#/ahzab': 'ختمة أحزاب القرآن أسبوع',
  waking: 'القيام من النوم',
  karb: 'الحزن الغم القلق الضيق الشدة',
};

// Adhkar known by a name that is not in their text: [the name, words of the text…].
const NAMES = [
  ['سيد الاستغفار', 'خلقتني وأنا عبدك'],
  ['المعوذات', 'قل هو الله أحد الله الصمد', 'قل أعوذ برب الفلق', 'قل أعوذ برب الناس'],
  ['المعوذتان المعوذتين', 'قل أعوذ برب الفلق', 'قل أعوذ برب الناس'],
  ['دعاء يونس ذو النون', 'سبحانك إني كنت من الظالمين'],
  ['الحوقلة', 'لا حول ولا قوة إلا بالله'],
  ['الباقيات الصالحات', 'سبحان الله والحمد لله ولا إله إلا الله والله أكبر'],
  ['آخر آيتين من سورة البقرة أواخر البقرة', 'آمن الرسول بما أنزل إليه من ربه'],
  ['تكبيرات العيد', 'تكبير العيد'],
];

// The words for the kind of thing alone: when little is found for «دعاء السوق», so is «السوق».
const KIND = /^(ال)?(دعاء?|ادعيه|اذكار|ذكر|سوره|ايه|صلاه|حديث)$/;

const MOST = 60; // the results shown
const FEW = 5; // with fewer than these, the looser ones too; and of the nearest, when nothing is found, no more

// What does not change, made once: { href, ic, sub } with its `title`, and the `texts` to look in (the first is its
// own words). `name`: what shows for it, else the part of the text that was found; `names`: a page, by what it is
// called. `at`: the place in its page, `turn`: the page of the pager; `card`, `note`: opened as a sheet; `verse`: its
// reference, by which it is known in two lists.
let index = null;
function build() {
  const tool = new Map(TOOLS.map((t) => [t[0], t]));
  const page = (href, ic, name, sub, ...more) => ({ href, ic, name, sub, names: [name, [name, ...more].filter(Boolean).join(' ')] });
  const out = PAGES.map(([href, name, ic, more]) => page(href, ic || tool.get(href)[3], name, 'قسم', tool.get(href)?.[2], more));
  for (const [href, name, line, ic] of TOOLS) if (href !== '#/search' && !PAGES.some((p) => p[0] === href)) out.push(page(href, ic, name, 'أداة', line, ALSO[href]));
  const sets = CATEGORIES.map((c) => ({ ...c, href: `#/adhkar/${c.id}`, ic: c.icon || 'book' }));
  // The ruqyah is a page of its own above.
  for (const c of sets) if (c.id !== 'ruqyah') out.push(page(c.href, c.ic, c.title, 'أذكار', c.subtitle, ALSO[c.id]));
  for (const c of sets) c.items.forEach((x, i) => out.push({ href: c.href, ic: c.ic, title: x.title, sub: c.title, texts: [x.text], at: `.dhikr[data-id="${x.id}"]`, turn: c.id === 'ruqyah' ? i : undefined }));
  // The deeds of every day: one text goes with several of them, and counts for the first; the forbidden times have a page.
  const told = new Set();
  for (const d of DEEDS) {
    if (d.friday || d.href === '#/nahy') continue;
    out.push({ href: '#/day', ic: d.icon, title: d.title, name: d.title, sub: tool.get('#/day')[1], texts: told.has(d.q) ? [] : [d.q.text], at: `[data-deed="${d.id}"]` });
    told.add(d.q);
  }
  const eid = ramadanNow().phase === 'eid'; // the page of Ramadan is another on that day
  const duas = [['#/safar', SAFAR_DUAS], ['#/jumuah', [JUMUAH_HADITH]], ['#/ramadan', eid ? [EID_TAKBIR] : RAMADAN_DUAS]];
  for (const [href, list] of duas) for (const d of list) out.push({ href, ic: 'dua', title: d.title, sub: tool.get(href)[1], texts: [[d.text, d.ayah, d.after].filter(Boolean).join(' ')], at: `[data-dua="${d.id}"]` });
  const rulings = [['#/sahw', SAHW_CASES], ['#/nahy', NAHY_RULINGS], ['#/khuff', KHUFF_QUESTIONS], ['#/safar', SAFAR_QUESTIONS], ['#/ramadan', eid ? EID_QUESTIONS : RAMADAN_QUESTIONS], ['#/zakat', ZAKAT_QUESTIONS]];
  for (const [href, list] of rulings) for (const q of list) out.push({ href, ic: 'question', title: q.title, name: q.title, sub: tool.get(href)[1], texts: [q.answer || q.text || ''], at: `[data-q=${CSS.escape(joined(q.title))}]` });
  const cards = { dhikr: DAILY.map((x) => [x.text, x.note]), ayah: AYAT, hadith: HADITH, advice: ADVICE.map((text) => [text]) };
  for (const [kind, list] of Object.entries(cards)) {
    const [, label, ic] = CARDS.find((c) => c[0] === kind);
    list.forEach((texts, i) => out.push({ ic, sub: `زاد اليوم: ${label}`, texts, card: [kind, i], verse: /^[^:]+: [٠-٩–]+/.exec(texts.at(-1))?.[0] }));
  }
  const sounds = [
    ...STATIONS.map((s) => ['#/radio', s.name, s.sub]),
    ...FATIHA_QIRAAT.flatMap((q) => q.rawis.filter((r) => r.url).map((r) => ['#/audio', `الفاتحة برواية ${r.name}`, r.reciter])),
    ...NASHEEDS.map((n) => ['#/audio', n.name, n.sub]),
    ...POEMS.filter((p) => p.audio).map((p) => ['#/audio', p.title, p.audio.reader]),
  ];
  for (const [href, title, line] of sounds) out.push({ href, ic: 'play', title, name: title, sub: PAGES.find((p) => p[0] === href)[1], texts: [line] });
  return { eid, list: out };
}

// The user's own: always as it is now.
const own = () => [
  ...state.custom.map((x) => ({ href: `#/mine/${x.id}`, ic: 'heart', sub: 'أذكاري', texts: [x.text] })),
  ...state.notebook.map((x) => ({ ic: 'dua', title: x.title, name: x.title, sub: 'أدعيتي', texts: [x.text], note: x.id })),
];

// The texts of one of them to look in, and those with a title have also its words with the name of its page.
const textsOf = (x) => x.names || [x.title, ...x.texts];
const whole = (x) => `${x.title} ${x.sub}`;

// A few words around the place `i` of a text, from the beginning of a word.
const snip = (text, i) => {
  let from = Math.max(0, i - 30);
  while (from && !/\s/.test(text[from - 1])) from--;
  return (from ? '…' : '') + shorten(text.slice(from).replace(/\s+/g, ' '), 90);
};

// The results for what is typed, the nearest first; null when it is too short to look for. When nothing has it, those
// that have most of its words, with `d` above 4.
function search(typed) {
  const find = finder(typed, 2);
  if (!find) return null;
  const words = typed.trim().split(/\s+/);
  const less = words.filter((w) => !KIND.test(norm(w)));
  const loose = less.length < words.length ? finder(less.join(' '), 2) : null;
  const named = typed.trim().length < 4 ? [] : NAMES.filter(([name]) => find(name)?.[0] < 2).flatMap(([, ...list]) => list.map((w) => finder(w)));
  // [how near, the place], how near as in find.js, and between 3 and 4 without the kind.
  const near = (text) => {
    const a = find(text);
    if (a && a[0] < 3) return a;
    for (const f of named) {
      const n = f(text);
      if (n?.[0] < 2) return n;
    }
    const b = loose?.(text);
    return b && b[0] < 4 ? [3 + b[0] / 9, b[1]] : a;
  };
  const look = (how) => {
    const out = [];
    for (const x of [...own(), ...index.list]) {
      let top = null; // [how near, the place, in which of its texts]
      textsOf(x).forEach((text, k) => {
        const n = text ? how(text) : null;
        if (n && (!top || n[0] < top[0])) top = [...n, k];
      });
      // Some of the words in the title and the others in the name of its page («زكاة الراتب», «آية الكرسي أذكار النوم»).
      if (x.title && !(top?.[0] < 3)) {
        const n = how(whole(x));
        if (n && n[1] < x.title.length && (!top || n[0] < top[0])) top = [...n, 0];
      }
      if (!top) continue;
      const [d, i, k] = top;
      // The pages first, by their name and then by what else they are called; then the texts, by their title and then
      // by their words, which show from where they were found.
      if (x.names) out.push({ ...x, d, rank: (k ? [1, 2.5, 1, 3] : [0, 0, 0, 2])[Math.floor(d)] ?? Math.max(d, 9) });
      else out.push({ ...x, d, name: x.name || (k === 0 ? x.title : snip(x.texts[0], k === 1 ? i : 0)), rank: d + (k ? 2 : 1.5) });
    }
    const seen = new Set(); // a verse that is in two lists of «زاد اليوم» shows once
    return out.sort((a, b) => a.rank - b.rank).filter((x) => !x.verse || (!seen.has(x.verse) && seen.add(x.verse)));
  };
  const out = look(near);
  if (!out.length && less.length) {
    const most = nearest(less.join(' '));
    const some = look((text) => {
      const n = most(text);
      return n && [5 + n[0], n[1]];
    });
    const best = Math.min(...some.map((x) => x.d));
    return some.filter((x) => x.d < best + 3).slice(0, FEW);
  }
  const sure = out.filter((x) => x.d < 3);
  const likely = sure.length < FEW ? out.filter((x) => x.d < 4) : sure;
  return likely.length ? likely : out;
}

// An entry of «زاد اليوم» in full, as its card on the home screen has it.
function openCard([kind, i]) {
  const c = cardEntry(kind, i);
  openSheet(
    `<article class="note-full">
       <p class="note-full-text">${c.html}</p>
       ${c.ref ? `<p class="hint">${esc(c.ref)}</p>` : ''}
     </article>
     <div class="menu">
       <button data-a="copy">${icon('copy', 20)} نسخ</button>
       <button data-a="share">${icon('share', 20)} مشاركة</button>
     </div>`,
    (el) => {
      el.addEventListener('click', (e) => {
        const a = e.target.closest('[data-a]')?.dataset.a;
        if (a === 'copy') copyText(c.text);
        if (a === 'share') shareText(c.text);
      });
    },
    { title: `زاد اليوم: ${CARDS.find((x) => x[0] === kind)[1]}` }
  );
}

// The words typed: they stay while a result is looked at, for the way back.
let query = '';

// Opened from its card (js/app.js): a new search, with its field ready to type in. An iPhone opens the keyboard only for
// a field focused in the tap itself, and the page is drawn after it: one that is not seen has the focus until then.
export function begin() {
  query = '';
  const early = document.createElement('input');
  early.type = 'search';
  early.enterKeyHint = 'search';
  early.className = 'sr-early';
  early.setAttribute('aria-label', 'البحث');
  document.body.append(early);
  early.focus({ preventScroll: true });
  setTimeout(() => early.remove(), 1000);
}

// Where the page of a result opens: [its address, the place in it]. The router (app.js) calls `arrive` when it is drawn.
let goal = null;
export function arrive(view) {
  const el = goal?.[0] === location.hash && view.querySelector(goal[1]);
  goal = null;
  if (el?.matches?.('details')) el.open = true;
  showAt(el);
}

// The search as a page of its own: a field at the top, the results under it as you type.
export function render(view) {
  if (!index || index.eid !== (ramadanNow().phase === 'eid')) index = build();
  view.innerHTML = `
    ${pageHeader('البحث', { back: '#/tools' })}
    <label class="sr-field">${icon('search', 20)}<input type="search" enterkeyhint="search" placeholder="بحث…" value="${esc(query)}" data-q></label>
    <div class="sr-res" data-res></div>`;
  const input = view.querySelector('[data-q]');
  const res = view.querySelector('[data-res]');
  let shown = [];
  const run = () => {
    query = input.value;
    const all = search(query);
    shown = all?.slice(0, MOST) || [];
    const row = (x, i) => {
      const inner = `${icon(x.ic, 20)}<span><b class="${script(x.name)}">${esc(x.name)}</b><small>${esc(x.sub)}</small></span>`;
      return x.href ? `<a class="search-hit" href="${x.href}" data-i="${i}">${inner}</a>` : `<button class="search-hit" data-i="${i}">${inner}</button>`;
    };
    res.innerHTML = shown.length
      ? `${shown[0].d > 4 ? '<p class="hint center">لا نتيجة بهذا اللفظ، وهذه أقرب النتائج.</p>' : ''}<div class="menu">${shown.map(row).join('')}</div>${all.length > MOST ? `<p class="hint center">أول ${num(MOST)} من ${num(all.length)} نتيجة. زد كلمة لتقريبها.</p>` : ''}`
      : `<p class="hint center">${all ? 'لا نتائج.' : query.trim() ? 'اكتب حرفين أو أكثر.' : 'ابحث في الأقسام والأذكار والأدعية والأحكام ودفترك.'}</p>`;
  };
  input.addEventListener('input', run);
  // «بحث» on the keyboard puts it away: the results are under it.
  input.addEventListener('keydown', (e) => e.key === 'Enter' && input.blur());
  res.addEventListener('click', (e) => {
    const x = shown[e.target.closest('[data-i]')?.dataset.i];
    if (!x) return;
    if (x.card) return openCard(x.card);
    if (x.note) {
      const note = state.notebook.find((n) => n.id === x.note);
      return note ? openNote('dua', note, run) : run(); // gone meanwhile: another device's copy came
    }
    if (x.turn !== undefined) turnTo('ruqyah', x.turn);
    goal = x.at ? [x.href, x.at] : null;
  });
  run();
  if (!query) setTimeout(() => input.focus(), 50);
  // Before the first letters are typed; the user's own last, for the others are read once and for all.
  setTimeout(() => readAhead([...index.list, ...own()].flatMap((x) => [...textsOf(x), x.title && whole(x)]).filter(Boolean), () => input.isConnected), 100);
}
