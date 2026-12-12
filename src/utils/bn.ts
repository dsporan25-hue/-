const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'অপ্রেইল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

const BN_MONTHS_SHORT = [
  'জানু',
  'ফেব্রু',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টে',
  'অক্টো',
  'নভে',
  'ডিসে',
];

const BN_WEEKDAYS = [
  'রবিবার',
  'সোমবার',
  'মঙ্গলবার',
  'বুধবার',
  'বৃহস্পতিবার',
  'শুক্রবার',
  'শনিবার',
];

export function toBnDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function toEnDigits(input: string): string {
  return input.replace(/[০-৯]/g, (ch) => String(BN_DIGITS.indexOf(ch)));
}

/**
 * Parses numeric text typed in either Bangla or English digits.
 */
export function parseNumberInput(raw: string): number {
  const cleaned = toEnDigits(raw).replace(/[^\d.]/g, '');
  if (!cleaned) return NaN;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

/**
 * Formats integer/decimal numbers using Indian/Bangladeshi comma grouping and Bengali digits.
 */
export function formatBnNumber(value: number, maxDecimals = 2): string {
  const rounded = Math.round(value * 100) / 100;
  const isInt = Math.abs(rounded - Math.round(rounded)) < 0.001;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: isInt ? 0 : 1,
    maximumFractionDigits: isInt ? 0 : maxDecimals,
  }).format(rounded);
  return toBnDigits(formatted);
}

export function formatTaka(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}৳${formatBnNumber(Math.abs(amount), 2)}`;
}

export function formatLiters(liters: number): string {
  return `${formatBnNumber(liters, 2)} লিটার`;
}

/**
 * Normalizes Bangladesh phone numbers (in Bangla or English digits) to E.164 (+8801XXXXXXXXX).
 * Accepts: 01300313224, +8801300313224, 8801300313224, 1300313224
 */
export function normalizeBdPhone(raw: string): string | null {
  const en = toEnDigits(raw).replace(/[\s\-()]/g, '');
  let normalized = en;
  if (normalized.startsWith('+880')) {
    // keep
  } else if (normalized.startsWith('880')) {
    normalized = '+' + normalized;
  } else if (normalized.startsWith('01') && normalized.length === 11) {
    normalized = '+88' + normalized;
  } else if (normalized.startsWith('1') && normalized.length === 10) {
    normalized = '+880' + normalized;
  }
  return /^\+8801[3-9]\d{8}$/.test(normalized) ? normalized : null;
}

export function formatPhoneBn(e164: string): string {
  if (e164.startsWith('+880') && e164.length === 14) {
    const local = '0' + e164.slice(4); // 01XXXXXXXXX
    return toBnDigits(`${local.slice(0, 5)}-${local.slice(5)}`);
  }
  return toBnDigits(e164);
}

/**
 * Returns local YYYY-MM-DD for today (no UTC drift).
 */
export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function dateToIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatDateBn(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return toBnDigits(iso);
  const dt = parseIsoDate(iso);
  const day = toBnDigits(dt.getDate());
  const month = BN_MONTHS[dt.getMonth()];
  const year = toBnDigits(dt.getFullYear());
  return `${day} ${month} ${year}`;
}

export function formatDateShortBn(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return toBnDigits(iso);
  const dt = parseIsoDate(iso);
  const day = toBnDigits(dt.getDate());
  const month = BN_MONTHS_SHORT[dt.getMonth()];
  return `${day} ${month}`;
}

export function formatWeekdayBn(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const dt = parseIsoDate(iso);
  return BN_WEEKDAYS[dt.getDay()];
}

/**
 * Bangladesh business week starts on SATURDAY (day = 6) and ends on FRIDAY (day = 5).
 */
export function getSaturdayWeekStart(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayOfWeek = d.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const offsetFromSat = (dayOfWeek + 1) % 7; // Sat->0, Sun->1, ..., Fri->6
  d.setDate(d.getDate() - offsetFromSat);
  return d;
}

export function getWeekRangeSatToFri(anchorDate = new Date()): { startIso: string; endIso: string } {
  const start = getSaturdayWeekStart(anchorDate);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  return {
    startIso: dateToIso(start),
    endIso: dateToIso(end),
  };
}

export function getMonthRange(anchorDate = new Date()): { startIso: string; endIso: string; labelBn: string } {
  const start = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
  const end = new Date(anchorDate.getFullYear(), anchorDate.getMonth() + 1, 0);
  const labelBn = `${BN_MONTHS[anchorDate.getMonth()]} ${toBnDigits(anchorDate.getFullYear())}`;
  return {
    startIso: dateToIso(start),
    endIso: dateToIso(end),
    labelBn,
  };
}

export function getLast6WeeksRanges(anchorDate = new Date()): Array<{
  key: string;
  startIso: string;
  endIso: string;
  labelBn: string;
}> {
  const currentSat = getSaturdayWeekStart(anchorDate);
  const weeks = [];
  for (let i = 0; i < 6; i++) {
    const start = new Date(currentSat.getFullYear(), currentSat.getMonth(), currentSat.getDate() - i * 7);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    const startIso = dateToIso(start);
    const endIso = dateToIso(end);
    const labelBn =
      i === 0
        ? `চলতি সপ্তাহ (${formatDateShortBn(startIso)} - ${formatDateShortBn(endIso)})`
        : `${formatDateShortBn(startIso)} - ${formatDateShortBn(endIso)}`;
    weeks.push({ key: startIso, startIso, endIso, labelBn });
  }
  return weeks;
}

export function getLast6MonthsRanges(anchorDate = new Date()): Array<{
  key: string;
  startIso: string;
  endIso: string;
  labelBn: string;
}> {
  const months = [];
  for (let i = 0; i < 6; i++) {
    const dt = new Date(anchorDate.getFullYear(), anchorDate.getMonth() - i, 1);
    const { startIso, endIso, labelBn } = getMonthRange(dt);
    months.push({
      key: startIso.slice(0, 7),
      startIso,
      endIso,
      labelBn: i === 0 ? `চলতি মাস (${labelBn})` : labelBn,
    });
  }
  return months;
}
