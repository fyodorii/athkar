// «حساب Google»: sign in, and keep a copy of the app's data in the user's Google Drive.

import { clockText, counted, GREG_MONTHS, num } from '../dates.js';
import { icon } from '../icons.js';
import { ensureToken, finishSignIn, googleAccount, googleReady, lastingReady, restoreFromDrive, saveToDrive, setAuto, signIn, signOut } from '../google.js';
import { state } from '../store.js';
import { confirmSheet, esc, pageHeader, toast, toggle } from '../ui.js';

const when = (ms) => {
  const d = new Date(ms);
  return `${num(d.getDate())} ${GREG_MONTHS[d.getMonth()]}، ${clockText(d.getHours() + d.getMinutes() / 60, state.settings.clock24)}`;
};

// After a restore: how many pictures could not be had with it.
const restored = (missing) =>
  missing ? `استُعيدت بياناتك من حسابك، إلا ${counted(missing, 'صورة واحدة', 'صورتين', 'صور', 'صورة')} من صور أدعيتك تعذّر جلبها.` : 'استُعيدت بياناتك من حسابك';

export function render(view) {
  let busy = '';
  let lasting = null; // the server can keep the sign-in
  let open = true; // an answer that comes after the user left draws nothing
  lastingReady().then((r) => {
    lasting = r;
    draw();
  });
  const draw = () => {
    if (!open) return;
    const a = googleAccount();
    const live = (a.token && a.expires > Date.now() + 60000) || !!a.gkey;
    view.innerHTML = `
      ${pageHeader('حساب Google', { back: '#/settings' })}
      ${
        !googleReady()
          ? `<div class="group"><div class="empty"><div class="empty-art">${icon('lock', 40)}</div><b>الدخول بحساب Google غير مُعدّ بعد</b>
               <p>يحتاج صاحب التطبيق إلى معرّف OAuth من Google Cloud، يُوضع في <code>GOOGLE_CLIENT_ID</code> في ملف <code>js/config.js</code>.</p></div></div>`
          : !a.email
            ? `<section class="card acct-in">
                 <div class="acct-g">${GOOGLE_G}</div>
                 <b>احفظ بياناتك في حسابك</b>
                 <p>ادخل بحساب Google لتُحفظ أذكارك ومتابعتك وختماتك في Google Drive الخاص بك، فتستعيدها على أي جهاز.</p>
                 <button class="btn g-btn wide" data-in>${GOOGLE_G} الدخول بحساب Google</button>
                 <small>يُحفظ في مجلد خاص بالتطبيق داخل Drive لا يراه غيره، ولا يطّلع التطبيق على ملفاتك الأخرى.</small>
               </section>`
            : `<section class="card acct">
                 ${a.picture ? `<img src="${esc(a.picture)}" alt="" width="56" height="56" referrerpolicy="no-referrer">` : `<span class="acct-av">${esc((a.name || a.email)[0])}</span>`}
                 <span><b>${esc(a.name || '')}</b><small>${esc(a.email)}</small></span>
               </section>
               <div class="group">
                 <div class="row"><span class="row-icon">${icon('upload', 20)}</span><span class="row-label">آخر حفظ في Drive<small>${a.savedAt ? when(a.savedAt) : 'لم يُحفظ بعد'}</small></span></div>
                 <div class="row"><span class="row-icon">${icon('sync', 20)}</span><span class="row-label">حفظ تلقائي<small>${a.gkey ? 'بعد كل تغيير، دائماً' : 'بعد كل تغيير، ما دام الدخول سارياً (ساعة تقريباً)'}</small></span>${toggle('auto', a.auto !== false, 'حفظ تلقائي')}</div>
                 ${live ? '' : `<p class="hint">انتهت جلسة الدخول؛ الحفظ يطلب الدخول مرة أخرى.</p>`}
                 ${a.hold ? `<p class="hint">في حسابك نسخة ليست من هذا الجهاز، والحفظ التلقائي متوقف حتى تختار: «احفظ الآن» أو «استعد من حسابك».</p>` : ''}
                 ${!a.gkey && lasting ? `<button class="btn ghost wide" data-lasting>${icon('sync', 20)} اجعل الحفظ التلقائي دائماً</button><p class="hint">تدخل مرة واحدة بعدها، ويبقى الحفظ في Drive يعمل وحده دون أن يطلب الدخول كل ساعة.</p>` : ''}
                 <button class="btn primary wide" data-save ${busy ? 'disabled' : ''}>${icon('upload', 20)} ${busy === 'save' ? 'جارٍ الحفظ…' : 'احفظ الآن'}</button>
                 <button class="btn ghost wide" data-restore ${busy ? 'disabled' : ''}>${icon('download', 20)} ${busy === 'restore' ? 'جارٍ الاستعادة…' : 'استعد من حسابك'}</button>
               </div>
               <button class="btn ghost wide acct-out" data-out>تسجيل الخروج</button>`
      }`;
  };

  // A step that needs Google: when the sign-in has run out, it goes to Google first and the
  // user taps again on return.
  const run = async (kind, fn, done) => {
    if (!(await ensureToken())) return signIn('#/settings/account', true);
    busy = kind;
    draw();
    try {
      const missing = await fn();
      if (missing) toast(restored(missing), 'reminder long');
      else toast(`${icon('check', 18)} ${done}`);
    } catch (e) {
      toast(esc(e.message || 'تعذّر الاتصال'));
      if (e.expired) signIn('#/settings/account', true);
    }
    busy = '';
    draw();
  };

  draw();
  window.addEventListener('app:hold', draw);

  // Back from Google: who it is, and what to do with a copy already in their Drive.
  if (googleAccount().fresh) {
    finishSignIn()
      .then(async (found) => {
        draw();
        if (!found) return;
        const { file, unseen } = found;
        if (!unseen) return run('save', saveToDrive, 'حُفظت بياناتك في حسابك');
        const restore = await confirmSheet(`في حسابك نسخة محفوظة (${when(Date.parse(file.modifiedTime))}). تستعيدها مكان بيانات هذا الجهاز؟`, { ok: 'استعد النسخة', danger: false });
        if (restore) run('restore', restoreFromDrive, 'استُعيدت بياناتك من حسابك');
        draw();
      })
      .catch((e) => {
        toast(esc(e.message || 'تعذّر الدخول'));
        draw();
      });
  }

  view.onclick = async (e) => {
    if (e.target.closest('[data-in]') || e.target.closest('[data-lasting]')) return signIn('#/settings/account');
    if (e.target.closest('[data-save]')) {
      if (googleAccount().hold && !(await confirmSheet('تحلّ بيانات هذا الجهاز محل النسخة المحفوظة في حسابك؟', { ok: 'احفظ', danger: false }))) return;
      return run('save', saveToDrive, 'حُفظت بياناتك في حسابك');
    }
    if (e.target.closest('[data-restore]')) {
      if (!(await confirmSheet('تحلّ النسخة المحفوظة في حسابك محلّ بيانات هذا الجهاز؟', { ok: 'استعد', danger: false }))) return;
      return run('restore', restoreFromDrive, 'استُعيدت بياناتك من حسابك');
    }
    if (e.target.closest('[data-out]')) {
      if (!(await confirmSheet('تسجيل الخروج من حساب Google؟ تبقى بياناتك على هذا الجهاز وفي حسابك.', { ok: 'خروج', danger: false }))) return;
      await signOut();
      draw();
    }
  };
  view.onchange = (e) => {
    if (e.target.name !== 'auto') return;
    setAuto(e.target.checked);
  };
  return {
    destroy() {
      open = false;
      window.removeEventListener('app:hold', draw);
      view.onclick = view.onchange = null;
    },
  };
}

// Google's «G» mark, as Google asks it to be shown on its sign-in button.
const GOOGLE_G = `<svg class="g-mark" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`;
