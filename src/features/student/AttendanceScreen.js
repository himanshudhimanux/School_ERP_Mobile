import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CalendarCheck, CalendarX2, Clock, Plane, TriangleAlert } from 'lucide-react-native';
import { api } from '../../api/client';
import { useQuery } from '../../hooks';
import { AppScreen, BottomSheet, EmptyState, FilterChips, InfoCard, ListRow, QueryBoundary, SectionHeader, StatCard, StatGrid, StatusChip } from '../../components/common';
import { colors, layout, radius, spacing, tones, type } from '../../theme';
import { DAYS, date, pct } from '../../utils/format';
import { ChildSwitcher, FamilyGate, useFamily } from '../family/FamilyContext';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** Letter shown in the calendar so status is never conveyed by colour alone. */
const LETTER = { present: 'P', absent: 'A', late: 'L', leave: 'Lv' };
const TONE = { present: 'success', absent: 'danger', late: 'warning', leave: 'info' };
const LEGEND = [['present', 'Present'], ['late', 'Late'], ['absent', 'Absent'], ['leave', 'Leave']];

const monthKey = (d) => `${d.getUTCFullYear()}-${String(d.getUTCMonth()).padStart(2, '0')}`;

/** Month grid: one cell per day, marked days show the status letter on its tone. */
function MonthCalendar({ year, month, byDay, onDay }) {
  const first = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  return (
    <InfoCard>
      <View style={styles.week}>
        {DAYS.map((d) => <Text key={d} style={[type.caption, styles.cell, { textAlign: 'center' }]}>{d.slice(0, 2)}</Text>)}
      </View>
      <View style={styles.grid}>
        {cells.map((n, i) => {
          if (!n) return <View key={`b${i}`} style={styles.cell} />;
          const r = byDay.get(n);
          const t = r ? tones[TONE[r.status]] : null;
          return (
            <Pressable
              key={n}
              style={styles.cell}
              disabled={!r}
              onPress={() => onDay(r)}
              accessibilityRole={r ? 'button' : undefined}
              accessibilityLabel={`${n} ${MONTHS[month]}${r ? `, ${r.status}` : ', not marked'}`}
            >
              <View style={[styles.day, t && { backgroundColor: t.bg }]}>
                <Text style={[type.bodySmall, type.numeric, { color: t ? t.fg : colors.textMuted, fontWeight: r ? '700' : '400' }]}>{n}</Text>
                {r ? <Text style={[styles.letter, { color: t.fg }]}>{LETTER[r.status]}</Text> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.legend}>
        {LEGEND.map(([s, label]) => (
          <View key={s} style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: tones[TONE[s]].bg }]}><Text style={[styles.letter, { color: tones[TONE[s]].fg }]}>{LETTER[s]}</Text></View>
            <Text style={type.caption}>{label}</Text>
          </View>
        ))}
      </View>
    </InfoCard>
  );
}

/** Attendance summary from the server, a month calendar and the day-by-day list. */
export function AttendanceScreen() {
  const f = useFamily();
  const q = useQuery(() => api.get('/portal/attendance', { studentId: f.sid }), [f.studentId], { enabled: Boolean(f.studentId) });
  return (
    <AppScreen onRefresh={q.refresh} refreshing={q.refreshing}>
      <FamilyGate>
        <ChildSwitcher />
        <QueryBoundary query={q}>{(a) => <AttendanceBody data={a} />}</QueryBoundary>
      </FamilyGate>
    </AppScreen>
  );
}

function AttendanceBody({ data: a }) {
  const months = useMemo(() => {
    const seen = new Map();
    for (const r of a.records) {
      const d = new Date(r.date);
      const k = monthKey(d);
      if (!seen.has(k)) seen.set(k, { value: k, year: d.getUTCFullYear(), month: d.getUTCMonth(), label: `${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCFullYear()}` });
    }
    return [...seen.values()];
  }, [a.records]);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const current = months.find((m) => m.value === selected) || months[0];
  const monthRecords = current ? a.records.filter((r) => monthKey(new Date(r.date)) === current.value) : [];
  const byDay = new Map(monthRecords.map((r) => [new Date(r.date).getUTCDate(), r]));
  const low = a.summary.percentage !== null && a.summary.percentage < a.threshold;

  return (
    <>
      {low ? (
        <InfoCard style={{ backgroundColor: colors.dangerBg, borderColor: colors.dangerBg }}>
          <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
            <TriangleAlert size={20} color={colors.danger} />
            <Text style={[type.cardTitle, { color: colors.danger, flex: 1 }]}>Attendance is below the required {a.threshold}%</Text>
          </View>
        </InfoCard>
      ) : null}
      <StatGrid>
        <StatCard label="Attendance" value={pct(a.summary.percentage)} icon={CalendarCheck} tone={low ? 'danger' : 'success'} helper={a.summary.total ? `${a.summary.total} days marked` : 'Not available yet'} />
        <StatCard label="Present" value={String(a.summary.present)} icon={CalendarCheck} tone="success" />
        <StatCard label="Late" value={String(a.summary.late)} icon={Clock} tone="warning" />
        <StatCard label="Absent" value={String(a.summary.absent)} icon={CalendarX2} tone="danger" />
        <StatCard label="Leave" value={String(a.summary.leave)} icon={Plane} tone="info" />
      </StatGrid>
      {a.records.length === 0 ? (
        <EmptyState icon={CalendarCheck} title="No attendance recorded yet" message="Days appear here once the class teacher marks attendance." />
      ) : (
        <>
          <SectionHeader title="By month" />
          <FilterChips accessibilityLabel="Select month" options={months} value={current?.value} onChange={setSelected} />
          {current ? <MonthCalendar year={current.year} month={current.month} byDay={byDay} onDay={setDetail} /> : null}
          <SectionHeader title={`${current ? MONTHS[current.month] : ''} days`} />
          <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>
            {monthRecords.map((r, i) => (
              <ListRow key={String(r.date)} title={`${DAYS[new Date(r.date).getUTCDay()].slice(0, 3)}, ${date(r.date)}`} subtitle={r.remark || null} trailing={<StatusChip status={r.status} />} last={i === monthRecords.length - 1} onPress={r.remark ? () => setDetail(r) : undefined} />
            ))}
          </InfoCard>
        </>
      )}
      <BottomSheet visible={Boolean(detail)} title={detail ? `${DAYS[new Date(detail.date).getUTCDay()]}, ${date(detail.date)}` : ''} onClose={() => setDetail(null)}>
        {detail ? (
          <>
            <ListRow title="Status" trailing={<StatusChip status={detail.status} />} />
            <ListRow title="Remark" subtitle={detail.remark || 'No remark'} last />
          </>
        ) : null}
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 3 },
  day: { width: 40, height: 44, borderRadius: radius.input, alignItems: 'center', justifyContent: 'center' },
  letter: { fontSize: 10, fontWeight: '700' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg, marginTop: spacing.md, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  swatch: { width: 22, height: 22, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
});
