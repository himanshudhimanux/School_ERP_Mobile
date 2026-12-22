import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { CalendarCheck, NotebookPen, School, Users } from 'lucide-react-native';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../api/client';
import { useQuery } from '../../hooks';
import { AppButton, AppScreen, EmptyState, ErrorState, InfoCard, ListRow, ProfileAvatar, QueryBoundary, SearchInput, SectionHeader, SkeletonLoader, StatCard, StatGrid, StatusChip } from '../../components/common';
import { layout, spacing, type } from '../../theme';
import { date, localYmd, pct, titleCase } from '../../utils/format';
import { teachingClasses } from './teaching';

/** One assigned class: name, role, subjects taught and student count. */
function ClassCard({ c, students, session, onPress }) {
  const subjects = c.subjects.map((s) => s.name).join(', ');
  return (
    <InfoCard onPress={onPress} accessibilityLabel={`${c.displayName}${c.isClassTeacher ? ', class teacher' : ''}${subjects ? `, ${subjects}` : ''}${students != null ? `, ${students} students` : ''}`}>
      <View style={styles.head}>
        <Text style={[type.cardTitle, { flex: 1 }]} numberOfLines={1}>{c.displayName}</Text>
        {c.isClassTeacher ? <StatusChip label="Class teacher" tone="primary" /> : null}
      </View>
      <Text style={[type.bodySmall, { marginTop: spacing.xs }]} numberOfLines={2}>{subjects || 'No subjects assigned to you'}</Text>
      <Text style={[type.caption, { marginTop: spacing.xs }]}>{[students != null ? `${students} students` : null, session].filter(Boolean).join(' · ')}</Text>
    </InfoCard>
  );
}

/** Classes and sections assigned to the teacher this session (DESIGNAPP.md 7.3). */
export function ClassesScreen({ navigation }) {
  const auth = useAuth();
  const mine = useQuery(() => api.get('/academics/my-assignments'), []);
  // Student counts come with the attendance summary, which teachers who mark attendance can read.
  const daily = useQuery(() => api.get('/attendance/daily'), [], { enabled: auth.canAny('attendance.mark', 'attendance.update') });
  const [search, setSearch] = useState('');
  const classes = useMemo(() => teachingClasses(mine.data), [mine.data]);
  const counts = new Map((daily.data?.sections || []).map((s) => [String(s.sectionId), s.enrolled]));
  const needle = search.trim().toLowerCase();
  const shown = needle ? classes.filter((c) => `${c.displayName} ${c.subjects.map((s) => s.name).join(' ')}`.toLowerCase().includes(needle)) : classes;

  let state = null;
  if (mine.loading && !mine.data) state = <SkeletonLoader lines={4} height={88} />;
  else if (mine.error && !mine.data) state = <ErrorState error={mine.error} onRetry={mine.reload} />;
  return (
    <AppScreen scroll={false} padded={false}>
      <FlatList
        data={state ? [] : shown}
        keyExtractor={(c) => c.sectionId}
        contentContainerStyle={styles.list}
        onRefresh={() => { mine.refresh(); daily.refresh(); }}
        refreshing={mine.refreshing}
        ListHeaderComponent={
          <>
            {state}
            {classes.length > 6 ? <SearchInput value={search} onChangeText={setSearch} placeholder="Search classes or subjects" /> : null}
          </>
        }
        ListEmptyComponent={state ? null : needle ? <EmptyState compact title="No matching classes" message="Try another name." /> : <EmptyState icon={School} title="No classes assigned" message="Classes appear here once the school assigns you as a class teacher or subject teacher." />}
        renderItem={({ item }) => <ClassCard c={item} students={counts.get(item.sectionId)} session={mine.data?.session?.name} onPress={() => navigation.navigate('ClassDetail', { sectionId: item.sectionId, title: item.displayName })} />}
      />
    </AppScreen>
  );
}

/** A class: what the teacher does there, actions, and the student list. */
export function ClassDetailScreen({ route, navigation }) {
  const { sectionId } = route.params;
  const auth = useAuth();
  const mine = useQuery(() => api.get('/academics/my-assignments'), []);
  const roster = useQuery(() => api.get(`/students/sections/${sectionId}/roster`), [sectionId], { enabled: auth.can('students.read') });
  const c = teachingClasses(mine.data).find((x) => x.sectionId === String(sectionId));
  const [search, setSearch] = useState('');
  const needle = search.trim().toLowerCase();
  const students = (roster.data?.items || []).filter((s) => !needle || `${s.name} ${s.rollNo ?? ''} ${s.admissionNo}`.toLowerCase().includes(needle));

  return (
    <AppScreen onRefresh={() => { roster.refresh(); mine.refresh(); }} refreshing={roster.refreshing}>
      <InfoCard>
        <Text style={type.sectionTitle} accessibilityRole="header">{roster.data?.section?.displayName || c?.displayName || route.params.title}</Text>
        <Text style={[type.bodySmall, { marginTop: spacing.xs }]}>
          {[c?.isClassTeacher ? 'You are the class teacher' : null, c?.subjects.length ? `You teach ${c.subjects.map((s) => s.name).join(', ')}` : null].filter(Boolean).join(' · ') || 'Your class'}
        </Text>
        <View style={styles.actions}>
          {auth.canAny('attendance.mark', 'attendance.update') ? <AppButton small variant="secondary" icon={CalendarCheck} title="Attendance" style={{ flex: 1 }} onPress={() => navigation.navigate('MarkAttendance', { sectionId, date: localYmd(), title: c?.displayName || route.params.title })} /> : null}
          {auth.can('homework.create') && c ? <AppButton small variant="secondary" icon={NotebookPen} title="Homework" style={{ flex: 1 }} onPress={() => navigation.navigate('HomeworkForm', { sectionId })} /> : null}
        </View>
      </InfoCard>

      {auth.can('students.read') ? (
        <>
          <SectionHeader title={roster.data ? `Students (${roster.data.count})` : 'Students'} />
          {(roster.data?.count || 0) > 10 ? <SearchInput value={search} onChangeText={setSearch} placeholder="Search name or roll number" /> : null}
          <QueryBoundary query={roster}>
            {() =>
              students.length ? (
                <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>
                  {students.map((s, i) => (
                    <ListRow
                      key={String(s.studentId)}
                      leading={<ProfileAvatar name={s.name} uri={s.photoUrl} size={40} />}
                      title={s.name}
                      subtitle={`Roll ${s.rollNo ?? '–'} · ${s.admissionNo}`}
                      last={i === students.length - 1}
                      onPress={() => navigation.navigate('StudentDetail', { studentId: String(s.studentId), student: s, className: roster.data.section.displayName })}
                    />
                  ))}
                </InfoCard>
              ) : (
                <InfoCard><EmptyState compact icon={Users} title={needle ? 'No matching students' : 'No students yet'} message={needle ? 'Try another name or roll number.' : 'Students appear here once they are enrolled in this class.'} /></InfoCard>
              )
            }
          </QueryBoundary>
        </>
      ) : null}
    </AppScreen>
  );
}

/**
 * Basic student information for the teacher, plus the attendance summary when allowed.
 * Parent contacts and other personal details are deliberately not shown here.
 */
export function StudentDetailScreen({ route }) {
  const { studentId, student: s, className } = route.params;
  const auth = useAuth();
  const att = useQuery(() => api.get(`/attendance/students/${studentId}`), [studentId], { enabled: auth.can('attendance.read') });
  return (
    <AppScreen onRefresh={att.refresh} refreshing={att.refreshing}>
      <InfoCard style={styles.hero}>
        <ProfileAvatar name={s?.name} uri={s?.photoUrl} size={64} />
        <View style={{ flex: 1 }}>
          <Text style={type.sectionTitle} numberOfLines={2}>{s?.name}</Text>
          <Text style={type.bodySmall}>{className}</Text>
        </View>
      </InfoCard>
      <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>
        <ListRow title="Roll number" trailing={<Text style={type.body}>{s?.rollNo ?? 'Not set'}</Text>} />
        <ListRow title="Admission number" trailing={<Text style={type.body}>{s?.admissionNo}</Text>} />
        <ListRow title="Gender" trailing={<Text style={type.body}>{s?.gender ? titleCase(s.gender) : 'Not recorded'}</Text>} last />
      </InfoCard>
      {auth.can('attendance.read') ? (
        <>
          <SectionHeader title="Attendance this session" />
          <QueryBoundary query={att}>
            {(a) => (
              <>
                <StatGrid>
                  <StatCard label="Attendance" icon={CalendarCheck} tone={a.summary.percentage !== null && a.summary.percentage < a.threshold ? 'danger' : 'success'} value={pct(a.summary.percentage)} helper={`${a.summary.total} days marked`} />
                  <StatCard label="Absent" icon={CalendarCheck} tone="danger" value={String(a.summary.absent)} helper={`Late ${a.summary.late} · Leave ${a.summary.leave}`} />
                </StatGrid>
                {a.records.slice(0, 5).length ? (
                  <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>
                    {a.records.slice(0, 5).map((r, i, arr) => <ListRow key={String(r.date)} title={date(r.date)} subtitle={r.remark || null} trailing={<StatusChip status={r.status} />} last={i === arr.length - 1} />)}
                  </InfoCard>
                ) : null}
              </>
            )}
          </QueryBoundary>
        </>
      ) : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: layout.screenPadding, paddingTop: spacing.lg, paddingBottom: spacing.huge, flexGrow: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
