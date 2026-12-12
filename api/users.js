import { cleanDisplayName, loadUsers, newPasswordFields, ROLES, saveUsers, superUsername } from '../lib/auth.js';
import { route, send } from '../lib/http.js';

/* Chỉ superadmin. GET: danh sách. POST {username,password,role,displayName?}: tạo. PUT {username,role?,password?,displayName?}: đổi quyền / mật khẩu / tên hiển thị.
   DELETE {username}: xóa (token của người đó mất hiệu lực ngay). Hash mật khẩu không bao giờ trả về. */
const NAME = /^[a-z0-9._-]{3,32}$/;
const clean = ({ username, role, displayName, createdAt, mustChangePassword }) => ({ username, displayName: displayName || username, role, createdAt, mustChangePassword: !!mustChangePassword });

export default route(['GET', 'POST', 'PUT', 'DELETE'], async ({ req, res, body }) => {
  const users = await loadUsers();
  if (req.method === 'GET') return send(res, 200, { users: users.map(clean) });

  const username = String(body.username || '').trim().toLowerCase();
  const index = users.findIndex((u) => u.username === username);
  const { role, password, displayName } = body;
  if (role !== undefined && !ROLES.includes(role)) return send(res, 400, { error: 'Role must be admin or staff.' });
  if (password !== undefined && (typeof password !== 'string' || password.length < 8)) {
    return send(res, 400, { error: 'Password must be at least 8 characters.' });
  }

  if (req.method === 'POST') {
    if (!NAME.test(username)) return send(res, 400, { error: 'Username: 3-32 characters, letters, digits, . _ - only.' });
    if (username === superUsername() || index >= 0) return send(res, 409, { error: 'This username is already taken.' });
    if (!role || password === undefined) return send(res, 400, { error: 'Role and password are required.' });
    users.push({ username, role, displayName: cleanDisplayName(displayName, username), ...(await newPasswordFields(password)), mustChangePassword: true, createdAt: new Date().toISOString() });
  } else {
    if (index < 0) return send(res, 404, { error: 'No such user.' });
    if (req.method === 'DELETE') users.splice(index, 1);
    else {
      if (role !== undefined) users[index].role = role;
      if (displayName !== undefined) users[index].displayName = cleanDisplayName(displayName, username);
      if (password !== undefined) Object.assign(users[index], await newPasswordFields(password), { mustChangePassword: true });
    }
  }
  await saveUsers(users);
  return send(res, 200, { users: users.map(clean) });
}, { superOnly: true });
