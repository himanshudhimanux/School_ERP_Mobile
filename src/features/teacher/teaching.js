/**
 * Pure helpers for teacher screens. They only reshape API data for display; every rule
 * (who may mark, enter marks or set homework) is enforced by the API.
 */

const byClass = (a, b) => (a.order ?? 9999) - (b.order ?? 9999) || a.displayName.localeCompare(b.displayName, undefined, { numeric: true });

/**
 * Sections the teacher works with, from GET /academics/my-assignments: class-teacher sections
 * and sections where they teach a subject, each with the subjects they teach there.
 */
export function teachingClasses(data) {
  const map = new Map();
  const ensure = (id, section) => {
    const key = String(id);
    if (!map.has(key)) map.set(key, { sectionId: key, displayName: section?.displayName || 'Class', classId: section?.class?.id ? String(section.class.id) : section?.classId ? String(section.classId) : null, order: section?.class?.order, isClassTeacher: false, subjects: [] });
    return map.get(key);
  };
  for (const s of data?.classTeacherOf || []) ensure(s._id, s).isClassTeacher = true;
  for (const a of data?.subjects || []) {
    const c = ensure(a.sectionId, a.section);
    if (a.subject && !c.subjects.some((x) => x.id === String(a.subjectId))) c.subjects.push({ id: String(a.subjectId), name: a.subject.name, code: a.subject.code ?? null });
  }
  return [...map.values()].sort(byClass);
}

/** True when the teacher has a subject assignment for this subject in this section. */
export const teachesSubject = (classes, sectionId, subjectId) => Boolean(classes.find((c) => c.sectionId === String(sectionId))?.subjects.some((s) => s.id === String(subjectId)));

export const ATTENDANCE_OPTIONS = [
  { value: 'present', label: 'Present', short: 'P', tone: 'success' },
  { value: 'absent', label: 'Absent', short: 'A', tone: 'danger' },
  { value: 'late', label: 'Late', short: 'L', tone: 'warning' },
  { value: 'leave', label: 'Leave', short: 'Lv', tone: 'info' },
];

/** Counts per status for the students being marked (`none` = no status yet). */
export function countMarks(students, marks) {
  const c = { present: 0, absent: 0, late: 0, leave: 0, none: 0 };
  for (const s of students) c[marks[s.studentId] || 'none'] += 1;
  return c;
}

/** Statuses as loaded from the server (approved leave is suggested for unmarked students). */
export const initialMarks = (students) => Object.fromEntries(students.map((s) => [s.studentId, s.status || s.suggestedStatus || null]));

/**
 * "Mark all present": students without a status become present (or leave when on approved
 * leave); statuses already chosen are kept so exceptions survive.
 */
export const markRemainingPresent = (students, marks) => Object.fromEntries(students.map((s) => [s.studentId, marks[s.studentId] || (s.onApprovedLeave ? 'leave' : 'present')]));

export const MARK_STATUSES = [
  { value: 'present', label: 'Present' },
  { value: 'absent', label: 'Absent' },
  { value: 'exempt', label: 'Exempt' },
];

/**
 * Checks one marks entry against the paper's maximum (the API checks again).
 * Returns { value, error, empty }: `empty` means "not entered yet" (not saved).
 */
export function parseMark(raw, status, maxMarks) {
  if (status && status !== 'present') return { value: null, error: null, empty: false };
  const t = String(raw ?? '').trim();
  if (!t) return { value: null, error: null, empty: true };
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return { value: null, error: 'Enter a number (up to 2 decimals)', empty: false };
  const v = Number(t);
  if (v > maxMarks) return { value: null, error: `Cannot be more than ${maxMarks}`, empty: false };
  return { value: v, error: null, empty: false };
}

/** Entries to send and the problems that block saving, for the editable students. */
export function buildMarkEntries(students, rows, maxMarks) {
  const entries = [];
  const errors = {};
  let empty = 0;
  for (const s of students) {
    const r = rows[s.studentId] || {};
    const status = r.status || 'present';
    const p = parseMark(r.marks, status, maxMarks);
    if (p.error) errors[s.studentId] = p.error;
    else if (p.empty) empty += 1;
    else entries.push({ studentId: s.studentId, status, marks: status === 'present' ? p.value : null });
  }
  return { entries, errors, empty };
}

/**
 * One day of the teacher's own entries as timeline rows in time order, for when their classes
 * do not share one bell schedule (so free periods cannot be shown).
 */
export function entryRows(entries, day) {
  return (entries || [])
    .filter((e) => e.day === day)
    .map((e) => ({ key: String(e._id), period: { number: e.periodNumber, startTime: e.period?.startTime || '', endTime: e.period?.endTime || '', label: e.period?.label ?? null }, entry: e }))
    .sort((a, b) => a.period.startTime.localeCompare(b.period.startTime) || a.period.number - b.period.number);
}
