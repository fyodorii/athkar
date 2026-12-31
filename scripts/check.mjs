// Looks for what would keep the app from starting, before it is published: a file that cannot be read as a module, an
// import of a file or a name that is not there, two version numbers that differ, a font or an icon that is missing, a file needed from the start that
// sw.js leaves for later.
// scripts/offline.mjs runs it first, and so does the deployment: an error stops both. It needs nothing but Node.
//
// Usage: node scripts/check.mjs
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { files } from './zip.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const at = (file) => relative(ROOT, file).split(sep).join('/');

// The modules of the app: { file: { text, needs: [{ from, names }] } }.
function modules() {
  const found = {};
  for (const file of files(join(ROOT, 'js')).filter((f) => f.endsWith('.js'))) {
    const text = readFileSync(file, 'utf8');
    const code = text.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
    const needs = [];
    const add = (path, names) => needs.push({ from: at(join(dirname(file), path)), names });
    for (const [, what, path] of code.matchAll(/^(?:import|export)\s+([\w*{][^'";]*?)\s+from\s+'([^']+)'/gm)) {
      const inner = what.match(/\{([^}]*)\}/)?.[1] || '';
      add(path, inner.split(',').map((n) => n.trim().split(/\s+as\s+/)[0]).filter(Boolean));
    }
    for (const [, path] of code.matchAll(/^import\s+'([^']+)'/gm)) add(path, []);
    for (const [, path] of code.matchAll(/\bimport\('([^']+)'\)/g)) add(path, []);
    found[at(file)] = { text: code, needs };
  }
  return found;
}

// The names a module gives.
function given(code) {
  const names = new Set();
  for (const [, n] of code.matchAll(/^export\s+(?:async\s+)?(?:const|let|var|function\*?|class)\s+([\w$]+)/gm)) names.add(n);
  for (const [, list] of code.matchAll(/^export\s*\{([^}]*)\}/gm)) for (const n of list.split(',')) if (n.trim()) names.add(n.trim().split(/\s+as\s+/).at(-1));
  if (/^export\s+default\b/m.test(code)) names.add('default');
  return names;
}

export function check() {
  const wrong = [];
  const read = (f) => readFileSync(join(ROOT, f), 'utf8');
  const all = modules();
  for (const [f, { needs }] of Object.entries(all)) {
    for (const n of needs) {
      if (!all[n.from]) wrong.push(`${f}: imports ${n.from}, which is not there`);
      else if (!/^export\s+\*/m.test(all[n.from].text)) for (const name of n.names) if (!given(all[n.from].text).has(name)) wrong.push(`${f}: imports «${name}», which ${n.from} does not export`);
    }
  }
  // Every file is read by Node as a module; it says where the mistake is.
  for (const f of [...Object.keys(all), 'sw.js']) {
    const r = spawnSync(process.execPath, ['--check', join(ROOT, f)], { encoding: 'utf8' });
    if (r.status) wrong.push(`${f}: ${(r.stderr.match(/^\w*Error: .*$/m) || [r.stderr.trim()])[0]} (${(r.stderr.match(/:(\d+)\n/) || [])[1] || '?'})`);
  }
  const app = read('js/config.js').match(/APP_VERSION = (\d+)/)?.[1];
  const sw = read('sw.js').match(/VERSION = 'v(\d+)'/)?.[1];
  if (!app || app !== sw) wrong.push(`the version is ${app} in js/config.js and ${sw} in sw.js`);
  const icons = read('js/icons.js').match(/FLUENT = new Set\(\[([^\]]*)\]/)?.[1] || '';
  for (const [, n] of icons.matchAll(/'([^']+)'/g)) if (!existsSync(join(ROOT, `icons/fluent/${n}.svg`))) wrong.push(`js/icons.js: icons/fluent/${n}.svg is not there`);
  for (const [, u] of read('css/app.css').matchAll(/url\(\s*['"]?\.\.\/([^'")?#]+)/g)) if (!existsSync(join(ROOT, u))) wrong.push(`css/app.css: ${u} is not there`);
  for (const [, u] of read('index.html').matchAll(/(?:href|src)="((?!https?:|#)[^"?]+)[^"]*"/g)) if (!existsSync(join(ROOT, u))) wrong.push(`index.html: ${u} is not there`);
  // What sw.js leaves for later (LATER) is never something the app is drawn with from the start: its code, its page, or
  // a font css/app.css names itself (not one chosen in the settings).
  const rule = read('sw.js').match(/const LATER = \/(.*)\/;/)?.[1];
  if (!rule) wrong.push('sw.js: LATER is not there');
  const later = new RegExp(rule || '$^');
  const css = read('css/app.css');
  const faces = [...css.matchAll(/@font-face\s*\{\s*font-family:\s*'([^']+)';\s*src:\s*url\('\.\.\/([^']+)'/g)];
  for (const f of [...Object.keys(all), 'css/app.css', 'index.html', ...[...read('index.html').matchAll(/(?:href|src)="((?!https?:|#)[^"?]+)/g)].map((m) => m[1])]) if (later.test(f)) wrong.push(`sw.js: ${f} is needed from the start, and LATER has it`);
  for (const name of new Set([...css.replace(/@font-face\s*\{[^}]*\}/g, '').matchAll(/(?:font-family|--font-\w+):\s*'([^']+)'/g)].map((m) => m[1]))) if (!faces.some((f) => f[1] === name && !later.test(f[2]))) wrong.push(`sw.js: css/app.css draws with «${name}», and LATER has all its files`);
  return { wrong, count: Object.keys(all).length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { wrong, count } = check();
  console.log(wrong.length ? wrong.join('\n') : `check: ${count} modules, nothing wrong`);
  process.exitCode = wrong.length ? 1 : 0;
}
