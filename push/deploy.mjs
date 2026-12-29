// Deploys the sign-in Worker (push/worker.js) to a Cloudflare account through the Cloudflare API:
//   CF_API_TOKEN=… node push/deploy.mjs
// The token needs Workers Scripts: Edit, D1: Edit, Account Settings: Read. Creates the D1 database if
// missing, uploads the Worker with its bindings, turns on its workers.dev address and prints it.
import { readFileSync } from 'node:fs';

const NAME = process.env.WORKER_NAME || 'mawaqit-reminders';
const GOOGLE_CLIENT_ID = (readFileSync(new URL('../js/config.js', import.meta.url), 'utf8').match(/GOOGLE_CLIENT_ID = '([^']+)'/) || [])[1] || '';
const DB_NAME = 'mawaqit-push'; // the database keeps its first name
const API = 'https://api.cloudflare.com/client/v4';
const token = process.env.CF_API_TOKEN;
if (!token) throw new Error('CF_API_TOKEN is missing');

async function cf(path, opts = {}) {
  const res = await fetch(API + path, { ...opts, headers: { Authorization: `Bearer ${token}`, ...(opts.body && !(opts.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...opts.headers } });
  const data = await res.json().catch(() => ({}));
  if (!data.success) throw new Error(`${opts.method || 'GET'} ${path}: ${res.status} ${JSON.stringify(data.errors || data)}`);
  return data.result;
}

const accounts = await cf('/accounts');
const account = accounts[0];
console.log('account:', account.name);
const A = `/accounts/${account.id}`;

const dbs = await cf(`${A}/d1/database?name=${DB_NAME}`);
const db = dbs.find((d) => d.name === DB_NAME) || (await cf(`${A}/d1/database`, { method: 'POST', body: JSON.stringify({ name: DB_NAME }) }));
console.log('database:', db.uuid);

const form = new FormData();
form.append('metadata', JSON.stringify({
  main_module: 'worker.js',
  compatibility_date: '2025-01-01',
  bindings: [
    { type: 'd1', name: 'DB', id: db.uuid },
    { type: 'plain_text', name: 'GOOGLE_CLIENT_ID', text: GOOGLE_CLIENT_ID },
  ],
  // The owner's own secrets (GOOGLE_CLIENT_SECRET, set in the Cloudflare dashboard) stay as they are.
  keep_bindings: ['secret_text'],
}));
form.append('worker.js', new Blob([readFileSync(new URL('./worker.js', import.meta.url))], { type: 'application/javascript+module' }), 'worker.js');
await cf(`${A}/workers/scripts/${NAME}`, { method: 'PUT', body: form });
console.log('script uploaded');

let sub;
try {
  sub = (await cf(`${A}/workers/subdomain`)).subdomain;
} catch (e) {
  throw new Error('This account has no workers.dev subdomain yet: open Workers & Pages once in the Cloudflare dashboard, then run again.');
}
await cf(`${A}/workers/scripts/${NAME}/subdomain`, { method: 'POST', body: JSON.stringify({ enabled: true, previews_enabled: false }) });
console.log('URL:', `https://${NAME}.${sub}.workers.dev`);
