import { loadUsers, newPasswordFields, saveUsers, signToken, verifyHash } from '../lib/auth.js';
import { route, send } from '../lib/http.js';

/* Người dùng tự đổi mật khẩu: { current, next }. Token cũ mất hiệu lực, trả token mới để họ không bị đăng xuất.
   Superadmin có mật khẩu trong .env nên không đổi ở đây. */
export default route(['POST'], async ({ res, user, body }) => {
  const { current, next } = body;
  if (user.role === 'superadmin') return send(res, 400, { error: 'The super admin password is set in the server .env.' });
  if (typeof current !== 'string' || typeof next !== 'string') return send(res, 400, { error: 'Current and new password are required.' });
  if (next.length < 8) return send(res, 400, { error: 'New password must be at least 8 characters.' });
  const users = await loadUsers();
  const me = users.find((u) => u.username === user.username);
  if (next === current) return send(res, 400, { error: 'The new password must be different from the current one.' });
  if (!me || !(await verifyHash(current, me.passwordHash))) return send(res, 403, { error: 'Current password is wrong.' });
  Object.assign(me, await newPasswordFields(next));
  delete me.mustChangePassword;
  await saveUsers(users);
  return send(res, 200, { token: await signToken({ ...user, mustChange: false }) });
}, { allowTemporary: true });
