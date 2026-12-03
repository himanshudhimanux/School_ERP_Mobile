/* eslint-env jest */
const { money, date, addDaysYmd, pct } = require('../src/utils/format');

test('money uses Indian grouping and paise', () => {
  expect(money(123456789)).toBe('₹12,34,567.89');
  expect(money(5)).toBe('₹0.05');
  expect(money(100000)).toBe('₹1,000.00');
  expect(money(null)).toBe('—');
});

test('date-only values are shown without timezone drift', () => {
  expect(date('2026-04-01T00:00:00.000Z')).toBe('01 Apr 2026');
});

test('day arithmetic and percentages', () => {
  expect(addDaysYmd('2026-02-28', 1)).toBe('2026-03-01');
  expect(addDaysYmd('2026-03-01', -1)).toBe('2026-02-28');
  expect(pct(83.33)).toBe('83.3%');
  expect(pct(50)).toBe('50%');
  expect(pct(null)).toBe('—');
});
