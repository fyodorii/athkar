// Two windows of the app open on one device (a tab and the installed app, or two tabs) each hold the data in memory
// and save the whole of it. So that neither throws away what the other did, each takes in the other's changes first,
// one by one (js/store.js: takeIn).
//
// `mine`: this window's data, changed in place, for the page on the screen holds on to parts of it. `base`: the data as
// both last knew it. `theirs`: as the other window saved it. What changed on one side only is taken from that side; where
// both changed the very same value, this window's stays.

const isMap = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
// Compared by what they hold, in whatever order their keys were written.
const text = (x) => JSON.stringify(x, (k, v) => (isMap(v) ? Object.fromEntries(Object.entries(v).sort((a, b) => (a[0] < b[0] ? -1 : 1))) : v));
const same = (a, b) => a === b || text(a) === text(b);
const isList = (x) => Array.isArray(x) && x.every((e) => isMap(e) && e.id !== undefined); // of entries, each with its id

export function blend(mine, base, theirs) {
  for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
    const [m, b, t] = [mine[k], base?.[k], theirs[k]];
    if (same(b, t)) continue; // not changed there
    if (isMap(m) && isMap(t)) blend(m, isMap(b) ? b : {}, t);
    else if (isList(m) && isList(t)) blendList(m, isList(b) ? b : [], t);
    else if (!same(b, m)) continue; // changed here too
    else if (t === undefined) delete mine[k];
    else if (Array.isArray(m) && Array.isArray(t)) m.splice(0, m.length, ...t);
    else mine[k] = t;
  }
  return mine;
}

function blendList(mine, base, theirs) {
  const at = (list, id) => list.findIndex((x) => x.id === id);
  const ids = (list) => list.map((x) => x.id);
  const placed = same(ids(mine), ids(base)); // not put in another order here
  for (const x of [...mine]) {
    const [b, t] = [base[at(base, x.id)], theirs[at(theirs, x.id)]];
    if (t) blend(x, b || {}, t);
    else if (b && same(b, x)) mine.splice(mine.indexOf(x), 1); // deleted there
  }
  theirs.forEach((t, i) => {
    if (at(mine, t.id) < 0 && at(base, t.id) < 0) mine.splice(i, 0, t); // new there
  });
  const place = (x) => (at(theirs, x.id) + 1 || theirs.length + 1);
  if (placed) mine.sort((a, b) => place(a) - place(b));
}
