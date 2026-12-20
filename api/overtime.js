import { isAdmin } from '../lib/access.js';
import { route, send } from '../lib/http.js';
import { readJson, writeJson } from '../lib/store.js';

/* Overtime flag, tách khỏi dữ liệu lịch (trang quản lý chỉ admin / superadmin; staff chỉ đọc phần cần cho Overview):
   flags: [{ staff, by, at }] - do admin tự đánh dấu, không liên quan việc tính overtime
   periods: [{ id, start, end, hours: { tên: giờ }, weeks: [{ hours, overtime }] x2, by, at }] - lịch sử giờ làm superadmin import
   GET: cả hai. PUT {staff, flagged}: đặt / bỏ cờ. POST {start, end, hours, weeks}: lưu 1 kỳ 2 tuần (cùng kỳ thì thay). DELETE {id}: xoá 1 kỳ. */
const load = async () => {
  const saved = await readJson('overtime', {});
  return { flags: Array.isArray(saved?.flags) ? saved.flags : [], periods: Array.isArray(saved?.periods) ? saved.periods : [] };
};

export default route(['GET', 'PUT', 'POST', 'DELETE'], async ({ req, res, user, body }) => {
  // staff chỉ được đọc, để Overview gộp giờ giống admin: tên được flag và giờ từng tuần, không kèm ai / lúc nào
  if (!isAdmin(user.role)) {
    if (req.method !== 'GET') return send(res, 403, { error: 'Only an admin can change overtime flags.' });
    const { flags, periods } = await load();
    return send(res, 200, { flags: flags.map(({ staff }) => ({ staff })), periods: periods.map(({ by, at, ...p }) => p) });
  }
  if ((req.method === 'POST' || req.method === 'DELETE') && user.role !== 'superadmin') {
    return send(res, 403, { error: 'Only the super admin can import or delete periods.' });
  }
  const data = await load();
  if (req.method === 'GET') return send(res, 200, data);
  const stampOf = { by: user.displayName, at: new Date().toISOString() };

  if (req.method === 'PUT') {
    const staff = String(body.staff || '').trim().slice(0, 100);
    if (!staff) return send(res, 400, { error: 'Staff member is required.' });
    data.flags = data.flags.filter((f) => f.staff !== staff);
    if (body.flagged) data.flags.push({ staff, ...stampOf });
  } else if (req.method === 'POST') {
    const { start, end, hours, weeks } = body;
    const entries = Object.entries(hours && typeof hours === 'object' ? hours : {}).filter(([, h]) => Number.isFinite(h) && h >= 0);
    const date = /^\d{4}-\d{2}-\d{2}$/;
    if (!date.test(start || '') || !date.test(end || '') || (Date.parse(end) - Date.parse(start)) / 86400000 !== 13 || new Date(start).getUTCDay() !== 1 || !entries.length
      || !Array.isArray(weeks) || weeks.length !== 2 || !weeks.every((w) => w && typeof w.hours === 'object' && typeof w.overtime === 'object')) {
      return send(res, 400, { error: 'A fortnight starting on Monday and the hours are required.' });
    }
    const id = `${start}_${end}`;
    data.periods = data.periods.filter((p) => p.id !== id).concat({ id, start, end, hours: Object.fromEntries(entries), weeks, ...stampOf })
      .sort((a, b) => a.start.localeCompare(b.start));
  } else data.periods = data.periods.filter((p) => p.id !== body.id);

  await writeJson('overtime', data);
  return send(res, 200, data);
});
