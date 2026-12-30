// The pictures the user adds: those of «أدعيتي», and the subscriptions' invoices (js/views/subs.js). They are kept on the
// device in IndexedDB, apart from the rest of the data (js/store.js): that is written whole at every change and has little
// room, on an iPhone some twenty pictures, and once it was full nothing at all was saved.

// ---- The files, each under its key ----

let opening = null;
const connect = () =>
  (opening ||= new Promise((ok, no) => {
    const r = indexedDB.open('mawaqit-files', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  }));

// Does `fn` on the files. The iPhone drops the connection of an app left in the background, and at times gives no answer:
// then once more, on a new connection.
async function run(mode, fn, turn = 1) {
  const mine = connect();
  let late;
  try {
    return await Promise.race([
      mine.then(
        (db) =>
          new Promise((ok, no) => {
            const t = db.transaction('files', mode, { durability: 'strict' });
            const req = fn(t.objectStore('files'));
            t.oncomplete = () => ok(req.result);
            t.onabort = () => no(t.error || new Error('files'));
          })
      ),
      new Promise((ok, no) => (late = setTimeout(no, 5000, new Error('no answer')))),
    ]);
  } catch (e) {
    if (opening === mine) opening = null;
    mine.then((db) => db.close(), () => {});
    if (turn === 2) throw e;
    return run(mode, fn, turn + 1);
  } finally {
    clearTimeout(late);
  }
}

// Kept as bytes, not as a Blob: Safari has not always kept Blobs in IndexedDB.
export async function putFile(key, blob) {
  const data = await blob.arrayBuffer();
  await run('readwrite', (s) => s.put({ type: blob.type, data }, key));
}
// Null when there is no such file; an error when it could not be read.
export async function getFile(key) {
  const v = await run('readonly', (s) => s.get(key));
  return v ? new Blob([v.data], { type: v.type }) : null;
}
export const fileKeys = () => run('readonly', (s) => s.getAllKeys());
export const delFile = (key) => run('readwrite', (s) => s.delete(key)).catch(() => {});

// ---- The pictures of «أدعيتي» ----

// A note has the key of its picture (`pic`). One just chosen, or come with a backup, is in the note itself as a data:
// address (`image`) until it has been put here. Where IndexedDB does not work it stays there, as all did until release 158.

// Letters of all of them as data: addresses, as they go into a backup: Google Drive takes one of up to 5 MB.
const MOST = 4500000;
const letters = ({ image, pic }) => (image ? image.length : pic ? parseInt(pic.split(':')[2], 36) : 0);
// Whether one more fits (in the place of the one `n` has).
export const fits = (image, notes, n) => notes.reduce((sum, x) => sum + (x === n ? 0 : letters(x)), image.length) <= MOST;

export function bytesOf(image) {
  const text = atob(image.slice(image.indexOf(',') + 1));
  const data = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) data[i] = text.charCodeAt(i);
  return data;
}

// The width and height a JPEG gives in its header, as [w, h] (the app makes no other kind; zeros for one from elsewhere).
function sides(data) {
  const two = (i) => data[i] * 256 + data[i + 1];
  for (let i = 2; data[i] === 0xff; i += 2 + two(i + 2)) if (data[i + 1] === 0xc0 || data[i + 1] === 0xc2) return [two(i + 7), two(i + 5)];
  return [0, 0];
}

// The note's id, then the picture's length, print and sides: the same picture of a note always has the same key.
function keyOf({ id, image }, data) {
  let x = 5381;
  for (let i = 0; i < image.length; i++) x = (Math.imul(x, 33) ^ image.charCodeAt(i)) >>> 0;
  return `note:${id}:${image.length.toString(36)}-${x.toString(36)}-${sides(data).join('x')}`;
}
// Whether a picture (a data: address) is the very one a key was made of.
export function isPicture(key, image) {
  try {
    return keyOf({ id: key.split(':')[1], image }, bytesOf(image)) === key;
  } catch (e) {
    return false;
  }
}
// Whether a file of `size` bytes can be the whole of it: the key has the length of the data: address, which is
// 22 or 23 letters, then four for every three bytes.
export function isWhole(key, size) {
  const most = Math.floor((parseInt(key.split(':')[2], 36) - 22) / 4) * 3;
  return size <= most && size > most - 3;
}
// Its sides from its key, so that its place on the page is kept while it is being read.
export const sidesOf = (key) => key.split('-').pop().split('x').map(Number);

// A picture as a data: address, for a backup; empty when it is not there.
export async function pictureText(key) {
  const blob = await getFile(key);
  return blob ? textOf(blob) : '';
}
export const textOf = (blob) =>
  new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = () => no(r.error);
    r.readAsDataURL(blob);
  });

// Puts here the pictures that are in the notes themselves. A note lets go of its picture only once it has been read back
// from here the same, letter for letter. Returns how many were put.
export async function putPictures(notes) {
  let put = 0;
  for (const n of [...notes]) {
    const { image } = n;
    if (!image) continue;
    let data;
    try {
      data = bytesOf(image);
    } catch (e) {
      continue; // not a whole picture: it stays as it came
    }
    const key = keyOf(n, data);
    try {
      await putFile(key, new Blob([data], { type: image.slice(5, image.indexOf(';')) }));
      if ((await pictureText(key)) !== image) continue;
    } catch (e) {
      break; // not now: tried again when the app opens
    }
    if (n.image !== image) continue; // another one was chosen meanwhile
    n.pic = key;
    n.image = '';
    put++;
  }
  return put;
}

const urls = new Map(); // the address on this page of each picture shown since it was opened, by its key
// The address of a picture for an <img>: at once if it has been shown before, else empty.
export const addressOf = (key) => urls.get(key) || '';
export async function readAddress(key) {
  const blob = urls.has(key) ? null : await getFile(key).catch(() => null);
  if (blob && !urls.has(key)) urls.set(key, URL.createObjectURL(blob));
  return addressOf(key);
}

export function dropPicture(key) {
  if (!key) return;
  if (urls.has(key)) URL.revokeObjectURL(urls.get(key));
  urls.delete(key);
  delFile(key);
}
