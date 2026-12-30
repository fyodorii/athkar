// Writes the list of the app's files, each with the start of its SHA-256, into sw.js: what the
// phone keeps to work without a connection. First, into index.html: the hashes of its own scripts (its policy) and the modules of the first screen. Run after
// changing any file; the deployment runs it too. It stops at an error that would keep the app from starting
// (scripts/check.mjs), and then nothing is published.
//
// Usage: node scripts/offline.mjs
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { check } from './check.mjs';
import { files } from './zip.mjs';

const { wrong } = check();
if (wrong.length) {
  console.error(`Not written, ${wrong.length} to put right:\n${wrong.join('\n')}`);
  process.exit(1);
}

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
// The page's policy (its Content-Security-Policy) allows its two inline scripts by their hashes.
const page = join(ROOT, 'index.html');
const html = readFileSync(page, 'utf8');
const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
const allowed = html.replace(/script-src [^;]*;/, () => `script-src 'self' ${inline.join(' ')};`);
// The files the home screen waits for, asked for at once instead of as each is found in the one before it.
const first = ['js/app.js'];
for (const f of first) {
  const code = readFileSync(join(ROOT, f), 'utf8');
  for (const [, path] of code.matchAll(/^(?:import|export)\s+(?:[\w*{][^'";]*?\s+from\s+)?'([^']+)'/gm)) {
    const need = join(dirname(f), path).split(sep).join('/');
    if (!first.includes(need)) first.push(need);
  }
}
const links = first.map((f) => `    <link rel="modulepreload" href="${f}" />\n`).join('');
const ready = allowed.replace(/<!-- <first> -->[\s\S]*<!-- <\/first> -->/, () => `<!-- <first> -->\n${links}    <!-- </first> -->`);
if (ready !== html) writeFileSync(page, ready);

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
