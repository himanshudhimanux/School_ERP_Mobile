import { useState } from 'react';
import { Text } from 'react-native';
import { CalendarX2 } from 'lucide-react-native';
import { api } from '../../api/client';
import { useQuery } from '../../hooks';
import { AppScreen, EmptyState, FilterChips, InfoCard, QueryBoundary } from '../../components/common';
import { spacing, type } from '../../theme';
import { DAYS } from '../../utils/format';
import { PeriodItem, TimetableView } from '../student/TimetableScreen';
import { periodState } from '../student/schedule';
import { entryRows } from './teaching';

/** Week view from the teacher's entries only (classes on different bell schedules). */
function EntryWeek({ entries }) {
  const today = new Date().getDay();
  const days = [...new Set(entries.map((e) => e.day))].sort();
  const [day, setDay] = useState(days.includes(today) ? today : days[0]);
  const rows = entryRows(entries, day);
  const states = periodState(rows.filter((r) => r.period.startTime), day === today);
  return (
    <>
      <FilterChips accessibilityLabel="Select day" options={days.map((d) => ({ value: d, label: DAYS[d].slice(0, 3), hint: d === today ? 'Today' : null, a11y: `${DAYS[d]}${d === today ? ', today' : ''}` }))} value={day} onChange={setDay} />
      <Text style={[type.sectionTitle, { marginBottom: spacing.md }]} accessibilityRole="header">{day === today ? 'Today' : DAYS[day]}</Text>
      {rows.map((r) => <PeriodItem key={r.key} period={r.period} entry={{ ...r.entry, teacher: null }} showSection state={states.get(r.period.number)} />)}
    </>
  );
}

/** The signed-in teacher's week: their periods by day, with free periods when known. */
export function TeacherTimetableScreen() {
  const q = useQuery(() => api.get('/timetable/my'), []);
  return (
    <AppScreen onRefresh={q.refresh} refreshing={q.refreshing}>
      <QueryBoundary query={q}>
        {(d) =>
          !d.entries.length ? (
            <InfoCard><EmptyState icon={CalendarX2} title="No periods assigned" message="Your periods appear here once the school publishes timetables." /></InfoCard>
          ) : d.schedule ? (
            <TimetableView data={d} showTeacher={false} showSection />
          ) : (
            <EntryWeek entries={d.entries} />
          )
        }
      </QueryBoundary>
    </AppScreen>
  );
}
