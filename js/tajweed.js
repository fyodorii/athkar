// The tajweed colours' legend (settings → الخطوط والألوان → الآيات, and the surah pages): the colours
// of the King Fahd Complex's colour mushaf font.

export const LEGEND = [
  ['sl', 'حرف يُكتب ولا يُلفظ'],
  ['m2', 'المدّ الطبيعي (حركتان)'],
  ['mf', 'المدّ المنفصل (٢ / ٤ / ٦ حركات)'],
  ['mt', 'المدّ المتصل (٤ أو ٥ حركات)'],
  ['lz', 'المدّ اللازم (٦ حركات)'],
  ['gh', 'غنّة / إخفاء'],
  ['q', 'قلقلة'],
  ['tf', 'تفخيم الصوت'],
];

export const legend = () => `<div class="tj-legend">${LEGEND.map(([c, t]) => `<span><b class="tj-dot tj-${c}"></b>${t}</span>`).join('')}</div>`;
