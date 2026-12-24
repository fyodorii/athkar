import { FR } from './icons-fluent.js';
// Line icons drawn inline (24×24, stroke = currentColor), so they need no font or request.
const P = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
  beads:
    '<circle cx="12" cy="4.5" r="1.8"/><circle cx="17.3" cy="6.7" r="1.8"/><circle cx="19.5" cy="12" r="1.8"/><circle cx="17.3" cy="17.3" r="1.8"/><circle cx="6.7" cy="6.7" r="1.8"/><circle cx="4.5" cy="12" r="1.8"/><circle cx="6.7" cy="17.3" r="1.8"/><path d="M12 19.5v2.5M10.5 22h3"/><circle cx="12" cy="18.6" r="1.1"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  book: '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20v-3"/><path d="M9 7.5h7M9 11h5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  bellOff:
    '<path d="M8.7 3A6 6 0 0 1 18 8a20 20 0 0 0 .7 5M17 17H3s3-2 3-9a4.7 4.7 0 0 1 .3-1.7"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0M2 2l20 20"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  share: '<path d="M12 3v13M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
  bookmark: '<path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
  bookmarkOn: '<path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" fill="currentColor"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  back: '<path d="m9 18 6-6-6-6"/>',
  chevron: '<path d="m15 18-6-6 6-6"/>',
  hash: '<path d="M5 9h14M5 15h14M10 4 8 20M16 4l-2 16"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  sound: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8.5 21h7"/>',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  // Focus and the two breaks of the pomodoro, and the skip of a phase.
  brain: '<path d="M9.5 3.2A3 3 0 0 0 6.6 6a2.6 2.6 0 0 0-1.7 4 2.7 2.7 0 0 0 .5 3.9 2.8 2.8 0 0 0 1.9 4 2.7 2.7 0 0 0 4.7 1.8V4.9a2.6 2.6 0 0 0-2.5-1.7z"/><path d="M14.5 3.2A3 3 0 0 1 17.4 6a2.6 2.6 0 0 1 1.7 4 2.7 2.7 0 0 1-.5 3.9 2.8 2.8 0 0 1-1.9 4 2.7 2.7 0 0 1-4.7 1.8"/><path d="M9 8.5h1.5M9 13h1.5M13.5 10H15M13.5 15H15"/>',
  cup: '<path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 9.5h1.8a2.6 2.6 0 0 1 0 5.2H16"/><path d="M7.5 2.5c.7.8.7 1.6 0 2.4M11 2.5c.7.8.7 1.6 0 2.4M14.5 2.5c.7.8.7 1.6 0 2.4"/>',
  next: '<path d="M16.5 5v14M14 12 6.5 6.5v11z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  sunrise: '<path d="M17 18a5 5 0 0 0-10 0"/><path d="M12 2v7M4.2 10.2l1.4 1.4M1 18h2M21 18h2M18.4 11.6l1.4-1.4M23 22H1M8 6l4-4 4 4"/>',
  sunset: '<path d="M17 18a5 5 0 0 0-10 0"/><path d="M12 9V2M4.2 10.2l1.4 1.4M1 18h2M21 18h2M18.4 11.6l1.4-1.4M23 22H1M16 5l-4 4-4-4"/>',
  sunLow: '<circle cx="12" cy="14" r="4"/><path d="M12 6v1M5.6 8.6l.7.7M3 14h1M20 14h1M17.7 9.3l.7-.7M2 20h20"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  moonStar: '<path d="M18 12.8A7.5 7.5 0 1 1 9.2 4a5.8 5.8 0 0 0 8.8 8.8z"/><path d="M18 3v4M16 5h4"/>',
  star: '<path d="m12 3.2 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1-5.4-3-5.4 3 1.1-6.1-4.5-4.3 6.1-.8z"/>',
  stars: '<path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8z"/><path d="M19 15l.8 1.7 1.7.8-1.7.8L19 20l-.8-1.7-1.7-.8 1.7-.8z"/>',
  mosque:
    '<path d="M12 2v2"/><path d="M8 10a4 4 0 0 1 8 0"/><path d="M5 21V12h14v9"/><path d="M2 21h20"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/><path d="M8 10h8"/>',
  minaret: '<path d="M12 2l2 3v3h-4V5z"/><path d="M9 8h6l-1 3h-4z"/><path d="M10 11h4v10h-4z"/><path d="M6 21h12"/>',
  bag: '<path d="M5 8h14l1 13H4z"/><path d="M8.5 11V7a3.5 3.5 0 0 1 7 0v4"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
  kaaba: '<path d="M4 7l8-3 8 3v11l-8 3-8-3z"/><path d="M4 7l8 3 8-3M12 10v11"/><path d="M4 10.5l8 3 8-3"/>',
  locate: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  rows: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  grip: '<circle cx="9" cy="6" r="1.3"/><circle cx="15" cy="6" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="18" r="1.3"/><circle cx="15" cy="18" r="1.3"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.6 3.4M6.4 6.4A17 17 0 0 0 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.6-1.8M9.9 9.9a3 3 0 0 0 4.2 4.2M2 2l20 20"/>',
  zoomIn: '<circle cx="11" cy="11" r="7"/><path d="m21 21-5-5M11 8v6M8 11h6"/>',
  zoomOut: '<circle cx="11" cy="11" r="7"/><path d="m21 21-5-5M8 11h6"/>',
  camera: '<path d="M4 8a2 2 0 0 1 2-2h1.5l1.5-2h6l1.5 2H18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/>',
  receipt: '<path d="M6 3h12v18l-2.5-1.5L13 21l-2-1.5L9 21l-2.5-1.5L4 21V5a2 2 0 0 1 2-2z" transform="translate(1 0)"/><path d="M9 8h7M9 12h7M9 16h4"/>',
  repeat: '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/>',
  xCircle: '<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6M9 9l6 6"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10z"/><path d="M2 21c0-3 1.9-5.4 5.2-6.1 2.5-.5 4.6-1.6 5.8-3.4"/>',
  drop: '<path d="M12 2.7s7 7.3 7 12.3a7 7 0 0 1-14 0c0-5 7-12.3 7-12.3z"/>',
  mountain: '<path d="m8 3 4 8 5-5 5 15H2z"/>',
  crown: '<path d="m2 6 4 11h12l4-11-6 4-4-7-4 7z"/><path d="M6 21h12"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  grid: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  widget: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="18" height="8" rx="2"/>',
  download: '<path d="M12 3v13M7 11l5 5 5-5"/><path d="M5 21h14"/>',
  upload: '<path d="M12 16V3M7 8l5-5 5 5"/><path d="M5 21h14"/>',
  palette: '<path d="M12 22a10 10 0 1 1 10-10c0 2.8-2.2 4-4 4h-2a2 2 0 0 0-1.5 3.3A2 2 0 0 1 12 22z"/><circle cx="7.5" cy="11.5" r="1"/><circle cx="10.5" cy="7.5" r="1"/><circle cx="15.5" cy="7.5" r="1"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  type: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
  quote: '<path d="M10 11H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v6c0 3-2 5-4 5"/><path d="M19 11h-4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v6c0 3-2 5-4 5"/>',
  hand: '<path d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.4l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15"/>',
  vibrate: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M3 8v8M21 8v8"/>',
  minus: '<path d="M5 12h14"/>',
  play: '<path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.7l-12-7.5A1 1 0 0 0 7 4.5z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6" y="4.5" width="4" height="15" rx="1.2" fill="currentColor" stroke="none"/><rect x="14" y="4.5" width="4" height="15" rx="1.2" fill="currentColor" stroke="none"/>',
  radio: '<rect x="3" y="8" width="18" height="13" rx="2.5"/><path d="M7 8 17 3"/><circle cx="15.5" cy="14.5" r="3"/><path d="M6.5 12.5h3M6.5 16.5h3"/>',
  quran: '<path d="M12 6c-2-1.6-5-2-8-1.5v14c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-14c-3-.5-6-.1-8 1.5z"/><path d="M12 6v14"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  wallet: '<path d="M20 7H6a2 2 0 0 1 0-4h12v4"/><path d="M4 5v13a2 2 0 0 0 2 2h14V7"/><path d="M16 12h4v4h-4a2 2 0 0 1 0-4z"/>',
  layers: '<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M16 8V6a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v7a3 3 0 0 0 3 3h2"/>',
  digits: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7 10l1-1v6M11 9.5h2v2.5h-2v3h2M16 9.5h2V15h-2M16 12h2"/>',
  save: '<path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M7 3v5h8M8 21v-7h8v7"/>',
  arrowUp: '<path d="M7 17 17 7M9 7h8v8"/>',
  arrowDown: '<path d="M17 7 7 17M15 17H7V9"/>',
  flame: '<path d="M12 3c.5 3.5 4.5 5.5 4.5 10a4.5 4.5 0 0 1-9 0c0-1.8.8-3 1.8-4 .2 1.6 1 2.4 1.7 2.6C10.500 9 10.500 6 12 3z"/>',
  more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
};

// Prayer-time pictures from Meteocons (MIT, Bas Milius): icons/meteo/<name>.svg.
const METEO = { 'm-fajr': 'moonset', 'm-sunrise': 'sunrise', 'm-duha': 'horizon', 'm-dhuhr': 'clear-day', 'm-asr': 'partly-cloudy-day', 'm-maghrib': 'sunset', 'm-isha': 'starry-night', 'm-midnight': 'clear-night', 'm-lastThird': 'falling-stars', 'm-wind': 'wind', 'm-zawal': 'sun-hot' };

// Colour pictures for the app's sections: Fluent UI System Icons (MIT, Microsoft): icons/fluent/<name>.svg.
const FLUENT = new Set(['heart', 'notebook', 'shield_checkmark', 'person_heart', 'book_open', 'book_star', 'calendar', 'ribbon_star', 'alert', 'headphones', 'toolbox', 'number_symbol_square', 'clock', 'clock_alarm', 'home', 'checkmark_circle', 'settings', 'calendar_data_bar', 'warning', 'beach', 'sport', 'mic', 'coin_multiple', 'lightbulb_filament', 'beads', 'breath', 'lantern', 'khuff', 'zakat', 'plane']);

export function icon(name, size = 22, extra = '') {
  if (typeof name !== 'string') return '';
  if (name.startsWith('f-') && FLUENT.has(name.slice(2))) return `<img class="ic fluent ${extra}" src="icons/fluent/${name.slice(2)}.svg" width="${size}" height="${size}" alt="" aria-hidden="true">`;
  if (FR[name]) return `<svg class="ic fr ${extra}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${FR[name]}</svg>`;
  if (METEO[name]) return `<img class="ic meteo ${extra}" src="icons/meteo/${METEO[name]}.svg" width="${size}" height="${size}" alt="" aria-hidden="true">`;
  return `<svg class="ic ${extra}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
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
