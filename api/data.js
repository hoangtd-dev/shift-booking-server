import { canRead, canWrite, KEYS } from '../lib/access.js';
import { route, send } from '../lib/http.js';
import { readJson, writeJson } from '../lib/store.js';
import { stamp } from '../lib/stamp.js';

// GET: mọi danh sách mà vai trò này được đọc. PUT: { key: list, ... } ghi đè từng danh sách, gắn ai / lúc nào sửa từng bản ghi.
export default route(['GET', 'PUT'], async ({ req, res, user, body }) => {
  if (req.method === 'GET') {
    const keys = KEYS.filter((k) => canRead(user.role, k));
    const lists = await Promise.all(keys.map((k) => readJson(k, [])));
    return send(res, 200, Object.fromEntries(keys.map((k, i) => [k, Array.isArray(lists[i]) ? lists[i] : []])));
  }
  const entries = Object.entries(body);
  if (!entries.length) return send(res, 400, { error: 'Nothing to save.' });
  for (const [key, list] of entries) {
    if (!canWrite(user.role, key)) return send(res, 403, { error: `You cannot change "${key}".` });
    if (!Array.isArray(list)) return send(res, 400, { error: `"${key}" must be a list.` });
  }
  // Danh sách đã gắn updatedBy / updatedAt được ghi và trả về để client cập nhật bản local
  const now = new Date().toISOString();
  const saved = await Promise.all(entries.map(async ([k, list]) => {
    const stamped = stamp(await readJson(k, []), list, user.displayName, now);
    await writeJson(k, stamped);
    return [k, stamped];
  }));
  return send(res, 200, { ok: true, data: Object.fromEntries(saved) });
});
