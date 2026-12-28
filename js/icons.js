import { FR } from './icons-fluent.js';
// Line icons Fluent does not have, drawn here at its line width (24×24, stroke = currentColor). A name is in one of the two
// lists only: one in both would hide the other (sunrise and sunset were once the same picture so).
const P = {
  sunrise: '<path d="M2.75 17h18.5M6.5 17a5.5 5.5 0 0 1 11 0M8 20.25h8"/><path d="M12 8.25V3M9.5 5.4 12 2.9l2.5 2.5"/><path d="m4.6 10.3 1.1 1.1M19.4 10.3l-1.1 1.1"/>',
  sunset: '<path d="M2.75 17h18.5M6.5 17a5.5 5.5 0 0 1 11 0M8 20.25h8"/><path d="M12 3v5.25M9.5 5.85 12 8.35l2.5-2.5"/><path d="m4.6 10.3 1.1 1.1M19.4 10.3l-1.1 1.1"/>',
  moonStar: '<path d="M19.3 15.3A8.7 8.7 0 1 1 8.9 4.3a7.2 7.2 0 0 0 10.4 11z"/><path d="m17.3 3 .95 2.05 2.25.3-1.65 1.55.4 2.2-1.95-1.05-1.95 1.05.4-2.2-1.65-1.55 2.25-.3z"/>',
  kaaba: '<path d="M12 2.75 20.25 6v12L12 21.25 3.75 18V6z"/><path d="M3.75 6 12 9.25 20.25 6M12 9.25v12"/><path d="M3.75 9.6 12 12.85l8.25-3.25"/><path d="M14.9 19.9v-4.3l2.7-1.05v4.3"/>',
  dua: '<path d="M11.25 21.25v-4.4c0-1-.35-1.95-1-2.7l-3.1-3.6a1.3 1.3 0 0 0-2 1.65l1.9 2.45"/><path d="M5.05 12.1V5.2a1.15 1.15 0 0 0-2.3 0v7.9c0 1.25.4 2.45 1.15 3.45l3.6 4.7"/><path d="M12.75 21.25v-4.4c0-1 .35-1.95 1-2.7l3.1-3.6a1.3 1.3 0 0 1 2 1.65l-1.9 2.45"/><path d="M18.95 12.1V5.2a1.15 1.15 0 0 1 2.3 0v7.9c0 1.25-.4 2.45-1.15 3.45l-3.6 4.7"/>',
  beads: '<circle cx="12" cy="3.9" r="1.7"/><circle cx="17" cy="5.95" r="1.7"/><circle cx="19.1" cy="10.95" r="1.7"/><circle cx="17" cy="15.95" r="1.7"/><circle cx="7" cy="5.95" r="1.7"/><circle cx="4.9" cy="10.95" r="1.7"/><circle cx="7" cy="15.95" r="1.7"/><path d="M12 16.3v2.5M10.25 21.75h3.5l-.5-2.95h-2.5z"/>',
  radio: '<rect x="2.75" y="8" width="18.5" height="12.75" rx="2.75"/><path d="M7 8l9.5-4.75"/><circle cx="15.75" cy="14.4" r="2.75"/><path d="M6.25 12.5h3.25M6.25 16.25h3.25"/>',
};

// Prayer-time pictures from Meteocons (MIT, Bas Milius): icons/meteo/<name>.svg.
const METEO = { 'm-fajr': 'moonset', 'm-sunrise': 'sunrise', 'm-duha': 'horizon', 'm-dhuhr': 'clear-day', 'm-asr': 'partly-cloudy-day', 'm-maghrib': 'sunset', 'm-isha': 'starry-night', 'm-midnight': 'clear-night', 'm-lastThird': 'falling-stars', 'm-zawal': 'sun-hot' };

// Colour pictures for the app's sections: Fluent UI System Icons (MIT, Microsoft): icons/fluent/<name>.svg.
const FLUENT = new Set(['heart', 'notebook', 'shield_checkmark', 'person_heart', 'people', 'book_open', 'book_star', 'calendar', 'ribbon_star', 'headphones', 'toolbox', 'number_symbol_square', 'clock', 'clock_alarm', 'home', 'checkmark_circle', 'settings', 'calendar_data_bar', 'mic', 'coin_multiple', 'beads', 'breath', 'drop', 'lantern', 'khuff', 'zakat', 'plane', 'mosque', 'rug', 'receipt', 'food', 'history', 'arrow_sync', 'stopwatch', 'tomato', 'ten', 'calendar_sync', 'question_circle', 'library', 'nap', 'walk', 'calculator', 'search', 'clipboard_task', 'calendar_clock']);

export function icon(name, size = 22, extra = '') {
  if (typeof name !== 'string') return '';
  if (name.startsWith('f-') && FLUENT.has(name.slice(2))) return `<img class="ic fluent ${extra}" src="icons/fluent/${name.slice(2)}.svg" width="${size}" height="${size}" alt="" aria-hidden="true">`;
  if (FR[name]) return `<svg class="ic fr ${extra}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${FR[name]}</svg>`;
  if (METEO[name]) return `<img class="ic meteo ${extra}" src="icons/meteo/${METEO[name]}.svg" width="${size}" height="${size}" alt="" aria-hidden="true">`;
  return `<svg class="ic ${extra}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
}

export const PRAYER_ICONS = {
  fajr: 'm-fajr',
  sunrise: 'm-sunrise',
  duha: 'm-duha',
  duhaEnd: 'm-duha',
  dhuhr: 'm-dhuhr',
  asr: 'm-asr',
  maghrib: 'm-maghrib',
  isha: 'm-isha',
  midnight: 'm-midnight',
  lastThird: 'm-lastThird',
};
