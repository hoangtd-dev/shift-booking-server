/* Ghi "ai sửa gần nhất": so danh sách mới với danh sách đang lưu. Bản ghi giống hệt (không tính dấu vết) giữ dấu cũ;
   bản ghi mới hoặc đã đổi nhận updatedBy / updatedAt của người đang lưu. Không cần id riêng cho từng loại dữ liệu. */
const isRecord = (r) => r && typeof r === 'object' && !Array.isArray(r);
const strip = ({ updatedBy, updatedAt, ...rest }) => rest;

// JSON ổn định: khóa sắp theo tên để thứ tự khóa không làm bản ghi bị coi là đã đổi
const stable = (v) => JSON.stringify(v, (_, x) => (isRecord(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));

export function stamp(oldList, newList, username, now) {
  const prior = new Map();
  for (const r of oldList) {
    if (!isRecord(r)) continue;
    const key = stable(strip(r));
    prior.set(key, [...(prior.get(key) || []), r]);
  }
  return newList.map((r) => {
    if (!isRecord(r)) return r;
    const base = strip(r);
    const same = prior.get(stable(base))?.shift();
    if (same) return same.updatedBy ? { ...base, updatedBy: same.updatedBy, updatedAt: same.updatedAt } : base;
    return { ...base, updatedBy: username, updatedAt: now };
  });
}
