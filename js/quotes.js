// The pieces the pages of rulings share (السفر، المسح على الخفين، الزكاة، رمضان، سجود السهو، أوقات
// النهي): a text of the books over the page it comes from, a verse of the mushaf, a question that
// opens on its short answer and its texts, and a supplication with its copy and share buttons.

import { icon } from './icons.js';
import { copyText, esc, haptic, shareText } from './ui.js';

// The name of a book; its page, «(ص ٦٧)», is not broken over two lines.
const named = (src) => esc(src).replace(/\([^()]*\)/g, '<span class="nw">$&</span>');
export const source = (q) => `<a class="q-src" href="${q.url}" target="_blank" rel="noopener"><span>${named(q.src)}</span> ${icon('chevron', 12)}</a>`;

// A verse in the mushaf's hand, between its own brackets; its end mark stays on the line of its last word.
export const verse = (text) => `<span class="hafs ayah"><span class="ayah-br">﴿</span>${esc(text).replace(/ ([\uFC00-\uFD1D])/g, '\u00A0$1')}<span class="ayah-br">﴾</span></span>`;

// `ayah`: a verse, named under it. Any other is the words of a book, whose page its name opens.
export const quote = (q) =>
  q.ayah
    ? `<figure class="q q-ayah"><p>${verse(q.ayah)}</p><figcaption>${esc(q.src)}</figcaption></figure>`
    : `<figure class="q"><blockquote>${esc(q.text)}</blockquote><figcaption>${source(q)}</figcaption></figure>`;

// A question: its answer in short (the app's words), a link to where the app helps with it, then the
// texts the answer is taken from. By `data-q` the search finds it in its page.
export const question = (c) => `<details class="card sahw-case" data-q="${esc(c.title)}">
  <summary><b>${esc(c.title)}</b>${icon('chevron', 16, 'muted')}</summary>
  ${c.answer ? `<p class="rl-answer">${esc(c.answer)}</p>` : ''}
  ${c.link ? `<a class="link rl-go" href="${c.link[0]}">${esc(c.link[1])} ${icon('chevron', 14)}</a>` : ''}
  <div class="rl-texts">${c.items.map(quote).join('')}</div>
</details>`;

export const questions = (title, list) => `<h3 class="section-title">${icon('question', 18)} ${esc(title)}</h3><section class="sahw-cases">${list.map(question).join('')}</section>`;

// A supplication: when it is said, its words, and its source. `ayah` is a verse said within it, kept
// in the mushaf's hand; `after` the words that follow the verse.
export const dua = (d) => `<section class="card rl-dua" data-dua="${d.id}">
  <header><b>${esc(d.title)}</b><span class="rl-acts"><button class="icon-btn" data-dua-copy aria-label="نسخ">${icon('copy', 18)}</button><button class="icon-btn" data-dua-share aria-label="مشاركة">${icon('share', 18)}</button></span></header>
  ${d.when ? `<small class="rl-when">${esc(d.when)}</small>` : ''}
  <p class="rl-text">${esc(d.text)}${d.ayah ? ` ${verse(d.ayah)} ` : ''}${d.after ? esc(d.after) : ''}</p>
  <figcaption>${source(d)}</figcaption>
</section>`;

// The words of a supplication as text (a verse's end marks become numbers in ui.js as it is copied).
const duaText = (d) => [d.text, d.ayah && `﴿${d.ayah}﴾`, d.after].filter(Boolean).join(' ');

// The copy and share buttons of the supplications in `list`; true when the tap was on one.
export function duaTap(e, list) {
  const b = e.target.closest('[data-dua-copy], [data-dua-share]');
  if (!b) return false;
  const d = list.find((x) => x.id === b.closest('[data-dua]').dataset.dua);
  if (!d) return false;
  haptic();
  const text = `${duaText(d)}\n\n${d.title} — ${d.src}`;
  if (b.matches('[data-dua-copy]')) copyText(text);
  else shareText(text);
  return true;
}

export const QUOTES_NOTE = '<p class="hint center">النصوص منقولة بألفاظها من كتب المكتبة الشاملة، ويفتح كل مصدر صفحته فيها. وفي بعض المسائل خلاف بين العلماء، فاسأل من تثق بعلمه.</p>';
