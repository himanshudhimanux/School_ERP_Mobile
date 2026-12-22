import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CalendarX2, Coffee } from 'lucide-react-native';
import { api } from '../../api/client';
import { useQuery } from '../../hooks';
import { AppScreen, BottomSheet, EmptyState, FilterChips, InfoCard, ListRow, QueryBoundary, StatusChip } from '../../components/common';
import { colors, radius, spacing, type } from '../../theme';
import { DAYS } from '../../utils/format';
import { ChildSwitcher, FamilyGate, useFamily } from '../family/FamilyContext';
import { dayPeriods, defaultDay, periodState } from './schedule';

const STATE_LABEL = { now: 'Now', next: 'Next' };

/**
 * One period in the vertical timeline. Breaks are flat, classes are cards. `showSection`
 * (teachers) puts the class first in the second line; `note` is appended to it.
 */
export function PeriodItem({ period, entry, state, onPress, showSection = false, note }) {
  const time = (
    <View style={styles.time}>
      <Text style={[type.cardTitle, type.numeric, state === 'done' && styles.dim]}>{period.startTime}</Text>
      <Text style={[type.caption, type.numeric]}>{period.endTime}</Text>
    </View>
  );
  if (period.isBreak) {
    return (
      <View style={styles.item} accessible accessibilityLabel={`${period.label || 'Break'}, ${period.startTime} to ${period.endTime}`}>
        {time}
        <View style={styles.break}>
          <Coffee size={16} color={colors.textSecondary} />
          <Text style={type.bodySmall}>{period.label || 'Break'}</Text>
        </View>
      </View>
    );
  }
  const details = entry ? [showSection ? entry.section?.displayName : null, entry.teacher?.name, entry.room ? `Room ${entry.room}` : null, note].filter(Boolean) : [];
  const label = entry ? [entry.subject?.name, ...details].join(', ') : 'Free period';
  return (
    <View style={styles.item}>
      {time}
      <Pressable
        onPress={entry ? onPress : undefined}
        disabled={!entry}
        accessibilityRole={entry ? 'button' : undefined}
        accessibilityLabel={`${STATE_LABEL[state] ? `${STATE_LABEL[state]}: ` : ''}${label}, ${period.startTime} to ${period.endTime}`}
        style={({ pressed }) => [styles.card, state === 'now' && styles.cardNow, !entry && styles.cardFree, pressed && { backgroundColor: colors.background }]}
      >
        <View style={styles.cardHead}>
          <Text style={[type.cardTitle, { flex: 1 }, !entry && { color: colors.textSecondary }, state === 'done' && styles.dim]} numberOfLines={1}>{entry ? entry.subject?.name : 'Free period'}</Text>
          {STATE_LABEL[state] ? <StatusChip label={STATE_LABEL[state]} tone={state === 'now' ? 'success' : 'primary'} /> : null}
        </View>
        {entry ? (
          <Text style={[type.bodySmall, { marginTop: 2 }]} numberOfLines={1}>
            {details.join(' · ') || period.label || `Period ${period.number}`}
          </Text>
        ) : null}
      </Pressable>
    </View>
  );
}

/** Day selector + timeline for a timetable response (student, parent or teacher). */
export function TimetableView({ data, showTeacher = true, showSection = false }) {
  const today = new Date().getDay();
  const [day, setDay] = useState(() => defaultDay(data.schedule.workingDays, today));
  const [detail, setDetail] = useState(null);
  const rows = dayPeriods(data, day);
  const states = periodState(rows, day === today);
  const hasClasses = rows.some((r) => r.entry);
  return (
    <>
      <FilterChips
        accessibilityLabel="Select day"
        options={data.schedule.workingDays.map((d) => ({ value: d, label: DAYS[d].slice(0, 3), hint: d === today ? 'Today' : null, a11y: `${DAYS[d]}${d === today ? ', today' : ''}` }))}
        value={day}
        onChange={setDay}
      />
      <Text style={[type.sectionTitle, { marginBottom: spacing.md }]} accessibilityRole="header">
        {day === today ? 'Today' : DAYS[day]}{data.section?.displayName ? ` · ${data.section.displayName}` : ''}
      </Text>
      {hasClasses ? (
        rows.map((r) => <PeriodItem key={r.period.number} {...r} showSection={showSection} entry={r.entry && (showTeacher ? r.entry : { ...r.entry, teacher: null })} state={states.get(r.period.number)} onPress={() => setDetail(r)} />)
      ) : (
        <InfoCard><EmptyState compact icon={CalendarX2} title="No classes scheduled" message={`There are no classes on ${DAYS[day]}.`} /></InfoCard>
      )}
      <BottomSheet visible={Boolean(detail)} title={detail?.entry?.subject?.name} onClose={() => setDetail(null)}>
        {detail ? (
          <>
            <ListRow title="Time" trailing={<Text style={[type.body, type.numeric]}>{detail.period.startTime} – {detail.period.endTime}</Text>} />
            <ListRow title="Period" trailing={<Text style={type.body}>{detail.period.label || detail.period.number}</Text>} />
            {showSection && detail.entry.section ? <ListRow title="Class" trailing={<Text style={type.body}>{detail.entry.section.displayName}</Text>} /> : null}
            {detail.entry.teacher ? <ListRow title="Teacher" trailing={<Text style={type.body}>{detail.entry.teacher.name}</Text>} /> : null}
            <ListRow title="Room" trailing={<Text style={type.body}>{detail.entry.room || 'Not set'}</Text>} last />
          </>
        ) : null}
      </BottomSheet>
    </>
  );
}

export function TimetableScreen() {
  const f = useFamily();
  const q = useQuery(() => api.get('/portal/timetable', { studentId: f.sid }), [f.studentId], { enabled: Boolean(f.studentId) });
  return (
    <AppScreen onRefresh={q.refresh} refreshing={q.refreshing}>
      <FamilyGate>
        <ChildSwitcher />
        <QueryBoundary query={q}>
          {(t) => (t.schedule ? <TimetableView data={t} /> : <EmptyState icon={CalendarX2} title="No timetable yet" message="The school has not published a timetable for this class." />)}
        </QueryBoundary>
      </FamilyGate>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.sm, alignItems: 'stretch' },
  time: { width: 52, paddingTop: spacing.md, alignItems: 'flex-end' },
  card: { flex: 1, minHeight: 56, backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, justifyContent: 'center' },
  cardNow: { borderColor: colors.success, borderLeftWidth: 4 },
  cardFree: { backgroundColor: colors.background, borderStyle: 'dashed' },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  break: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, minHeight: 40, borderRadius: radius.input, backgroundColor: colors.background },
  dim: { color: colors.textSecondary },
});
