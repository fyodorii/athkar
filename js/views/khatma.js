// «الختمات»: khatmas made with a plan — a range of the mushaf (by juz, pages or surahs), the
// days it is read over, the weekdays of reading and the day's wird — each with where its reading
// has reached.

import { amount, counted, fieldNum, gregText, hijri, HIJRI_MONTHS, num, WEEKDAYS } from '../dates.js';
import { icon } from '../icons.js';
import { ALL_WEEK, commitment, juzOf, KHATMA_COLOR_NAMES, KHATMA_COLORS, khatmaInfo } from '../khatma.js';
import { dayKey } from '../prayer.js';
import { JUZ, pageEnd, PAGES, pageStart, SURAH_END, SURAHS } from '../quran-data.js';
import { save, state, uid } from '../store.js';
import { today } from '../today.js';
import { confirmSheet, esc, haptic, openSheet, pageHeader, ring, toast } from '../ui.js';

export { juzOf };

const dateOf = (ms) => {
  const d = new Date(ms);
  return gregText({ y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() });
};
const pagesWord = (n) => counted(n, 'صفحة واحدة', 'صفحتان', 'صفحات', 'صفحة');
// A day's wird in words: whole juz where it comes out even, pages otherwise.
const wirdWord = (i) => (!i.juzPer ? pagesWord(i.per) : counted(i.juzPer, 'جزء واحد', 'جزءان', 'أجزاء', 'جزءاً'));
const weekWord = (week) => (week.length === 7 ? 'كل يوم' : week.map((d) => WEEKDAYS[d].replace('ال', '')).join('، '));

export function render(view) {
  const find = (id) => state.khatmas.find((k) => k.id === id);

  const verse = (x) => `${x.name}:\u00a0${num(x.ayah)}`; // never parted at a line's end

  // A khatma made before plans were kept is taken to be on schedule from here on.
  const madeAt = (k) => {
    if (!k.createdAt) {
      const i = khatmaInfo(k);
      k.createdAt = Date.now() - (i.done ? i.wirds : i.no - 1) * 86400000 * (7 / i.week.length);
    }
    return k.createdAt;
  };

  // The card: name and edit, the range by its verses, how the reading stands against the
  // plan, then the current wird from its first verse to its last.
  const card = (k) => {
    const i = khatmaInfo(k);
    madeAt(k);
    const c = commitment(k);
    const sessions = (n) => counted(n, 'جلسة واحدة', 'جلستان', 'جلسات', 'جلسة');
    const status = i.done ? ['ok', 'أتممت الختمة'] : c > 0 ? ['ok', `متقدم (${sessions(c)})`] : c < 0 ? ['late', `متأخر (${sessions(-c)})`] : ['ok', 'منتظم'];
    const inWird = Math.max(0, Math.min(1, (i.pos - i.wirdFrom) / (i.wirdTo - i.wirdFrom + 1)));
    return `<section class="card kh" data-k="${k.id}" style="--kc:${i.color};--kd:${i.deep}">
      <div class="kh-head"><b>${esc(k.name)}</b><button class="icon-btn" data-more aria-label="تعديل الختمة">${icon('edit', 20)}</button></div>
      <div class="kh-row"><span>نطاق الختمة</span><b>(${verse(pageStart(i.from))}) إلى (${verse(pageEnd(i.to))})</b></div>
      <div class="kh-commit">
        <div class="kh-row"><span>الالتزام</span><b class="${status[0]}">${status[1]}</b></div>
        <span class="kh-ring">${ring(i.read / i.total, 52, 5)}<b>${num(Math.round((i.read / i.total) * 100))}٪</b></span>
      </div>
      ${
        i.done
          ? `<p class="kh-plan">تقبّل الله منك. ${pagesWord(i.total)} في ${counted(i.wirds, 'ورد واحد', 'وردين', 'أوراد', 'ورداً')}.</p>
             <button class="btn primary wide" data-again>${icon('reset', 20)} ابدأها من جديد</button>`
          : `<p class="kh-now">الوِرد الحالي (${num(i.no)}) <small>من ${num(i.wirds)} • ${wirdWord(i)} • ${weekWord(i.week)}</small></p>
             <div class="kh-wird">
               <span class="kh-mark">${icon('bookmarkOn', 26)}<b>${verse(pageStart(i.pos))}</b></span>
               <div class="kh-bar"><i style="width:${inWird * 100}%"></i></div>
               <div class="kh-ends"><span>${verse(pageStart(i.wirdFrom))}<small>ص ${num(i.wirdFrom)}</small></span><span>${verse(pageEnd(i.wirdTo))}<small>ص ${num(i.wirdTo)}</small></span></div>
             </div>
             <div class="kh-btns"><button class="btn primary" data-wird>${icon('check', 20)} أتممت الورد</button><button class="btn ghost" data-mark>${icon('bookmark', 20)} وين وصلت</button></div>`
      }
    </section>`;
  };

  const draw = () => {
    view.innerHTML = `
      ${pageHeader('الختمات', { back: '#/home', actions: `<button class="icon-btn primary" data-new aria-label="إنشاء ختمة">${icon('plus', 22)}</button>` })}
      ${state.khatmas.map(card).join('') || `<div class="empty"><div class="empty-art">${icon('quran', 44)}</div><b>لا ختمات</b><p>أنشئ ختمة بنطاقها ومدتها، وسجّل كل يوم وردك.</p></div>`}
      <button class="btn ghost wide" data-new>${icon('plus', 20)} إنشاء ختمة</button>
      ${
        state.khatmaLog.length
          ? `<section class="group kh-log"><h4>سجلّ الختمات</h4>
          ${[...state.khatmaLog]
            .reverse()
            .map((h) => `<div class="row"><span class="row-icon">${icon(h.done ?? h.pages >= PAGES ? 'check' : 'quran', 20)}</span><span class="row-label">${esc(h.name || 'ختمة')}<small>${h.start ? `${dateOf(h.start)} – ` : ''}${dateOf(h.end)}</small></span><span class="row-value">${h.done ?? h.pages >= PAGES ? 'تامة' : pagesWord(h.pages)}</span></div>`)
            .join('')}</section>`
          : ''
      }
      <p class="hint center">ما تسجّله من الصفحات يُضاف إلى ورد التلاوة في متابعة اليوم.</p>`;
  };

  // Reading up to `page`: moves the place, and counts the pages in today's wird.
  const reach = (k, page) => {
    const i = khatmaInfo(k);
    const added = Math.max(0, page - i.pos + 1);
    if (!k.startedAt) k.startedAt = Date.now();
    k.pos = page + 1;
    k.read = Math.max(k.read || 0, page);
    if (added) {
      const day = (state.worship[dayKey(today().day)] ??= {});
      day.quran = Math.min(999, (day.quran || 0) + added);
    }
    save();
    draw();
    haptic(30);
    toast(khatmaInfo(k).done ? `${icon('check', 18)} أتممت الختمة، تقبّل الله منك` : `${icon('check', 18)} سُجّلت صفحة ${num(page)}${added ? ` • ${num(added)} في ورد اليوم` : ''}`);
  };

  // The last page read, picked by hand.
  const mark = (k) => {
    const i = khatmaInfo(k);
    let page = i.pos;
    const clamp = (p) => Math.min(i.to, Math.max(i.from, p));
    openSheet(
      `<p class="sheet-sub">آخر صفحة قرأتها في «${esc(k.name)}»</p>
       <div class="kh-pick">
         <button class="icon-btn" data-d="-1" aria-label="أقل">${icon('minus', 22)}</button>
         <b data-page></b>
         <button class="icon-btn" data-d="1" aria-label="أكثر">${icon('plus', 22)}</button>
       </div>
       <input class="kh-range" type="range" min="${i.from}" max="${i.to}" step="1" value="${page}" data-range aria-label="الصفحة">
       <div class="sheet-actions"><button class="btn primary" data-ok>سجّل</button></div>`,
      (el, close) => {
        const show = () => {
          el.querySelector('[data-page]').innerHTML = `صفحة ${num(page)}<small>${verse(pageEnd(page))}</small>`;
          el.querySelector('[data-range]').value = page;
        };
        show();
        el.addEventListener('click', (e) => {
          const d = e.target.closest('[data-d]');
          if (d) {
            page = clamp(page + Number(d.dataset.d));
            haptic();
            return show();
          }
          if (!e.target.closest('[data-ok]')) return;
          close();
          reach(k, page);
        });
        el.addEventListener('input', (e) => {
          if (!e.target.matches('[data-range]')) return;
          page = Number(e.target.value);
          show();
        });
      },
      { title: 'وين وصلت؟' }
    );
  };

  // Ends a khatma into the log (if anything was read) and starts it over.
  const restart = (k) => {
    const i = khatmaInfo(k);
    if (i.read > 0) state.khatmaLog.push({ name: k.name, start: k.startedAt, end: Date.now(), pages: i.read, done: i.done });
    Object.assign(k, { pos: i.from, read: i.from - 1, startedAt: 0, createdAt: Date.now() });
    save();
    draw();
  };

  // Making a khatma, or changing one: its mark, name, range, days and weekdays.
  const edit = (k) => {
    const h = hijri(today().day, state.settings.hijriAdjust);
    const f = k
      ? { color: k.color || 'blue', name: k.name, mode: 'page', from: khatmaInfo(k).from, to: khatmaInfo(k).to, span: khatmaInfo(k).span, week: [...khatmaInfo(k).week] }
      : { color: 'teal', name: `ختمتي - ${num(h.day)} ${HIJRI_MONTHS[h.month - 1]}`, mode: 'juz', from: 1, to: PAGES, span: 30, week: [...ALL_WEEK] };
    // The range in each mode's own units, kept in step with the pages.
    const juzRange = () => [juzOf(f.from), juzOf(f.to)];
    const suraOf = (p, end) => {
      let s = 0;
      if (end) while (s < 113 && SURAH_END[s] < p) s++;
      else while (s < 113 && SURAHS[s + 1][1] <= p) s++;
      return s + 1;
    };
    openSheet(
      `<form class="form kh-form" data-form></form>`,
      (el, close) => {
        const form = el.querySelector('form');
        const drawForm = () => {
          form.innerHTML = `
            <div class="kh-colors" data-colors>
              ${Object.entries(KHATMA_COLORS).map(([id, c]) => `<button type="button" data-c="${id}" style="--kc:${c}" aria-label="${KHATMA_COLOR_NAMES[id]}" aria-pressed="false">${icon('bookmark', 30)}</button>`).join('')}
            </div>
            <label class="field"><input name="name" maxlength="40" required value="${esc(f.name)}" aria-label="اسم الختمة"></label>
            <div class="field"><span>${icon('quran', 18)} نطاق الختمة</span>
              <div class="seg-mini wide" data-mode>
                ${[['juz', 'بالأجزاء'], ['page', 'بالصفحات'], ['sura', 'بالسور']].map(([m, l]) => `<button type="button" class="${f.mode === m ? 'on' : ''}" data-m="${m}">${l}</button>`).join('')}
              </div>
              ${
                f.mode === 'juz'
                  ? ['from', 'to'].map((x) => `<label class="kh-slide"><b></b><input type="range" min="1" max="30" data-juz="${x}"></label>`).join('')
                  : f.mode === 'page'
                    ? `<div class="kh-two">${[['from', 'من صفحة'], ['to', 'إلى صفحة']].map(([x, l]) => `<label>${l}<input inputmode="numeric" maxlength="4" autocomplete="off" data-page="${x}"></label>`).join('')}</div>`
                    : `<div class="kh-two">${[['from', 'من سورة'], ['to', 'إلى سورة']].map(([x, l]) => `<label>${l}<select data-sura="${x}">${SURAHS.map((s, i) => `<option value="${i + 1}">${num(i + 1)}. ${s[0]}</option>`).join('')}</select></label>`).join('')}</div>`
              }
              <small class="kh-sum"></small>
            </div>
            <div class="row"><span class="row-icon">${icon('clock', 20)}</span><span class="row-label">المدة (الأيام)</span>
              <div class="stepper" data-span><button type="button" data-d="-1" aria-label="إنقاص">−</button><b></b><button type="button" data-d="1" aria-label="زيادة">+</button></div></div>
            <div class="row"><span class="row-icon">${icon('calendar', 20)}</span><span class="row-label">أيام القراءة<small data-days></small></span></div>
            <div class="chips kh-week" data-week>${ALL_WEEK.map((d) => `<button type="button" class="chip-opt" data-w="${d}">${WEEKDAYS[d].replace('ال', '')}</button>`).join('')}</div>
            <div class="row"><span class="row-icon">${icon('bookOpen', 20)}</span><span class="row-label">كمية الوِرد (الجلسة)</span><span class="row-value kh-per"></span></div>
            <div class="sheet-actions"><button class="btn primary" type="submit">${k ? 'حفظ' : 'إنشاء'}</button></div>`;
          show();
        };
        const setRange = (from, to) => {
          f.from = Math.max(1, Math.min(PAGES, from));
          f.to = Math.max(f.from, Math.min(PAGES, to));
        };
        // What was chosen, shown in place. The form drawn again would drop the finger off a slider after its first
        // step, and lose the tap that ends the typing of a page («حفظ» pressed straight after it).
        const show = () => {
          const [ja, jb] = juzRange();
          for (const s of form.querySelectorAll('[data-juz]')) {
            const [v, word] = s.dataset.juz === 'from' ? [ja, 'من'] : [jb, 'إلى'];
            s.value = v;
            s.previousElementSibling.textContent = `${word}: الجزء ${num(v)}`;
          }
          for (const p of form.querySelectorAll('[data-page]')) p.value = fieldNum(f[p.dataset.page]);
          for (const s of form.querySelectorAll('[data-sura]')) s.value = s.dataset.sura === 'from' ? suraOf(f.from) : suraOf(f.to, true);
          for (const b of form.querySelectorAll('[data-c]')) {
            const on = b.dataset.c === f.color;
            if (on === (b.getAttribute('aria-pressed') === 'true')) continue;
            b.classList.toggle('on', on);
            b.setAttribute('aria-pressed', on);
            b.innerHTML = icon(on ? 'bookmarkOn' : 'bookmark', 30);
          }
          for (const b of form.querySelectorAll('[data-w]')) b.classList.toggle('on', f.week.includes(Number(b.dataset.w)));
          form.querySelector('.kh-sum').textContent = `${pagesWord(f.to - f.from + 1)}: من صفحة ${num(f.from)} إلى ${num(f.to)}`;
          form.querySelector('[data-span] b').textContent = num(f.span);
          form.querySelector('[data-days]').textContent = weekWord(f.week);
          form.querySelector('.kh-per').textContent = wirdWord(khatmaInfo({ from: f.from, to: f.to, span: f.span }));
        };
        // A page as it was typed: when its field is left, and at a tap elsewhere, after which the iPhone may leave
        // the cursor where it was.
        const takePage = (t) => {
          if (!t?.matches('[data-page]')) return;
          const v = Math.min(PAGES, Math.max(1, Math.round(amount(t.value))));
          t.dataset.page === 'from' ? setRange(v, Math.max(v, f.to)) : setRange(Math.min(f.from, v), v);
        };
        drawForm();
        form.addEventListener('click', (e) => {
          const c = e.target.closest('[data-c]');
          const m = e.target.closest('[data-m]');
          const sp = e.target.closest('[data-span] [data-d]');
          const w = e.target.closest('[data-w]');
          takePage(document.activeElement);
          if (c) f.color = c.dataset.c;
          else if (m) {
            f.mode = m.dataset.m;
            // The range snaps to whole juz or whole surahs when counted in them.
            if (f.mode === 'juz') setRange(JUZ[juzOf(f.from) - 1], (JUZ[juzOf(f.to)] || PAGES + 1) - 1);
            if (f.mode === 'sura') setRange(SURAHS[suraOf(f.from) - 1][1], SURAH_END[suraOf(f.to, true) - 1]);
            return drawForm();
          } else if (sp) f.span = Math.max(1, Math.min(730, f.span + Number(sp.dataset.d)));
          else if (w) {
            const d = Number(w.dataset.w);
            f.week = f.week.includes(d) ? f.week.filter((x) => x !== d) : [...f.week, d].sort();
            if (!f.week.length) f.week = [d];
          } else return;
          show();
        });
        form.addEventListener('input', (e) => {
          const t = e.target;
          if (t.name === 'name') f.name = t.value;
          else if (t.dataset.juz) {
            let [a, b] = juzRange();
            if (t.dataset.juz === 'from') a = Number(t.value), (b = Math.max(a, b));
            else b = Number(t.value), (a = Math.min(a, b));
            setRange(JUZ[a - 1], (JUZ[b] || PAGES + 1) - 1);
            // As in the mushaf: a juz a day.
            f.span = b - a + 1;
            show();
          }
        });
        form.addEventListener('change', (e) => {
          const t = e.target;
          if (t.dataset.page) takePage(t);
          else if (t.dataset.sura) {
            let [a, b] = [suraOf(f.from), suraOf(f.to, true)];
            if (t.dataset.sura === 'from') a = Number(t.value), (b = Math.max(a, b));
            else b = Number(t.value), (a = Math.min(a, b));
            setRange(SURAHS[a - 1][1], SURAH_END[b - 1]);
          } else return;
          show();
        });
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const name = f.name.trim();
          if (!name) return;
          takePage(document.activeElement);
          const isNew = !k;
          const data = { name, color: f.color, from: f.from, to: f.to, span: f.span, week: f.week, remind: '' };
          if (k) {
            Object.assign(k, data);
            // A changed range keeps the place where it still falls inside it.
            k.pos = Math.max(f.from, Math.min(f.to + 1, k.pos || f.from));
            k.read = Math.max(f.from - 1, Math.min(f.to, k.read || 0));
          } else state.khatmas.push((k = { id: uid(), ...data, pos: f.from, read: f.from - 1, startedAt: 0, createdAt: Date.now() }));
          save();
          close();
          draw();
          toast(`${icon('check', 18)} ${isNew ? 'أُنشئت الختمة' : 'حُفظت الختمة'}`);
        });
      },
      { title: k ? 'تعديل الختمة' : 'إنشاء ختمة' }
    );
  };

  const menu = (k) => {
    openSheet(
      `<div class="menu">
         <button data-a="edit">${icon('edit', 20)} تعديل الختمة<small>الاسم والنطاق والمدة وأيام القراءة</small></button>
         <button data-a="juz">${icon('reset', 20)} ابدأ من أول الجزء<small>إذا انقطع خيطك، وتقدّمك لا ينقص</small></button>
         <button data-a="again">${icon('reset', 20)} ابدأها من جديد<small>والحالية تُحفظ في السجل</small></button>
         <button class="danger" data-a="del">${icon('trash', 20)} حذف الختمة</button>
       </div>`,
      (el, close) =>
        el.addEventListener('click', async (e) => {
          const a = e.target.closest('[data-a]')?.dataset.a;
          if (!a) return;
          close();
          const i = khatmaInfo(k);
          if (a === 'edit') return edit(k);
          if (a === 'juz') {
            k.pos = Math.max(i.from, JUZ[juzOf(i.pos) - 1]);
            save();
            draw();
            return toast(`${icon('check', 18)} تبدأ من صفحة ${num(k.pos)}، الجزء ${num(juzOf(k.pos))}`);
          }
          if (a === 'again') {
            if (i.read > 0 && !i.done && !(await confirmSheet('تبدأ هذه الختمة من أولها؟ ما قرأته يُحفظ في السجل.', { ok: 'ابدأ من جديد', danger: false }))) return;
            return restart(k);
          }
          if (a === 'del' && (await confirmSheet(`حذف «${k.name}»؟`))) {
            state.khatmas = state.khatmas.filter((x) => x !== k);
            save();
            draw();
          }
        }),
      { title: k.name }
    );
  };

  draw();
  view.onclick = (e) => {
    if (e.target.closest('[data-new]')) return edit(null);
    const k = find(e.target.closest('[data-k]')?.dataset.k);
    if (!k) return;
    if (e.target.closest('[data-wird]')) return reach(k, khatmaInfo(k).wirdTo);
    if (e.target.closest('[data-mark]')) return mark(k);
    if (e.target.closest('[data-again]')) return restart(k);
    if (e.target.closest('[data-more]')) menu(k);
  };
  return { destroy: () => (view.onclick = null) };
}
