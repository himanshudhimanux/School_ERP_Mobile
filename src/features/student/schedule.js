/**
 * Timetable helpers. The API returns the bell schedule (periods with HH:MM times) and the
 * section's entries; this only joins them for display. Times are compared with the device
 * clock, which is assumed to be in the school's timezone.
 */

export const nowHm = (d = new Date()) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** Periods of one weekday (0 = Sunday) with their entry, in bell order. */
export function dayPeriods(data, day) {
  if (!data?.schedule) return [];
  return [...data.schedule.periods]
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
    .map((period) => ({ period, entry: period.isBreak ? null : data.entries.find((e) => e.day === day && e.periodNumber === period.number) || null }));
}

/** Periods with a class (not breaks, not free periods). */
export const classesOf = (rows) => rows.filter((r) => r.entry);

/** 'now' | 'next' | 'done' | null for each row, when `day` is today. */
export function periodState(rows, isToday, hm = nowHm()) {
  const out = new Map();
  if (!isToday) return out;
  let nextMarked = false;
  for (const r of rows) {
    if (r.period.endTime <= hm) out.set(r.period.number, 'done');
    else if (r.period.startTime <= hm) out.set(r.period.number, 'now');
    else if (!nextMarked && r.entry) {
      out.set(r.period.number, 'next');
      nextMarked = true;
    }
  }
  return out;
}

/** The day to show first: today if it is a working day, else the next working day. */
export function defaultDay(workingDays, today = new Date().getDay()) {
  if (!workingDays?.length) return today;
  if (workingDays.includes(today)) return today;
  for (let i = 1; i <= 7; i += 1) {
    const d = (today + i) % 7;
    if (workingDays.includes(d)) return d;
  }
  return workingDays[0];
}
