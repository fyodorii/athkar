// «العدّاد»: a quiet counter, one dhikr to a page. A tap anywhere counts; a swipe moves to the
// next dhikr (or stay on one page, from the settings). Its adhkar are the tasbeeh's list, and one
// added from the adhkar of the Book and Sunnah with a number buzzes on reaching it.

import { amount, fieldNum, num } from '../dates.js';
import { icon } from '../icons.js';
import { save, state } from '../store.js';
import { tick, unlockAudio } from '../timers.js';
import { $, confirmSheet, esc, haptic, hapticSwitch, isUthmani, openSheet, script, shorten, toast, toggle } from '../ui.js';
import { movePhrase, pickForTasbeeh, tasbeehList } from './adhkar.js';

const SIZES = [['auto', 'تلقائي'], ['xs', 'صغير جداً', 24], ['s', 'صغير', 30], ['m', 'متوسط', 36], ['l', 'كبير', 44], ['xl', 'كبير جداً', 54]];
const OPACITY = [100, 80, 60, 40, 20, 10];
const ALERTS = [[33, 'كل ٣٣'], [100, 'كل ١٠٠'], [-1, 'مخصص…'], [0, 'بدون اهتزاز']];

const cfg = () => {
  state.counter ??= {};
  const c = state.counter;
  c.counts ??= {};
  c.i ??= 0;
  c.vib ??= true;
  c.alertEvery ??= 33;
  c.opacity ??= 100;
  c.size ??= 'auto';
  c.mode ??= 'pages';
  c.mute ??= true;
  return c;
};

const list = () => tasbeehList();
const countOf = (text) => cfg().counts[text] || 0;
const total = () => list().reduce((n, x) => n + countOf(x), 0);
const goalOf = (text) => state.tasbeeh.goals?.[text] || 0; // the number a ma'thur dhikr came with
const goalText = (n, goal) => (n >= goal ? `${icon('check', 14)} أتممت ${num(goal)}` : `من ${num(goal)}`);
const sizeOf = (text) => {
  const s = SIZES.find(([k]) => k === cfg().size);
  if (s?.[2]) return s[2];
  return text.length > 140 ? 24 : text.length > 80 ? 28 : text.length > 40 ? 34 : 40; // the longer, the smaller
};

let redraw = null; // the open counter page, to show a change of its settings

// «إعدادات العدّاد», from the counter's menu or from the app's settings.
export function counterSettings() {
  const c = cfg();
  const cur = () => list()[c.i] || list()[0] || '';
  const chips = (name, opts, val) =>
    `<div class="chips wrap" data-chip="${name}">${opts.map(([v, l]) => `<button class="chip-opt ${String(v) === String(val) ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>`;
  openSheet(
    `<div data-body></div>`,
    (el) => {
      const body = el.querySelector('[data-body]');
      let other = false; // «مخصص…» was tapped: its number is asked for
      const drawS = () => {
        const custom = ![33, 100, 0].includes(c.alertEvery);
        body.innerHTML = `
          <div class="ct-preview"><p class="${isUthmani(cur()) ? 'hafs' : ''}" style="font-size:${Math.min(28, sizeOf(cur()))}px">${esc(cur())}</p><b style="opacity:${c.opacity / 100}">${num(countOf(cur()))}</b><small>معاينة</small></div>
          <div class="group ct-group">
            <div class="row"><span class="row-label">الاهتزاز مع كل عدّة</span>${toggle('vib', c.vib, 'الاهتزاز مع كل عدّة')}</div>
            <div class="row"><span class="row-label">صوت العدّ<small>لا يُسمع والجوال على الصامت</small></span>${toggle('sound', !c.mute, 'صوت العدّ')}</div>
          </div>
          <h4 class="sheet-sub">تنبيه كل</h4>
          ${chips('alert', ALERTS.map(([v, l]) => [v, v === -1 && custom ? `كل ${num(c.alertEvery)}` : l]), custom || other ? -1 : c.alertEvery)}
          ${other ? `<form class="alert-add"><input name="n" inputmode="numeric" maxlength="6" autocomplete="off" aria-label="كل كم عدّة يهتز الجوال؟" placeholder="كل كم عدّة؟ مثل ${num(50)}" value="${fieldNum(custom ? c.alertEvery : '')}"><button class="btn primary" type="submit">حفظ</button></form>` : ''}
          <h4 class="sheet-sub">حجم خط الذكر</h4>
          ${chips('size', SIZES.map(([k, l]) => [k, l]), c.size)}
          <h4 class="sheet-sub">وضوح الرقم</h4>
          ${chips('opacity', OPACITY.map((v) => [v, `${num(v)}٪`]), c.opacity)}
          <h4 class="sheet-sub">شكل القسم</h4>
          <div class="seg-mini wide" data-mode>
            <button class="${c.mode === 'pages' ? 'on' : ''}" data-v="pages">صفحات</button>
            <button class="${c.mode !== 'pages' ? 'on' : ''}" data-v="page">صفحة واحدة</button>
          </div>
          <p class="hint">«صفحات»: اسحب يميناً أو يساراً، أو استعمل الأسهم أسفل العدّاد. «صفحة واحدة»: ذكر واحد، وتختار غيره من القائمة.</p>`;
      };
      drawS();
      const changed = () => {
        save();
        redraw?.();
        drawS();
      };
      body.addEventListener('submit', (e) => {
        e.preventDefault();
        const n = Math.round(amount(e.target.n.value));
        if (!n) return toast('اكتب عدداً');
        c.alertEvery = n;
        other = false;
        changed();
      });
      body.addEventListener('change', (e) => {
        if (e.target.name === 'n') return;
        if (e.target.name === 'vib') c.vib = e.target.checked;
        if (e.target.name === 'sound') {
          c.mute = !e.target.checked;
          if (!c.mute) {
            unlockAudio();
            tick();
          }
        }
        changed();
      });
      body.addEventListener('click', (e) => {
        const m = e.target.closest('[data-mode] [data-v]');
        if (m) c.mode = m.dataset.v;
        const ch = e.target.closest('[data-chip] [data-v]');
        if (ch) {
          const name = ch.closest('[data-chip]').dataset.chip;
          if (name === 'size') c.size = ch.dataset.v;
          if (name === 'opacity') c.opacity = Number(ch.dataset.v);
          if (name === 'alert') {
            other = Number(ch.dataset.v) === -1;
            if (other) {
              drawS();
              return body.querySelector('.alert-add input').focus();
            }
            c.alertEvery = Number(ch.dataset.v);
          }
        }
        if (m || ch) changed();
      });
    },
    { title: 'إعدادات العدّاد' }
  );
}

export function render(view) {
  const c = cfg();
  c.i = Math.max(0, Math.min(list().length - 1, c.i));
  const cur = () => list()[c.i] || '';

  let left = false; // a sheet still open after leaving must not draw the counter over the next page
  const draw = () => {
    if (left) return;
    const items = list();
    const n = countOf(cur());
    view.innerHTML = `
      <section class="ct" data-area>
        <div class="ct-top" data-ui>
          <a class="ct-btn" data-back href="#/home" aria-label="رجوع">${icon('back', 22)}</a>
          <span class="ct-title">العدّاد<small>${items.length > 1 ? `${num(c.i + 1)} من ${num(items.length)}` : items.length ? 'ذكر واحد' : 'القائمة فارغة'}</small></span>
          <span class="ct-top-end">
            <button class="ct-btn" data-list aria-label="قائمة الأذكار">${icon('rows', 21)}</button>
            <button class="ct-btn" data-more aria-label="المزيد">${icon('more', 22)}</button>
          </span>
        </div>
        <label class="ct-tap" ${c.vib && state.settings.haptics ? `for="${hapticSwitch()}"` : ''}>
          <p class="ct-text${isUthmani(cur()) ? ' hafs' : ''}" data-text style="font-size:${sizeOf(cur())}px">${esc(cur()) || '<small>أضف ذكراً من «قائمة الأذكار» أعلى الشاشة</small>'}</p>
          <b class="ct-num" data-num style="opacity:${c.opacity / 100}">${num(n)}</b>
          ${goalOf(cur()) ? `<small class="ct-goal" data-goal>${goalText(n, goalOf(cur()))}</small>` : ''}
        </label>
        <div class="ct-bar" data-ui>
          <button class="ct-btn" data-go="-1" ${c.mode === 'pages' && items.length > 1 ? '' : 'disabled'} aria-label="الذكر السابق">${icon('back', 22)}</button>
          ${c.mode === 'pages' && items.length > 1 && items.length <= 12 ? `<div class="ct-dots">${items.map((_, k) => `<i class="${k === c.i ? 'on' : ''}"></i>`).join('')}</div>` : `<span class="ct-sum-mini">المجموع <b>${num(total())}</b></span>`}
          <button class="ct-btn" data-reset aria-label="تصفير">${icon('reset', 21)}</button>
          <button class="ct-btn" data-go="1" ${c.mode === 'pages' && items.length > 1 ? '' : 'disabled'} aria-label="الذكر التالي">${icon('chevron', 22)}</button>
        </div>
      </section>`;
    // A long dhikr on a small screen: smaller until it fits whole, never cut.
    const t = $('.ct-text', view);
    let size = parseFloat(t.style.fontSize);
    while (t.scrollHeight > t.clientHeight + 1 && size > 17) t.style.fontSize = `${(size -= 1)}px`;
  };
  redraw = draw;
  draw();

  const count = () => {
    const text = cur();
    if (!text) return;
    if (!c.mute) {
      unlockAudio();
      tick();
    }
    c.counts[text] = countOf(text) + 1;
    save();
    const n = c.counts[text];
    $('[data-num]', view).textContent = num(n);
    const every = c.alertEvery;
    const goal = goalOf(text);
    if (goal) $('[data-goal]', view).innerHTML = goalText(n, goal);
    if (goal && n === goal) {
      haptic(300, true, true);
      toast(`${icon('check', 18)} أتممت ${num(n)}، تقبّل الله منك`);
    } else if (every > 0 && n % every === 0) {
      haptic(300, true, true);
      toast(`${icon('check', 18)} ${num(n)}`);
    } else if (c.vib && navigator.vibrate) haptic(10); // the iPhone ticks through the label
  };

  const go = (d) => {
    const n = list().length;
    if (n < 2) return;
    c.i = (c.i + d + n) % n;
    save();
    draw();
  };

  const reset = () => {
    c.counts[cur()] = 0;
    save();
    draw();
    haptic(30);
  };

  const editSheet = (old) => {
    openSheet(
      `<form class="form ct-form">
        <label class="field"><span>${old ? 'الذكر' : 'أضف ذكراً جديداً'}</span><textarea class="${script(old)}" name="text" rows="3" required>${esc(old || '')}</textarea></label>
        <div class="sheet-actions"><button class="btn primary" type="submit">${old ? 'حفظ' : 'أضف'}</button><button class="btn ghost" type="button" data-close>إلغاء</button></div>
      </form>`,
      (el, close) => {
        const f = el.querySelector('form');
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const text = f.text.value.trim();
          if (!text) return;
          const l = list();
          if (text !== old && l.includes(text)) return toast('هذا الذكر في القائمة من قبل');
          if (old) {
            const k = l.indexOf(old);
            if (k >= 0) l[k] = text;
            movePhrase(old, text);
          } else {
            l.push(text);
            c.i = l.length - 1;
          }
          save();
          close();
          draw();
        });
        setTimeout(() => f.text.focus(), 250);
      },
      { title: old ? 'تعديل الذكر' : 'أضف ذكراً' }
    );
  };

  const listSheet = () => {
    openSheet(
      `<div data-body></div>`,
      (el, close) => {
        const body = el.querySelector('[data-body]');
        const drawList = () => {
          body.innerHTML = `
            <div class="ct-list-tools"><button class="btn ghost" data-add>${icon('plus', 18)} أضف ذكراً</button><button class="btn ghost" data-all>${icon('reset', 18)} تصفير الكل</button></div>
            <button class="btn ghost wide ct-mathur" data-mathur>${icon('book', 18)} أضف من الأذكار المأثورة</button>
            <div class="menu ct-list">${list()
              .map((x, k) => `<div class="ct-row ${k === c.i ? 'on' : ''}" data-k="${k}"><span class="${isUthmani(x) ? 'pick-q' : ''}">${esc(x)}</span><b>${num(countOf(x))}</b><button class="icon-btn ghost sm" data-act="${k}" aria-label="خيارات">${icon('more', 18)}</button></div>`)
              .join('')}</div>
            <p class="hint center">اضغط على الذكر لفتحه، ومن «⋯» تعديله أو تصفيره أو حذفه.</p>
            <div class="ct-total"><small>المجموع</small><b>${num(total())}</b></div>`;
        };
        drawList();
        body.addEventListener('click', async (e) => {
          if (e.target.closest('[data-add]')) {
            close();
            return editSheet();
          }
          if (e.target.closest('[data-mathur]')) {
            close();
            return addMathur();
          }
          if (e.target.closest('[data-all]')) {
            if (!(await confirmSheet('تصفير عدّاد كل الأذكار؟', { ok: 'تصفير' }))) return;
            c.counts = {};
            save();
            draw();
            return drawList();
          }
          const a = e.target.closest('[data-act]');
          if (a) {
            const x = list()[Number(a.dataset.act)];
            openSheet(
              `<div class="menu"><button data-o="edit">${icon('edit', 20)} تعديل</button><button data-o="zero">${icon('reset', 20)} تصفير العدّاد</button><button data-o="del" class="danger">${icon('trash', 20)} حذف</button></div>`,
              (m, closeM) => {
                m.addEventListener('click', async (ev) => {
                  const o = ev.target.closest('[data-o]')?.dataset.o;
                  if (!o) return;
                  closeM();
                  if (o === 'edit') {
                    close();
                    return editSheet(x);
                  }
                  if (o === 'zero') c.counts[x] = 0;
                  if (o === 'del') {
                    if (list().length < 2) return toast('يبقى ذكر واحد على الأقل');
                    if (!(await confirmSheet('حذف هذا الذكر من القائمة؟'))) return;
                    list().splice(list().indexOf(x), 1);
                    movePhrase(x, '');
                    c.i = Math.min(c.i, list().length - 1);
                  }
                  save();
                  draw();
                  drawList();
                });
              },
              { title: shorten(x, 39) }
            );
            return;
          }
          const row = e.target.closest('[data-k]');
          if (row) {
            c.i = Number(row.dataset.k);
            save();
            close();
            draw();
          }
        });
      },
      { title: 'قائمة الأذكار' }
    );
  };

  const settingsSheet = () => counterSettings();

  // The first of those added opens.
  const addMathur = () =>
    pickForTasbeeh((texts) => {
      if (texts.length) c.i = Math.max(0, list().indexOf(texts[0]));
      save();
      draw();
    });

  const moreSheet = () => {
    openSheet(
      `<div class="menu">
        <button data-m="mathur">${icon('book', 20)} أضف من الأذكار المأثورة</button>
        ${cur() ? `<button data-m="edit">${icon('edit', 20)} تعديل الذكر</button>` : ''}
        <button data-m="mute">${icon(c.mute ? 'sound' : 'soundOff', 20)} ${c.mute ? 'شغّل صوت العدّاد' : 'أغلق صوت العدّاد'}</button>
        <button data-m="settings">${icon('gear', 20)} إعدادات العدّاد…</button>
        <button data-m="zero">${icon('reset', 20)} تصفير عدّاد الصفحة</button>
      </div>
      <p class="ct-sum">المجموع الكلي: <b>${num(total())}</b></p>`,
      (el, close) => {
        el.addEventListener('click', (e) => {
          const m = e.target.closest('[data-m]')?.dataset.m;
          if (!m) return;
          close();
          if (m === 'mathur') addMathur();
          if (m === 'edit') editSheet(cur());
          if (m === 'mute') {
            c.mute = !c.mute;
            if (!c.mute) {
              unlockAudio();
              tick();
            }
            save();
            toast(c.mute ? 'أُغلق صوت العدّاد' : 'صوت العدّاد مفعّل — لا يُسمع والجوال على الصامت');
          }
          if (m === 'settings') settingsSheet();
          if (m === 'zero') reset();
        });
      }
    );
  };

  // A sideways swipe moves between the pages and does not count.
  let from = null;
  let swiped = 0;
  const onStart = (e) => (from = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null);
  const onMove = (e) => {
    if (e.target.closest('.sheet-wrap')) return;
    // A dhikr too long for the screen scrolls; everything else holds still.
    const text = e.target.closest('[data-text]');
    if (text && text.scrollHeight > text.clientHeight + 2) return;
    e.preventDefault();
  };
  const onEnd = (e) => {
    if (!from) return;
    const [dx, dy] = [e.changedTouches[0].clientX - from[0], e.changedTouches[0].clientY - from[1]];
    from = null;
    if (c.mode !== 'pages' || Math.abs(dx) < 45 || Math.abs(dx) < 1.5 * Math.abs(dy)) return;
    swiped = Date.now();
    go(dx > 0 ? 1 : -1); // right to left reading: a swipe to the right brings the next
  };
  const onClick = (e) => {
    if (Date.now() - swiped < 400) return e.preventDefault();
    if (e.target.closest('[data-reset]')) return reset();
    const g = e.target.closest('[data-go]');
    if (g) return go(Number(g.dataset.go));
    if (e.target.closest('[data-list]')) return listSheet();
    if (e.target.closest('[data-more]')) return moreSheet();
    if (e.target.closest('[data-ui], a, button')) return;
    count();
  };
  const onKey = (e) => {
    if (e.target.closest?.('input, textarea, select, button, a, summary') || $('.sheet-wrap')) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      count();
    }
    if (e.key === 'ArrowLeft') go(1);
    if (e.key === 'ArrowRight') go(-1);
  };
  view.addEventListener('touchstart', onStart, { passive: true });
  view.addEventListener('touchmove', onMove, { passive: false });
  view.addEventListener('touchend', onEnd);
  view.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  return {
    destroy() {
      left = true;
      view.removeEventListener('touchstart', onStart);
      view.removeEventListener('touchmove', onMove);
      view.removeEventListener('touchend', onEnd);
      view.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
      redraw = null;
    },
  };
}
