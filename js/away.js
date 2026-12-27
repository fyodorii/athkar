// The reminders while the app was closed were removed (release 97): a phone that had turned them on is
// unsubscribed here, from the push server (push/worker.js) and from the system.

import { PUSH_URL } from './config.js';
import { registerServiceWorker } from './push.js';
import { save, state } from './store.js';

export async function disablePush() {
  state.settings.notify.push = false;
  save();
  try {
    const reg = await registerServiceWorker();
    const sub = await reg?.pushManager?.getSubscription();
    if (!sub) return;
    if (PUSH_URL) await fetch(`${PUSH_URL}/unsubscribe`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
    await sub.unsubscribe();
  } catch (e) {
    // Nothing more to undo.
  }
}
