import { isAdmin } from '../lib/access.js';
import { route, send } from '../lib/http.js';
import { readJson, writeJson } from '../lib/store.js';

/* shared: cài đặt chung (capacity, lastSync, travelDismissed: cảnh báo paid travel đã tắt, chỉ admin đổi được). prefs: riêng từng người (theme, sidebar). */
const SHARED = { capacity: 'number', lastSync: 'string', travelDismissed: 'object' };
const PREFS = { theme: 'string', sidebarCollapsed: 'boolean' };
const pick = (input, spec) =>
  Object.fromEntries(Object.entries(input || {}).filter(([k, v]) => Object.hasOwn(spec, k) && typeof v === spec[k]));

export default route(['GET', 'PUT'], async ({ req, res, user, body }) => {
  const prefsName = `prefs-${user.username}`;
  if (req.method === 'PUT') {
    const shared = pick(body.shared, SHARED);
    const prefs = pick(body.prefs, PREFS);
    if ('travelDismissed' in shared && !isAdmin(user.role)) return send(res, 403, { error: 'Only an admin can dismiss travel warnings.' });
    if (Object.keys(shared).length) await writeJson('settings', { ...(await readJson('settings', {})), ...shared });
    if (Object.keys(prefs).length) await writeJson(prefsName, { ...(await readJson(prefsName, {})), ...prefs });
    return send(res, 200, { ok: true });
  }
  const [shared, prefs] = await Promise.all([readJson('settings', {}), readJson(prefsName, {})]);
  return send(res, 200, { shared: pick(shared, SHARED), prefs: pick(prefs, PREFS) });
});
