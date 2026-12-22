/* eslint-env jest */
import { classesOf, dayPeriods, defaultDay, periodState } from '../src/features/student/schedule';

const data = {
  schedule: {
    workingDays: [1, 2, 3, 4, 5],
    periods: [
      { number: 2, startTime: '09:45', endTime: '10:30', isBreak: false },
      { number: 1, startTime: '09:00', endTime: '09:45', isBreak: false },
      { number: 3, startTime: '10:30', endTime: '10:45', isBreak: true, label: 'Recess' },
      { number: 4, startTime: '10:45', endTime: '11:30', isBreak: false },
    ],
  },
  entries: [
    { day: 1, periodNumber: 1, subject: { name: 'Maths' } },
    { day: 1, periodNumber: 4, subject: { name: 'Science' } },
    { day: 2, periodNumber: 2, subject: { name: 'English' } },
  ],
};

test('dayPeriods orders by time and joins entries; breaks and free periods have none', () => {
  const rows = dayPeriods(data, 1);
  expect(rows.map((r) => r.period.number)).toEqual([1, 2, 3, 4]);
  expect(rows.map((r) => r.entry?.subject.name ?? null)).toEqual(['Maths', null, null, 'Science']);
  expect(classesOf(rows)).toHaveLength(2);
  expect(dayPeriods({ schedule: null }, 1)).toEqual([]);
});

test('periodState marks done, now and the next class only for today', () => {
  const rows = dayPeriods(data, 1);
  const s = periodState(rows, true, '09:50');
  expect(s.get(1)).toBe('done');
  expect(s.get(2)).toBe('now');
  expect(s.get(3)).toBeUndefined(); // a break is never "next"
  expect(s.get(4)).toBe('next');
  expect(periodState(rows, false, '09:50').size).toBe(0);
});

test('defaultDay picks today on a working day, else the next working day', () => {
  expect(defaultDay([1, 2, 3, 4, 5], 3)).toBe(3);
  expect(defaultDay([1, 2, 3, 4, 5], 6)).toBe(1);
  expect(defaultDay([1, 2, 3, 4, 5, 6], 0)).toBe(1);
  expect(defaultDay([], 4)).toBe(4);
});
