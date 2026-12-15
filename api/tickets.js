import { randomUUID } from 'node:crypto';
import { isAdmin } from '../lib/access.js';
import { route, send } from '../lib/http.js';
import { readJson, writeJson } from '../lib/store.js';

/* Ticket: việc cần xử lý khi lịch có thay đổi lớn. Không sửa được; xong hoặc xoá đều là xoá hẳn.
   GET: danh sách. POST {staff, reason, effectiveDate}: thêm. DELETE {id, done?}: xoá (done = "Mark done", chỉ admin / superadmin).
   Có endpoint riêng (không đi qua /api/data) để nhiều người thêm cùng lúc không ghi đè lên nhau bằng bản cache cũ. */
const REASONS = ['shift-removed', 'shift-added'];
const load = async () => {
  const list = await readJson('tickets', []);
  return Array.isArray(list) ? list : [];
};

export default route(['GET', 'POST', 'DELETE'], async ({ req, res, user, body }) => {
  let list = await load();
  if (req.method === 'POST') {
    const staff = String(body.staff || '').trim().slice(0, 100);
    const effectiveDate = String(body.effectiveDate || '');
    if (!staff || !REASONS.includes(body.reason) || !/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate)) {
      return send(res, 400, { error: 'Staff member, reason and effective date are required.' });
    }
    list = list.concat({ id: randomUUID(), staff, reason: body.reason, effectiveDate, createdBy: user.displayName, createdAt: new Date().toISOString() });
    await writeJson('tickets', list);
  } else if (req.method === 'DELETE') {
    if (body.done && !isAdmin(user.role)) return send(res, 403, { error: 'Only an admin can mark a ticket done.' });
    list = list.filter((t) => t.id !== body.id); // đã bị người khác xoá thì coi như xong
    await writeJson('tickets', list);
  }
  return send(res, 200, { tickets: list });
});
