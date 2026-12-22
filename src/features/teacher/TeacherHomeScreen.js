import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BookOpenCheck, CalendarCheck, CalendarDays, CalendarX2, CircleCheck, ClipboardCheck, Megaphone, NotebookPen } from 'lucide-react-native';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../api/client';
import { useQuery } from '../../hooks';
import { AppScreen, EmptyState, IconTile, InfoCard, ListRow, ProfileAvatar, SectionBlock, SectionHeader, StatGrid, StatusChip, WelcomeHeader } from '../../components/common';
import { colors, layout, spacing, type } from '../../theme';
import { date, dateTime } from '../../utils/format';
import { PeriodItem } from '../student/TimetableScreen';
import { periodState } from '../student/schedule';
import { entryRows, teachingClasses } from './teaching';

/** Quick action tile: icon and label, a 48 dp+ target. */
function ActionTile({ icon, label, onPress, tone = 'primary' }) {
  return (
    <InfoCard onPress={onPress} accessibilityLabel={label} style={styles.tile}>
      <IconTile icon={icon} tone={tone} />
      <Text style={[type.cardTitle, { marginTop: spacing.sm }]} numberOfLines={2}>{label}</Text>
    </InfoCard>
  );
}

/** "What classes and tasks do I have today?" (DESIGNAPP.md 7.2). */
export function TeacherHomeScreen({ navigation }) {
  const auth = useAuth();
  const can = {
    att: auth.canAny('attendance.mark', 'attendance.update'),
    tt: auth.can('timetable.read'),
    hw: auth.can('homework.create'),
    marks: auth.canAny('exams.marks', 'exams.update'),
    news: auth.can('communication.read'),
  };
  const mine = useQuery(() => api.get('/academics/my-assignments'), [], { enabled: auth.can('academics.read') });
  const today = useQuery(() => api.get('/timetable/my', { day: 'today' }), [], { enabled: can.tt });
  const daily = useQuery(() => api.get('/attendance/daily'), [], { enabled: can.att });
  const exams = useQuery(() => api.get('/exams', { status: 'draft' }), [], { enabled: can.marks });
  const notices = useQuery(() => api.list('/communication/notices', { limit: 2 }), [], { enabled: can.news });
  const inbox = useQuery(() => api.list('/portal/notifications', { limit: 1 }), []);
  useEffect(() => navigation.addListener('focus', () => inbox.refresh()), [navigation]); // eslint-disable-line react-hooks/exhaustive-deps
  const refresh = () => [mine, today, daily, exams, notices, inbox].forEach((q) => q.refresh());

  const classes = teachingClasses(mine.data);
  const ctOf = classes.filter((c) => c.isClassTeacher);
  const enrolled = new Map((daily.data?.sections || []).map((s) => [String(s.sectionId), s.enrolled]));
  const rows = today.data ? entryRows(today.data.entries, new Date().getDay()) : [];
  const states = periodState(rows.filter((r) => r.period.startTime), true);
  const openExams = (exams.data?.items || []).filter((e) => !e.marksLocked && e.paperCount > 0);
  const unmarked = daily.data?.day?.isWorkingDay ? daily.data.unmarked : [];

  return (
    <AppScreen padded={false} onRefresh={refresh} refreshing={mine.refreshing || today.refreshing}>
      <WelcomeHeader name={auth.user?.name} subtitle={auth.tenant?.school?.name} unread={inbox.data?.meta?.unread || 0} onNotifications={() => navigation.navigate('Notifications')} onProfile={() => navigation.navigate('Profile')} />
      <View style={styles.body}>
        {/* 2. profile summary */}
        <InfoCard style={styles.profile}>
          <ProfileAvatar name={auth.user?.name} size={48} />
          <View style={{ flex: 1 }}>
            <Text style={type.cardTitle} numberOfLines={1}>{auth.user?.name}</Text>
            <Text style={type.bodySmall} numberOfLines={2}>
              Teacher{mine.data?.session?.name ? ` · ${mine.data.session.name}` : ''}
              {ctOf.length ? `\nClass teacher of ${ctOf.map((c) => c.displayName).join(', ')}` : ''}
            </Text>
          </View>
          {mine.data ? <StatusChip label={`${classes.length} ${classes.length === 1 ? 'class' : 'classes'}`} tone="primary" /> : null}
        </InfoCard>

        {/* 3. today's classes */}
        {can.tt ? (
          <>
            <SectionHeader title="Today’s classes" actionLabel="Timetable" onAction={() => navigation.navigate('TeacherTimetable')} />
            <SectionBlock query={today}>
              {() =>
                rows.length ? (
                  rows.map((r) => (
                    <PeriodItem
                      key={r.key}
                      period={r.period}
                      entry={{ ...r.entry, teacher: null }}
                      showSection
                      note={enrolled.get(String(r.entry.sectionId)) ? `${enrolled.get(String(r.entry.sectionId))} students` : null}
                      state={states.get(r.period.number)}
                      onPress={() => navigation.navigate('ClassDetail', { sectionId: String(r.entry.sectionId), title: r.entry.section?.displayName })}
                    />
                  ))
                ) : (
                  <InfoCard><EmptyState compact icon={CalendarX2} title="No classes today" message="You have no periods scheduled today." /></InfoCard>
                )
              }
            </SectionBlock>
          </>
        ) : null}

        {/* 4. quick actions (permission-aware) */}
        {can.att || can.hw || can.marks || can.tt ? (
          <>
            <SectionHeader title="Quick actions" />
            <StatGrid>
              {can.att ? <ActionTile icon={CalendarCheck} tone="success" label="Mark attendance" onPress={() => navigation.navigate('Attendance')} /> : null}
              {can.hw ? <ActionTile icon={NotebookPen} tone="warning" label="Add homework" onPress={() => navigation.navigate('HomeworkForm')} /> : null}
              {can.marks ? <ActionTile icon={ClipboardCheck} tone="info" label="Enter marks" onPress={() => navigation.navigate('Marks')} /> : null}
              {can.tt ? <ActionTile icon={CalendarDays} label="View timetable" onPress={() => navigation.navigate('TeacherTimetable')} /> : null}
            </StatGrid>
          </>
        ) : null}

        {/* 5. pending tasks */}
        {can.att || can.marks ? (
          <>
            <SectionHeader title="Pending tasks" />
            {(can.att && daily.loading && !daily.data) || (can.marks && exams.loading && !exams.data) ? (
              <SectionBlock query={can.att ? daily : exams}>{() => null}</SectionBlock>
            ) : (
              <InfoCard padded={false} style={styles.list}>
                {can.att && daily.error && !daily.data ? <ListRow title="Attendance status unavailable" subtitle="Pull down to try again." /> : null}
                {unmarked.map((s) => (
                  <ListRow key={String(s.sectionId)} leading={<IconTile icon={CalendarCheck} tone="warning" />} title={`Attendance: ${s.displayName}`} subtitle="Not submitted today" trailing={<StatusChip status="not_marked" />} onPress={() => navigation.navigate('MarkAttendance', { sectionId: String(s.sectionId), date: daily.data.date ? String(daily.data.date).slice(0, 10) : undefined, title: s.displayName })} />
                ))}
                {openExams.map((e) => (
                  <ListRow key={e._id} leading={<IconTile icon={ClipboardCheck} tone="info" />} title={`Marks: ${e.name}`} subtitle={`${date(e.startDate)} – ${date(e.endDate)} · open for entry`} onPress={() => navigation.navigate('MarksSections', { examId: e._id, title: e.name })} />
                ))}
                {!unmarked.length && !openExams.length && !(daily.error && !daily.data) ? <ListRow leading={<IconTile icon={CircleCheck} tone="success" />} title="Nothing pending" subtitle={daily.data && !daily.data.day?.isWorkingDay ? 'No school today.' : 'Attendance is submitted for your classes.'} last /> : null}
              </InfoCard>
            )}
          </>
        ) : null}

        {/* 6. notices */}
        {can.news ? (
          <>
            <SectionHeader title="School notices" onAction={() => navigation.navigate('Notices')} />
            <SectionBlock query={notices}>
              {(n) =>
                n.items.length ? (
                  <InfoCard padded={false} style={styles.list}>
                    {n.items.map((x, i) => (
                      <ListRow key={x._id} leading={<IconTile icon={Megaphone} tone="info" />} title={x.title} subtitle={`${String(x.body || '').slice(0, 90)}${String(x.body || '').length > 90 ? '…' : ''}\n${dateTime(x.sentAt)}`} trailing={x.pinned ? <StatusChip label="Pinned" tone="primary" /> : null} last={i === n.items.length - 1} onPress={() => navigation.navigate('Notices')} />
                    ))}
                  </InfoCard>
                ) : (
                  <InfoCard><EmptyState compact icon={Megaphone} title="No notices" message="School notices will appear here." /></InfoCard>
                )
              }
            </SectionBlock>
          </>
        ) : null}
        {!can.tt && !can.att && !can.marks && !can.hw ? <InfoCard><EmptyState compact icon={BookOpenCheck} title="Nothing to show yet" message="Your school has not enabled teacher tools for your account." /></InfoCard> : null}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.screenPadding, marginTop: -spacing.lg },
  profile: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  list: { paddingHorizontal: layout.cardPadding },
  tile: { flexGrow: 1, flexBasis: '45%', minWidth: 140, marginBottom: 0, minHeight: 96, borderColor: colors.border },
});
