// «رمضان»: how long to the iftar or to the end of the suhoor, the days of the month in its three
// tens, the last ten nights, its supplications, its timetable and its rulings. The rest of the year it
// counts the days to it. The home screen shows its card in the month only (home.js).

import { clockText, countdown, daysText, gregText, GREG_MONTHS, lengthText, num, weekday } from '../dates.js';
import { icon } from '../icons.js';
import { daysBetween } from '../occasions.js';
import { addDays } from '../prayer.js';
import { dua, duaTap, question, quote, QUOTES_NOTE, questions } from '../quotes.js';
import { nightOf, ramadanLeft, ramadanNow, ramadanPart, ramadanTimes, ramadanTitle } from '../ramadan.js';
import { EID_QUESTIONS, EID_TAKBIR, LAST_TEN, RAMADAN_DUAS, RAMADAN_QUESTIONS, RAMADAN_VERSE } from '../ramadan-data.js';
import { state } from '../store.js';
import { today } from '../today.js';
import { $, pageHeader } from '../ui.js';

const TENS = ['العشر الأوائل', 'العشر الأواسط', 'العشر الأواخر'];
const short = (day) => `${num(day.d)} ${GREG_MONTHS[day.m - 1]}`;

export function render(view) {
  const h24 = state.settings.clock24;
  let info = today();
  let r = ramadanNow(info);
  const T = (x) => `<span class="t">${clockText(x.hours, h24)}</span>`;

  const hero = () => {
    if (r.phase === 'before') {
      const last = r.days === 1;
      return `<section class="pt-hero rm-hero">
        <small>${icon('f-lantern', 20)} رمضان ${num(r.year)}</small>
        <b>${last ? 'أول ليلة من رمضان الليلة' : 'باقي على رمضان'}</b>
        ${last ? '' : `<strong class="words">${daysText(r.days)}</strong>`}
        <span>${last ? `تبدأ بأذان المغرب ${T(info.times.maghrib)}` : `أوله ${weekday(r.first)} ${gregText(r.first)}`}</span>
      </section>`;
    }
    if (r.phase === 'eid') {
      return `<section class="pt-hero rm-hero">
        <small>${icon('f-lantern', 20)} ${num(1)} شوال ${num(r.year)}</small>
        <b>عيد الفطر المبارك</b>
        <span>تقبّل الله منا ومنكم</span>
        ${Date.now() < r.prayer.at ? '<em class="rm-tag">أخرج زكاة الفطر قبل صلاة العيد</em>' : ''}
      </section>`;
    }
    const night = r.phase === 'night';
    return `<section class="pt-hero rm-hero ${night ? 'night' : ''}">
      <small>${icon('f-lantern', 20)} ${ramadanTitle(r, num)} ${num(r.year)}</small>
      <b>${ramadanLeft(r)}</b>
      <strong data-left>${countdown(r.to.at - Date.now())}</strong>
      <span>${night ? 'أذان الفجر' : 'أذان المغرب'} ${T(r.to)}</span>
      ${r.lastTen ? `<em class="rm-tag">${icon('star', 14)} ${night && r.odd ? 'ليلة وتر من العشر الأواخر' : 'العشر الأواخر'}</em>` : ''}
      <i class="rm-bar"><u data-part style="--p:${ramadanPart(r)}%"></u></i>
    </section>`;
  };

  // The day whose fast is running or comes next.
  const tiles = () => {
    const f = r.fast;
    return `<section class="card rm-day">
      <h4 class="rl-head">${icon('m-sunrise', 20)} ${r.phase === 'day' ? 'صيام اليوم' : `صيام يوم ${num(r.n)}`}<small>${weekday(addDays(r.first, r.n - 1))} ${short(addDays(r.first, r.n - 1))}</small></h4>
      <div class="nap-times">
        <div><small>نهاية السحور</small><b>${clockText(f.fajr.hours, h24)}</b></div>
        <div><small>الإفطار</small><b>${clockText(f.maghrib.hours, h24)}</b></div>
        <div><small>العشاء</small><b>${clockText(f.isha.hours, h24)}</b></div>
      </div>
      <p class="hint center">مدة الصيام ${lengthText(f.maghrib.at - f.fajr.at)}</p>
    </section>`;
  };

  const month = () => {
    const cell = (n) => {
      const on = n === r.n;
      return `<i class="${n < r.n ? 'past' : ''} ${on ? 'on' : ''} ${n > 20 && n % 2 ? 'odd' : ''}">${num(n)}</i>`;
    };
    const left = r.length - r.n + (r.phase === 'night' ? 1 : 0);
    return `<section class="card rm-month">
      <h4 class="rl-head">${icon('calendar', 18)} أيام الشهر<small>${left ? `بقي ${daysText(left)}` : 'هذا آخر يوم'}</small></h4>
      ${TENS.map((name, i) => {
        const days = Array.from({ length: Math.min(10, r.length - i * 10) }, (_, j) => i * 10 + j + 1);
        return `<div class="rm-ten ${i === 2 ? 'last' : ''}"><small>${name}</small><div class="rm-cells">${days.map(cell).join('')}</div></div>`;
      }).join('')}
      <div class="rm-legend"><span class="past">مضى</span><span class="on">${r.phase === 'day' ? 'اليوم' : 'الليلة'}</span><span class="odd">ليلة وتر</span></div>
    </section>`;
  };

  const lastTen = () => {
    const from = nightOf(r, 21);
    const wait = daysBetween(info.day, from);
    let line;
    if (r.lastTen && r.phase === 'night') line = `أنت فيها، وهذه ليلة ${num(r.n)}${r.odd ? '، وهي وتر' : ''}.`;
    else if (r.lastTen) line = r.n < r.length ? `أنت فيها، والليلة القادمة ليلة ${num(r.n + 1)}${(r.n + 1) % 2 ? '، وهي وتر' : ''}.` : 'هذا آخر أيامها.';
    else line = `تبدأ ليلة ${num(21)}، ${wait === 0 ? 'وهي الليلة بعد المغرب' : `مساء ${weekday(from)} ${short(from)}${r.phase === 'before' ? '' : `، بعد ${daysText(wait, true)}`}`}.`;
    const odd = [21, 23, 25, 27, 29].map((n) => {
      const eve = nightOf(r, n);
      const past = r.phase !== 'before' && (n < r.n || (n === r.n && r.phase === 'day'));
      return `<div class="${past ? 'past' : ''} ${n === r.n && r.phase === 'night' ? 'on' : ''}"><b>${num(n)}</b><small>${weekday(eve)}</small><small>${short(eve)}</small></div>`;
    });
    return `<section class="card quotes rm-last ${r.lastTen ? 'now' : ''}">
      <h4>${icon('moonStar', 18)} العشر الأواخر</h4>
      <p class="rl-answer">${line}</p>
      <div class="rm-odd" role="group" aria-label="ليالي الوتر ومساء كل ليلة">${odd.join('')}</div>
      <p class="hint">ليالي الوتر، وتاريخ المساء الذي تبدأ فيه كل ليلة.</p>
      ${LAST_TEN.map(quote).join('')}
    </section>`;
  };

  const table = () => `<details class="card sahw-case rm-table">
    <summary>${icon('calendar', 18)}<b>مواقيت الشهر كله</b>${icon('chevron', 16, 'muted')}</summary>
    <table>
      <thead><tr><th>رمضان</th><th>التاريخ</th><th>الفجر</th><th>المغرب</th></tr></thead>
      <tbody>${ramadanTimes(r)
        .map((d) => `<tr class="${d.n === r.n ? 'on' : ''} ${d.n < r.n ? 'past' : ''}"><td>${num(d.n)}</td><td>${weekday(d.day)} <small>${short(d.day)}</small></td><td>${clockText(d.fajr.hours, h24)}</td><td>${clockText(d.maghrib.hours, h24)}</td></tr>`)
        .join('')}</tbody>
    </table>
  </details>`;

  const duas = () => {
    const [iftar, qadr] = RAMADAN_DUAS;
    return (r.lastTen && r.phase === 'night' ? [qadr, iftar] : [iftar, qadr]).map(dua).join('');
  };

  const draw = () => {
    const inside = r.phase === 'day' || r.phase === 'night';
    const eid = r.phase === 'eid';
    view.innerHTML = `
      ${pageHeader('رمضان', { back: '#/tools', sub: eid ? 'زكاة الفطر والتكبير' : 'السحور والإفطار، والعشر الأواخر، وأحكامه' })}
      ${hero()}
      ${inside ? tiles() + month() : ''}
      ${eid ? dua(EID_TAKBIR) + `<section class="sahw-cases">${EID_QUESTIONS.map(question).join('')}</section>` : ''}
      ${eid ? '' : `${lastTen()}${duas()}${table()}<section class="card quotes">${quote(RAMADAN_VERSE)}</section>${questions('أسئلة الصيام', RAMADAN_QUESTIONS)}`}
      ${QUOTES_NOTE}
      <p class="hint center">أول الشهر وآخره حسب تقويم أم القرى، والعبرة برؤية الهلال. إن اختلف يوماً فعدّله من <a class="link" href="#/settings">الإعدادات</a>.</p>`;
  };

  draw();
  view.onclick = (e) => void duaTap(e, [...RAMADAN_DUAS, EID_TAKBIR]); // its «false» would stop the page's links
  return {
    tick() {
      info = today();
      const next = ramadanNow(info);
      const key = (x) => [x.phase, x.n, x.days, x.year, x.phase === 'eid' && Date.now() < x.prayer.at].join();
      if (key(next) !== key(r)) {
        r = next;
        return draw();
      }
      r = next;
      if (!r.to) return;
      $('[data-left]', view).textContent = countdown(r.to.at - Date.now());
      $('[data-part]', view).style.setProperty('--p', `${ramadanPart(r)}%`);
    },
  };
}
