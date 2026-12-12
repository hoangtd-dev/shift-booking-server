import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { SignJWT, jwtVerify } from 'jose';
import { readJson, writeJson } from './store.js';

/* Siêu quản trị (superadmin) nằm trong .env. Mọi tài khoản khác lưu ở store (users.json) kèm hash mật khẩu,
   chỉ superadmin được tạo / cấp quyền. Mật khẩu do superadmin cấp (tạo mới / đặt lại) là mật khẩu tạm: người dùng phải đổi ở lần đăng nhập đầu. JWT chỉ là access token, hết hạn sau 7 ngày. */
export const ROLES = ['admin', 'staff'];
const scrypt = promisify(crypto.scrypt);

export const superUsername = () => (process.env.SUPERADMIN_USERNAME || 'superadmin').toLowerCase();
export const superDisplayName = () => process.env.SUPERADMIN_DISPLAY_NAME?.trim() || superUsername();
export const cleanDisplayName = (v, fallback) => String(v ?? '').trim().slice(0, 50) || fallback;
const secret = () => {
  if (!process.env.JWT_SECRET) throw new Error('Missing JWT_SECRET');
  return new TextEncoder().encode(process.env.JWT_SECRET);
};

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  return `scrypt$${salt.toString('hex')}$${(await scrypt(password, salt, 32)).toString('hex')}`;
}

export async function verifyHash(password, stored) {
  const [, salt, hash] = String(stored).split('$');
  const expected = Buffer.from(hash || '', 'hex');
  const actual = await scrypt(password, Buffer.from(salt || '', 'hex'), 32);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

// Đổi mật khẩu thì các token cấp trước đó mất hiệu lực (làm tròn xuống giây để so với iat của token)
export const newPasswordFields = async (password) => ({ passwordHash: await hashPassword(password), passwordChangedAt: Math.floor(Date.now() / 1000) * 1000 });

export const loadUsers = async () => {
  const list = await readJson('users', []);
  return Array.isArray(list) ? list : [];
};
export const saveUsers = (list) => writeJson('users', list);

const sameText = (a, b) => {
  const d = (s) => crypto.createHash('sha256').update(String(s)).digest();
  return crypto.timingSafeEqual(d(a), d(b));
};

// Trả về { username, role } nếu đúng, ngược lại null
export async function checkLogin(username, password) {
  const name = username.trim().toLowerCase();
  const superPassword = process.env.SUPERADMIN_PASSWORD;
  if (name === superUsername()) {
    return superPassword && sameText(password, superPassword) ? { username: name, role: 'superadmin', displayName: superDisplayName() } : null;
  }
  const user = (await loadUsers()).find((u) => u.username === name);
  const ok = await verifyHash(password, user?.passwordHash ?? 'scrypt$00$00'); // luôn tốn thời gian như nhau
  return user && ok ? { username: user.username, role: user.role, displayName: user.displayName || user.username, mustChange: !!user.mustChangePassword } : null;
}

export const signToken = ({ username, role, displayName, mustChange }) =>
  new SignJWT({ username, role, displayName, ...(mustChange && { mustChange: true }) }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('7d').sign(secret());

// Trả về { username, role } nếu token hợp lệ và tài khoản còn tồn tại (quyền lấy theo dữ liệu hiện tại), ngược lại null
export async function userOf(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  if (!m) return null;
  try {
    const { payload } = await jwtVerify(m[1], secret(), { algorithms: ['HS256'] });
    if (payload.username === superUsername()) return { username: payload.username, role: 'superadmin', displayName: superDisplayName() };
    const user = (await loadUsers()).find((u) => u.username === payload.username);
    if (!user || (user.passwordChangedAt && payload.iat * 1000 < user.passwordChangedAt)) return null;
    return { username: user.username, role: user.role, displayName: user.displayName || user.username, mustChange: !!user.mustChangePassword };
  } catch {
    return null;
  }
}
