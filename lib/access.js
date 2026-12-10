/* Khóa nào ai được đọc / ghi (khớp với quyền ở client). `role`: superadmin | admin | staff. */
export const KEYS = ['employees', 'shifts', 'holidays', 'documents', 'teamMembers', 'emailLogs'];
const ADMIN_ONLY = ['teamMembers', 'emailLogs'];

export const isAdmin = (role) => role === 'admin' || role === 'superadmin';
export const canRead = (role, key) => KEYS.includes(key) && (isAdmin(role) || !ADMIN_ONLY.includes(key));
export const canWrite = (role, key) => canRead(role, key) && (isAdmin(role) || key !== 'documents');
