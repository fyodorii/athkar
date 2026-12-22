// Writes the list of the app's files, each with the start of its SHA-256, into sw.js: what the
// phone keeps to work without a connection. Run after changing any file; the deployment runs it too.
//
// Usage: node scripts/offline.mjs
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { files } from './zip.mjs';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const TOP = ['index.html', 'privacy.html', 'manifest.webmanifest'];
const list = [
  ...TOP,
  ...['css', 'js', 'fonts', 'icons'].flatMap((d) => files(join(ROOT, d)).map((f) => relative(ROOT, f).split(sep).join('/'))),
].filter((f) => /\.(html|webmanifest|css|js|woff2|ttf|svg|png)$/.test(f));
const map = Object.fromEntries(
  list.sort((a, b) => TOP.includes(b) - TOP.includes(a) || (a < b ? -1 : 1)).map((f) => [f, createHash('sha256').update(readFileSync(join(ROOT, f))).digest('hex').slice(0, 12)])
);
const sw = join(ROOT, 'sw.js');
const text = readFileSync(sw, 'utf8');
const lines = Object.entries(map).map(([f, h]) => `  '${f}': '${h}',`).join('\n');
const out = text.replace(/\/\/ <files>[\s\S]*\/\/ <\/files>/, () => `// <files>\nconst FILES = {\n${lines}\n};\n// </files>`);
if (out !== text) writeFileSync(sw, out);
console.log(`sw.js: ${Object.keys(map).length} files${out === text ? ' (no change)' : ''}`);
