import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Award, CalendarDays, ClipboardList, FileText } from 'lucide-react-native';
import { api } from '../../api/client';
import { useQuery } from '../../hooks';
import { AppScreen, EmptyState, FilterChips, InfoCard, ListRow, QueryBoundary, SectionHeader, SkeletonLoader, StatCard, StatGrid, StatusChip, IconTile } from '../../components/common';
import { colors, layout, spacing, type } from '../../theme';
import { date, localYmd, pct } from '../../utils/format';
import { ChildSwitcher, FamilyGate, useFamily } from '../family/FamilyContext';

const YEAR = 'year';

/** Exams that have not ended yet, from /portal/exams. */
export const upcomingExams = (exams = []) => exams.filter((e) => new Date(e.endDate) >= new Date(`${localYmd()}T00:00:00Z`));

function subjectScore(s, perExam) {
  if (!perExam) return pct(s.percentage);
  if (s.status === 'absent') return 'Absent';
  if (s.status === 'exempt') return 'Exempt';
  if (s.marks === null || s.marks === undefined) return '—';
  return `${s.marks} / ${s.maxMarks}`;
}

/** Scores exactly as the server computed them: the client never derives grades or pass/fail. */
function ResultCard({ card }) {
  const perExam = Boolean(card.exam);
  return (
    <>
      <InfoCard>
        <Text style={type.caption}>{card.session?.name}{perExam && card.exam.startDate ? ` · ${date(card.exam.startDate)}` : ''}</Text>
        <View style={styles.titleRow}>
          <Text style={[type.sectionTitle, { flex: 1 }]} accessibilityRole="header">{perExam ? card.exam.name : 'Whole year'}</Text>
          {card.result ? <StatusChip status={card.result} /> : null}
        </View>
        <Text style={type.bodySmall}>{card.student?.classSection}</Text>
      </InfoCard>
      <StatGrid>
        <StatCard label="Percentage" value={pct(card.percentage)} icon={Award} />
        <StatCard label="Grade" value={card.grade || '—'} icon={FileText} tone="info" helper={card.rankInSection ? `Rank ${card.rankInSection} in section` : null} />
        {perExam ? <StatCard label="Total" value={`${card.total ?? '—'} / ${card.maxTotal ?? '—'}`} icon={ClipboardList} tone="success" /> : null}
        {card.attendance ? <StatCard label="Attendance" value={pct(card.attendance.percentage)} icon={CalendarDays} tone="warning" /> : null}
      </StatGrid>
      <SectionHeader title="Subjects" />
      <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>
        {card.subjects.length === 0 ? <EmptyState compact title="No subject marks" /> : null}
        {card.subjects.map((s, i) => (
          <ListRow
            key={String(s.subjectId)}
            title={s.name}
            subtitle={s.remarks || null}
            last={i === card.subjects.length - 1}
            accessibilityLabel={`${s.name}: ${subjectScore(s, perExam)}${s.grade ? `, grade ${s.grade}` : ''}`}
            trailing={
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[type.cardTitle, type.numeric]}>{subjectScore(s, perExam)}</Text>
                {s.grade ? <Text style={type.caption}>Grade {s.grade}</Text> : null}
              </View>
            }
          />
        ))}
      </InfoCard>
      {card.remark ? (
        <InfoCard>
          <Text style={type.cardTitle}>Teacher’s remark</Text>
          <Text style={[type.body, { marginTop: spacing.xs }]}>{card.remark}</Text>
        </InfoCard>
      ) : null}
    </>
  );
}

function ResultDetail({ examId, sid, studentId }) {
  const q = useQuery(() => (examId === YEAR ? api.get('/portal/report-card', { studentId: sid }) : api.get(`/portal/results/${examId}`, { studentId: sid })), [examId, studentId]);
  return <QueryBoundary query={q} skeleton={<SkeletonLoader lines={4} height={88} />}>{(c) => <ResultCard card={c} />}</QueryBoundary>;
}

/** Exam selector and the selected exam's subject-wise result. Only published results appear. */
export function ResultsScreen({ navigation }) {
  const f = useFamily();
  const list = useQuery(() => api.get('/portal/results', { studentId: f.sid }), [f.studentId], { enabled: Boolean(f.studentId) });
  const schedule = useQuery(() => api.get('/portal/exams', { studentId: f.sid }), [f.studentId], { enabled: Boolean(f.studentId) });
  const [examId, setExamId] = useState(null);
  const results = useMemo(() => list.data?.results || [], [list.data]);
  useEffect(() => {
    if (results.length && examId !== YEAR && !results.some((r) => String(r.examId) === String(examId))) setExamId(String(results[results.length - 1].examId));
  }, [results, examId]);
  const upcoming = upcomingExams(schedule.data?.exams);
  const options = [...results.map((r) => ({ value: String(r.examId), label: r.exam?.name || 'Exam' })), ...(results.length > 1 ? [{ value: YEAR, label: 'Whole year' }] : [])];
  return (
    <AppScreen onRefresh={() => { list.refresh(); schedule.refresh(); }} refreshing={list.refreshing}>
      <FamilyGate>
        <ChildSwitcher />
        {upcoming.length ? (
          <InfoCard onPress={() => navigation.navigate('ExamSchedule')} accessibilityLabel={`Upcoming exam ${upcoming[0].name}. View schedule`}>
            <View style={styles.titleRow}>
              <IconTile icon={CalendarDays} tone="warning" />
              <View style={{ flex: 1 }}>
                <Text style={type.cardTitle}>{upcoming[0].name}</Text>
                <Text style={type.bodySmall}>{date(upcoming[0].startDate)} – {date(upcoming[0].endDate)}</Text>
              </View>
              <Text style={[type.button, { color: colors.accent }]}>Schedule</Text>
            </View>
          </InfoCard>
        ) : null}
        <QueryBoundary query={list}>
          {() =>
            results.length === 0 ? (
              <EmptyState icon={Award} title="No results yet" message="Results appear here once the school publishes them." />
            ) : (
              <>
                <FilterChips accessibilityLabel="Select exam" options={options} value={examId} onChange={setExamId} />
                {examId ? <ResultDetail examId={examId} sid={f.sid} studentId={f.studentId} /> : null}
              </>
            )
          }
        </QueryBoundary>
      </FamilyGate>
    </AppScreen>
  );
}

/** Exam timetable for the student's class: every exam of the session with its papers. */
export function ExamScheduleScreen() {
  const f = useFamily();
  const q = useQuery(() => api.get('/portal/exams', { studentId: f.sid }), [f.studentId], { enabled: Boolean(f.studentId) });
  return (
    <AppScreen onRefresh={q.refresh} refreshing={q.refreshing}>
      <FamilyGate>
        <ChildSwitcher />
        <QueryBoundary query={q}>
          {(d) => {
            const upcoming = upcomingExams(d.exams);
            if (!upcoming.length) return <EmptyState icon={CalendarDays} title="No upcoming exams" message="Exam dates appear here once the school schedules them." />;
            return upcoming.map((e) => (
              <View key={String(e.id)}>
                <SectionHeader title={e.name} />
                <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>
                  {e.papers.length === 0 ? <EmptyState compact title="Paper dates not set yet" /> : null}
                  {[...e.papers].sort((a, b) => String(a.date).localeCompare(String(b.date))).map((p, i) => (
                    <ListRow
                      key={i}
                      title={p.subject?.name || 'Subject'}
                      subtitle={[date(p.date), p.startTime && `${p.startTime}${p.endTime ? `–${p.endTime}` : ''}`, p.room && `Room ${p.room}`].filter(Boolean).join(' · ')}
                      trailing={<Text style={type.caption}>Max {p.maxMarks}</Text>}
                      last={i === e.papers.length - 1}
                    />
                  ))}
                </InfoCard>
              </View>
            ));
          }}
        </QueryBoundary>
      </FamilyGate>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: 2 },
});
