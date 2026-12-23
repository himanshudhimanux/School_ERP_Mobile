/** Amounts are integers in paise. */
export function money(minor, currency = 'INR') {
  if (minor === null || minor === undefined) return '—';
  const value = (minor / 100).toFixed(2);
  const [int, dec] = value.split('.');
  // Indian digit grouping (12,34,567.00) without relying on Intl data being present on the device.
  const last3 = int.slice(-3);
  const rest = int.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${currency === 'INR' ? '₹' : `${currency} `}${rest ? `${rest},${last3}` : last3}.${dec}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Date-only values arrive as UTC midnight: format the UTC date to avoid timezone drift. */
export function date(value) {
  if (!value) return '—';
  const d = new Date(value);
  return `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
export function dateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
export const localYmd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDaysYmd = (ymd, n) => {
  const d = new Date(`${ymd}T12:00:00`);
  d.setDate(d.getDate() + n);
  return localYmd(d);
};
export const weekdayOf = (ymd) => DAYS[new Date(`${ymd}T12:00:00`).getDay()];
export const pct = (v) => (v === null || v === undefined ? '—' : `${Number(v).toFixed(1).replace(/\.0$/, '')}%`);
export const titleCase = (s) => (s ? String(s).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '');
/** 'YYYY-MM' → 'Dec 2026'. */
export const monthLabel = (ym) => {
  const [y, m] = String(ym || '').split('-').map(Number);
  return y && m ? `${MONTHS[m - 1]} ${y}` : ym || '—';
};
/** Date range of date-only values: '05 Jan 2027' or '05 Jan 2027 – 09 Jan 2027'. */
export const dateRange = (from, to) => (!to || date(from) === date(to) ? date(from) : `${date(from)} – ${date(to)}`);
/** Text such as "1,500" or "1500.50" → paise, or null when it is not a valid amount. */
export function toMinor(value) {
  const s = String(value ?? '').replace(/,/g, '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}
export const fromMinor = (minor) => (minor === null || minor === undefined ? '' : (minor / 100).toFixed(2).replace(/\.00$/, ''));
