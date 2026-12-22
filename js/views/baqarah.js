// «سورة البقرة للرقية»: how to read al-Baqarah for one who is ill, a step to a page (js/views/pager.js):
// its virtue from the Sunnah, the steps the user follows, then today's reading: 48 pages, a pause
// to blow into the water after every two.

import { num } from '../dates.js';
import { state } from '../store.js';
import { today } from '../today.js';
import { renderPager } from './pager.js';

const PAGES = 48; // al-Baqarah fills pages 2–49 of the Madinah Mushaf
// al-Isra 45, from the Hafs Mushaf data.
const ISRA_45 = 'وَإِذَا قَرَأۡتَ ٱلۡقُرۡءَانَ جَعَلۡنَا بَيۡنَكَ وَبَيۡنَ ٱلَّذِينَ لَا يُؤۡمِنُونَ بِٱلۡأٓخِرَةِ حِجَابٗا مَّسۡتُورٗا ﰬ';

const day = () => {
  const k = today().key;
  if (state.baqarah?.day !== k) state.baqarah = { day: k, pages: 0 };
  return state.baqarah;
};

const ITEMS = [
  { id: 'bq-v1', title: 'فضل سورة البقرة', text: '«اقرؤوا سورة البقرة؛ فإن أخذها بركة، وتركها حسرة، ولا تستطيعها البَطَلة». قال معاوية بن سلّام: بلغني أن البطلة: السحرة.', ref: 'رواه مسلم' },
  { id: 'bq-v2', title: 'فضل سورة البقرة', text: '«لا تجعلوا بيوتكم مقابر، إن الشيطان ينفر من البيت الذي تُقرأ فيه سورة البقرة».', ref: 'رواه مسلم' },
  { id: 'bq-1', title: 'النية الصادقة', text: 'انوِ بها: الشفاء، وفكّ السحر، وطرد العارض، ورفع الحسد، والبركة، والتحصين. فالنية باب الفتح، وما نواه العبد وجده.' },
  { id: 'bq-2', title: 'دعاء قبل القراءة', text: '«اللهم ارزقني فضل سورة البقرة وبركتها، اللهم طهّر بها جسدي من السحر والحسد والعين والأمراض، اللهم اجعلها حصناً ودرعاً لي، اللهم اجعل كل حرف من سورة البقرة أقرؤه الآن ناراً وعذاباً على كل شيطان ساكن في جسدي أو خارج جسدي، اللهم صلّ وسلّم على نبينا محمد».', note: 'هذا الدعاء والطريقة كما وصلتنا، وهي من الاجتهاد في الرقية لا من نصوص السنة.' },
  { id: 'bq-3', title: 'الاستعاذة والبسملة', text: '«أعوذ بالله من الشيطان الرجيم، من همزه ونفخه ونفثه، بسم الله الرحمن الرحيم».' },
  { id: 'bq-4', title: 'اقرأ هذه الآية بصوت مسموع', quran: true, text: ISRA_45, ref: 'الإسراء: ٤٥' },
  { id: 'bq-5', title: 'طريقة النفث أثناء القراءة', text: 'جهّز جالون ماء (لترين أو ثلاثة)، وكلما أتممت قراءة صفحتين انفث في الماء ثلاث مرات (نفث مع رذاذ خفيف من الريق)، واستمر كذلك حتى تتم السورة كاملة. اجعل الماء قريباً من فمك بحيث يتساقط نفَسك فيه أثناء القراءة.' },
  // Counted in the mushaf's pages, two at a time.
  {
    id: 'bq-6',
    title: 'قراءة سورة البقرة',
    count: PAGES / 2,
    say: 'مرة واحدة في اليوم، وكل ضغطة صفحتان',
    told: 'انفث في الماء ٣ مرات',
    text: 'اقرأ السورة كاملة بصوت مسموع، وانفث في الماء بعد كل صفحتين.',
    textAt(n) {
      if (n >= PAGES / 2) return 'أتممت سورة البقرة اليوم، تقبّل الله منك وشفاك.';
      const from = 2 + n * 2;
      return `${n ? 'انفث في الماء ٣ مرات، ثم أكمل' : 'ابدأ'} من صفحة ${num(from)} إلى صفحة ${num(from + 1)} في مصحف المدينة، ثم اضغط.\n\nقرأت ${num(n * 2)} من ${num(PAGES)} صفحة.`;
    },
    get: () => Math.floor((day().pages || 0) / 2),
    put: (n) => (day().pages = Math.min(PAGES, n * 2)),
  },
].map((x) => ({ count: 1, ...x }));

export const render = (view) => renderPager(view, { id: 'baqarah', title: 'البقرة للرقية', back: '#/home', done: 'أتممت الرقية بسورة البقرة، تقبّل الله منك', items: ITEMS });
