import { userOf } from './auth.js';

export const send = (res, status, body) => res.status(status).json(body);

export async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let raw = '';
  for await (const chunk of req) raw += chunk;
  return raw ? JSON.parse(raw) : {};
}

/* Bọc handler: chỉ nhận method cho phép, bắt buộc có token, gom lỗi thành JSON. superOnly: chỉ superadmin. allowTemporary: cho cả tài khoản còn mật khẩu tạm (chỉ dùng cho đổi mật khẩu). */
export const route = (methods, handler, { auth = true, superOnly = false, allowTemporary = false } = {}) => async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', process.env.CLIENT_ORIGIN || '*');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, POST, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (!methods.includes(req.method)) return send(res, 405, { error: 'Method not allowed' });
    const user = auth ? await userOf(req) : null;
    if (auth && !user) return send(res, 401, { error: 'Please sign in again.' });
    if (user?.mustChange && !allowTemporary) return send(res, 403, { error: 'Please change your temporary password first.', code: 'password-change-required' });
    if (superOnly && user.role !== 'superadmin') return send(res, 403, { error: 'Only the super admin can do this.' });
    const body = req.method === 'GET' ? {} : await readBody(req);
    return await handler({ req, res, user, body });
  } catch (e) {
    console.error(e);
    return send(res, 500, { error: `Server error: ${e.message}` });
  }
};
