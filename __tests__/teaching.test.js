/* eslint-env jest */
import { buildMarkEntries, countMarks, entryRows, initialMarks, markRemainingPresent, parseMark, teachesSubject, teachingClasses } from '../src/features/teacher/teaching';

const assignments = {
  classTeacherOf: [{ _id: 's2', displayName: 'Grade 2 - A', class: { id: 'c2', order: 2 } }],
  subjects: [
    { sectionId: 's1', subjectId: 'm', section: { displayName: 'Grade 10 - B', class: { id: 'c10', order: 10 } }, subject: { name: 'Maths' } },
    { sectionId: 's2', subjectId: 'e', section: { displayName: 'Grade 2 - A', class: { id: 'c2', order: 2 } }, subject: { name: 'English' } },
    { sectionId: 's1', subjectId: 'm', section: { displayName: 'Grade 10 - B', class: { id: 'c10', order: 10 } }, subject: { name: 'Maths' } },
  ],
};

test('teachingClasses merges class-teacher and subject sections in class order', () => {
  const c = teachingClasses(assignments);
  expect(c.map((x) => [x.displayName, x.isClassTeacher, x.subjects.map((s) => s.name)])).toEqual([
    ['Grade 2 - A', true, ['English']],
    ['Grade 10 - B', false, ['Maths']],
  ]);
  expect(c[0].classId).toBe('c2');
  expect(teachesSubject(c, 's1', 'm')).toBe(true);
  expect(teachesSubject(c, 's2', 'm')).toBe(false);
  expect(teachingClasses(undefined)).toEqual([]);
});

test('attendance: suggested leave, mark all present keeps exceptions, counts', () => {
  const students = [
    { studentId: 'a', status: null, suggestedStatus: null },
    { studentId: 'b', status: 'absent' },
    { studentId: 'c', status: null, suggestedStatus: 'leave', onApprovedLeave: true },
    { studentId: 'd', status: null, onApprovedLeave: true },
  ];
  const start = initialMarks(students);
  expect(start).toEqual({ a: null, b: 'absent', c: 'leave', d: null });
  expect(countMarks(students, start)).toEqual({ present: 0, absent: 1, late: 0, leave: 1, none: 2 });
  const all = markRemainingPresent(students, start);
  expect(all).toEqual({ a: 'present', b: 'absent', c: 'leave', d: 'leave' });
  expect(countMarks(students, all).none).toBe(0);
});

test('parseMark enforces the maximum and two decimals', () => {
  expect(parseMark('45', 'present', 50)).toEqual({ value: 45, error: null, empty: false });
  expect(parseMark('49.75', 'present', 50).value).toBe(49.75);
  expect(parseMark('50.5', 'present', 50).error).toBe('Cannot be more than 50');
  expect(parseMark('4.555', 'present', 50).error).toMatch(/2 decimals/);
  expect(parseMark('-1', 'present', 50).error).toMatch(/number/);
  expect(parseMark('', 'present', 50).empty).toBe(true);
  expect(parseMark('12', 'absent', 50)).toEqual({ value: null, error: null, empty: false });
});

test('buildMarkEntries sends valid rows, skips empty ones and reports errors', () => {
  const students = [{ studentId: 'a' }, { studentId: 'b' }, { studentId: 'c' }, { studentId: 'd' }];
  const rows = { a: { status: 'present', marks: '40' }, b: { status: 'absent', marks: '' }, c: { status: 'present', marks: '' }, d: { status: 'present', marks: '99' } };
  const r = buildMarkEntries(students, rows, 50);
  expect(r.entries).toEqual([{ studentId: 'a', status: 'present', marks: 40 }, { studentId: 'b', status: 'absent', marks: null }]);
  expect(r.empty).toBe(1);
  expect(Object.keys(r.errors)).toEqual(['d']);
});

test('entryRows orders one day of entries by period time', () => {
  const entries = [
    { _id: '1', day: 1, periodNumber: 3, period: { startTime: '10:00', endTime: '10:40' } },
    { _id: '2', day: 1, periodNumber: 1, period: { startTime: '08:00', endTime: '08:40' } },
    { _id: '3', day: 2, periodNumber: 1, period: { startTime: '08:00', endTime: '08:40' } },
  ];
  expect(entryRows(entries, 1).map((r) => r.key)).toEqual(['2', '1']);
  expect(entryRows(entries, 4)).toEqual([]);
});
