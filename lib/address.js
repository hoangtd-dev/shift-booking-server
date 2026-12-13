/* Quyền riêng tư: địa chỉ chỉ được lưu tới tên đường, bỏ số nhà / số căn.
   "15 matheson ave, mount pritchard, nsw 2170" -> "matheson ave, mount pritchard, nsw 2170"
   Client (client/src/lib/address.js) có cùng hàm này: sửa thì sửa cả hai. */
const UNIT = /^(?:(?:unit|apartment|apt|flat|suite|shop|level|lot|villa|townhouse)\b\.?|u(?=\.?\s*\d))\.?\s*\d+[a-z]?\b\s*[,/-]?\s*/i;
const NUMBER = /^(?:no\.?\s*|#\s*)?\d+[a-z]?(?:\s*[-/&]\s*\d+[a-z]?)*(?:\s*\/\s*|\s+)(?=[a-z])/i;
const BARE = /^\d{1,3}[a-z]?$|^\d+\s*[-/]\s*\d+[a-z]?$/i; // đoạn chỉ có số nhà (không phải mã bưu điện 4 số)
const STATE = /^(?:nsw|vic|qld|sa|wa|tas|act|nt)\b/i;

function stripPart(part) {
  let out = part.trim();
  let before;
  do {
    before = out;
    out = out.replace(UNIT, '');
    if (!STATE.test(out)) out = out.replace(NUMBER, '');
  } while (out !== before);
  return BARE.test(out) ? '' : out;
}

export const stripStreetNumber = (address) => (typeof address === 'string'
  ? address.split(',').map(stripPart).filter(Boolean).join(', ')
  : address);

// Ca đi lại: clientType "Not Billable" / "Paid Travel", hoặc eventScheduleType "Paid Travel"
export const isPaidTravel = (s) => /^\s*(not billable|paid travel)\s*$/i.test(s?.clientType || '') || /paid\s*travel/i.test(s?.eventScheduleType || '');

// Ca đi lại được lưu thành "Travel paid" và mặc định đổi được (swap possible)
const asTravel = (s) => (isPaidTravel(s) ? { ...s, clientType: 'Travel paid', swap: 'possible' } : s);

// Danh sách ca đã làm sạch (bỏ số nhà, đổi ca đi lại); ca không đổi giữ nguyên đối tượng cũ
export const cleanShifts = (shifts) => shifts.map((original) => {
  const s = asTravel(original);
  const address = stripStreetNumber(s?.eventScheduleAddress);
  return address === s?.eventScheduleAddress ? s : { ...s, eventScheduleAddress: address };
});
