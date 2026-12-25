// Finding words as people type them. The texts are vocalised and punctuated, and the verses are in the mushaf's
// spelling (ءَاتِنَا، ٱلصَّلَوٰةَ، ٱلۡعَٰلَمِينَ), while what is typed is plain: آتنا، الصلاة، العالمين.

// Letters written in several shapes. A hamza on no letter, or as the mushaf's small sign, is read as ٴ (U+0674).
const SAME = { أ: 'ا', إ: 'ا', آ: 'ا', ٱ: 'ا', ى: 'ي', ء: '\u0674', '\u0654': '\u0674', '\u0655': '\u0674', '\u06E7': '\u06E6' };

// The letters a typed one stands for (المومنين for المؤمنين), and those that may be left out between any two:
// the hamza, and the small alef, waw and ya of the mushaf. ٱ is the alef of «ال», gone after ل (للوالدين); «~» a
// space that may be left out (لاحول); «^» a last ya that may be (ربي for ربِّ).
const HAMZA = '[\\u0674ؤئ]';
const TYPED = { ا: '[ا\\u0670\\u0674]', ه: '[هة]', ة: '[ةهت]', و: '[و\\u06E5ؤ]', ي: '[ي\\u06E6ئ]', ؤ: HAMZA, ئ: HAMZA, '\u0674': HAMZA, '\u0670': '[ا\\u0670]?', '\u06E5': '[و\\u06E5]?', '\u06E6': '[ي\\u06E6]?', ٱ: '[ا\\u0670\\u0674ل]', '~': ' ?', '^': '(?:ي|(?= |$))' };
const UNTYPED = '[\\u0670\\u0674\\u06E5\\u06E6]*';
const LONGEST = 200; // letters typed; more than that (a page pasted) adds nothing

const MARK = '[\\u0610-\\u061A\\u0640\\u064B-\\u0653\\u0656-\\u065F\\u06D6-\\u06E4\\u06E8-\\u06ED\\u08D3-\\u08FF\\u200B-\\u200F]';
const LAST = `(?!${MARK}*[\\u0621-\\u063F\\u0641-\\u064A\\u0670\\u0671])`; // no letter after it in the word

// What the mushaf spells its own way: [as written there, as it is typed].
const RULES = [
  [`و\\u0670\\u0653?(?:ا${LAST})?`, 'ا'], // ٱلصَّلَوٰةَ، ٱلرِّبَوٰاْ
  ['ى\\u0670\\u0653?(?=[\\u0621-\\u064A])', 'ا'], // هَدَىٰنَا
  [`و${MARK}*ا${LAST}`, 'و\u0670'], // يَدۡعُواْ (يدعو)، جَآءُو (جاءوا): the last alef may be left out
  [`ؤ${MARK}*ا\\u0652${LAST}`, '\u0674'], // جَزَٰٓؤُاْ
  [`[يى]${MARK}*\\u0655`, '\u0674'], // تِلۡقَآيِٕ
  [`ٱل(?=${MARK}*(?:\\u0670|ي\\u06E1ل))`, 'الل'], // ٱلَّيۡلِ، ٱلَّٰتِي
  [`و\\u064Eس(?=\\u06E1${MARK}*\\u0654${MARK}*ل)`, 'واس'], // وَسۡـَٔلُواْ
  [`ف\\u064Eس(?=\\u06E1${MARK}*\\u0654${MARK}*ل)`, 'فاس'],
  ['ﷺ', 'صلي الله عليه وسلم'],
];
const PARTS = new RegExp([...RULES.map(([r]) => `(${r})`), `(${MARK})`, '[^]'].join('|'), 'g');

// The letters of a text alone, each in one shape, with a space between words; `at`: where each stands in the text.
function letters(text) {
  let s = '';
  const at = [];
  for (const m of String(text).matchAll(PARTS)) {
    const [c] = m;
    const rule = m.indexOf(c, 1) - 1; // -2: none, a character of its own
    if (rule === RULES.length) continue; // a mark
    let put = ' ';
    if (rule >= 0) put = RULES[rule][1];
    else if (SAME[c]) put = SAME[c];
    else if (/[٠-٩]/.test(c)) put = String(c.charCodeAt(0) - 0x660);
    else if (/[\u0670\p{L}\p{N}]/u.test(c) && !/[\uFB50-\uFEFF]/.test(c)) put = c.toLowerCase(); // U+FC00…: the verse numbers
    // One space between words, and none after the calling «يا», which the mushaf joins to the name, nor after «و».
    if (put === ' ' && (!s || s.endsWith(' ') || /(^| )(?:[وف]?يا|و)$/.test(s))) continue;
    for (const x of put) {
      s += x;
      at.push(m.index);
    }
  }
  return { s, at };
}

// A text is read once: the search goes over all of them at every letter typed.
const known = new Map();
function read(text) {
  if (!known.has(text)) known.set(text, letters(text));
  return known.get(text);
}

// Where a word begins, with what may be joined to it: الصلاة، والصلاة، بالصلاة، للصلاة، يا حي، يَٰقَوۡمِ.
const START = `(?:^| )(?:[وف]?ي[ا\\u0670])?(?:[وف]?[بكلس]?(?:ال)?|[وف]?لل)${UNTYPED}`;
const AL = /^ٱل(?!(?:لهم|ذين)$)(?=...)/; // not that of اللهم، الذين

// What is typed, as letters.
const asked = (typed) =>
  letters(typed)
    .s.slice(0, LONGEST)
    .replace(/\u0674(?=ا)/g, '')
    .replace(/[^ ]{3,}?(?=الله(?: |$))|[^ ]{2,}?[^ ا](?=لله(?: |$))/g, '$& ') // استغفرالله، الحمدلله؛ لا وبالله
    .replace(/(^| )ا(?=لله(?: |$))/g, '$1\u0670') // «الحمد الله» for «الحمد لله»
    .replace(/(^| )ا(?=ل)/g, '$1ٱ') // «الوالدين» for «للوالدين»
    .replace(/(^| )[وف]?[لم]ا(?=[^ ]{2})/g, '$&~') // لاحول ولاقوة، ماشاء الله
    .replace(/(^| )((?:[وف]?يا|[وف])?(?:رب|صل))ي(?= |$)/g, '$1$2^') // ربي اغفر لي، اللهم صلي وسلم
    .trim();
const spelt = (w) => [...w].map((c) => TYPED[c] || c).join(UNTYPED);

// A word more loosely: ض for ظ (الضمأ، العضيم), ئ for أ (اسئلك), and without the last ya, which the mushaf leaves out
// (يَشۡفِينِ، ٱلدَّاعِ).
const LOOSE = /^ٱل|...ي$|[ضظؤئ\u0674]/;
const loose = (w) =>
  spelt(w.length > 3 ? w.replace(/ي$/, '^') : w)
    .replace(/[ضظ]/g, '[ضظ]')
    .split(HAMZA)
    .join('[\\u0674ؤئا]');
// And without the «ال» typed: «الصدقة» for «صدقة», «العلم» for «علمًا» and «علمك». But «العيد» is not «بعيد», nor «الوتر»
// «وترحمنا»; and a noun that had it ends in ة, not in ه: «القبلة» is not «قبله».
const looser = (w) => {
  if (!AL.test(w)) return new RegExp(`${START}(${loose(w)})`);
  const noun = loose(w.replace(AL, ''));
  const bare = `${noun.replace(/\[(?:ةهت|هة)\]$/, 'ة')}${UNTYPED}(?:ا|ي|ها|نا|[كه][من]?)?(?= |$)`;
  return new RegExp(`(?:^| )(?:[وف]?[بكلس]?ال|[وف]?لل|[وف]?(?=${UNTYPED}${bare}))${UNTYPED}(${noun})`);
};

// The place of a word in a text that was read, -1 when it is not there.
const place = (re, { s, at }) => {
  const m = re.exec(s);
  return m ? at[m.index + m[0].length - m[1].length] : -1;
};

// The search for what is typed: null when it has fewer than `least` letters, else a function from a text to
// [how near, the place in it], null when it is not there. How near: 0 the words as typed, 1 the last of them
// is the beginning of a longer one (as while typing), 2 all of them but apart, 3 more loosely, 3.5 the same but apart,
// 4 inside other words.
export function finder(typed, least = 1) {
  const q = asked(typed);
  if (q.length < least) return null;
  const words = q.split(' ');
  const from = (as) => new RegExp(`${START}(${as})`);
  const may = words.some((w) => LOOSE.test(w));
  const levels = [
    [0, [new RegExp(`${START}(${spelt(q)}${UNTYPED})(?= |$)`)]],
    [1, [from(spelt(q))]],
    [2, words.length > 1 ? words.map((w) => from(spelt(w))) : []],
    [3, may ? [from(words.map(loose).join(' '))] : []],
    [3.5, may ? words.map(looser) : []],
    [4, [new RegExp(`(${spelt(q)})`)]],
  ];
  return (text) => {
    const t = read(text);
    for (const [near, list] of levels) {
      let first = -1;
      for (const re of list) {
        const i = place(re, t);
        if (i < 0) {
          first = -1;
          break; // one of them is not there
        }
        if (first < 0 || i < first) first = i;
      }
      if (first >= 0) return [near, first];
    }
    return null;
  };
}

// For what is nowhere as typed (remembered with another word, or one too many): a function from a text to [how many of
// the letters typed are in the words it does not have, the place of the first it has], null when more than a third are.
export function nearest(typed) {
  const words = asked(typed).split(' ').filter(Boolean);
  const list = words.map((w) => [w.length, looser(w)]);
  const most = words.join('').length / 3;
  return (text) => {
    const t = read(text);
    let lost = 0;
    let first = -1;
    for (const [n, re] of list) {
      const i = place(re, t);
      if (i < 0) lost += n;
      else if (first < 0 || i < first) first = i;
      if (lost > most) return null;
    }
    return first < 0 ? null : [lost, first];
  };
}
