import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { BookOpenCheck, CalendarCheck, CalendarDays, CalendarX2, Megaphone, School } from 'lucide-react-native';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../api/client';
import { useQuery } from '../../hooks';
import { AppScreen, EmptyState, InfoCard, ListRow, SectionBlock, SectionHeader, StatCard, StatGrid, StatusChip, WelcomeHeader, IconTile } from '../../components/common';
import { layout, spacing } from '../../theme';
import { date, dateTime, localYmd, pct, titleCase } from '../../utils/format';
import { ChildSwitcher, FamilyGate, useFamily } from '../family/FamilyContext';
import { HomeworkCard } from './HomeworkScreens';
import { upcomingExams } from './ResultsScreens';
import { PeriodItem } from './TimetableScreen';
import { classesOf, dayPeriods, periodState } from './schedule';

/** "What do I need to know or do today?" (DESIGNAPP.md 5.2). */
export function StudentHomeScreen({ navigation }) {
  const auth = useAuth();
  const f = useFamily();
  const on = Boolean(f.studentId);
  const can = { att: auth.can('attendance.read'), tt: auth.can('timetable.read'), hw: auth.can('homework.read'), ex: auth.can('exams.read'), news: auth.can('communication.read') };
  const att = useQuery(() => api.get('/portal/attendance'), [f.studentId], { enabled: on && can.att });
  const tt = useQuery(() => api.get('/portal/timetable'), [f.studentId], { enabled: on && can.tt });
  const hw = useQuery(() => api.list('/portal/homework', { when: 'upcoming', limit: 3 }), [f.studentId], { enabled: on && can.hw });
  const exams = useQuery(() => api.get('/portal/exams'), [f.studentId], { enabled: on && can.ex });
  const notices = useQuery(() => api.list('/communication/notices', { limit: 2 }), [f.studentId], { enabled: on && can.news });
  const inbox = useQuery(() => api.list('/portal/notifications', { limit: 1 }), []);

  // Unread count changes when notifications are read on another screen.
  useEffect(() => navigation.addListener('focus', () => inbox.refresh()), [navigation]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = () => [f.kids, att, tt, hw, exams, notices, inbox].forEach((q) => q.refresh());
  const child = f.child;

  // Today: attendance status if marked today, else the session percentage.
  const latest = att.data?.records?.[0];
  const markedToday = latest && new Date(latest.date).toISOString().slice(0, 10) === localYmd();
  const today = new Date().getDay();
  const todayRows = tt.data?.schedule && tt.data.schedule.workingDays.includes(today) ? dayPeriods(tt.data, today) : [];
  const todayClasses = classesOf(todayRows);
  const states = periodState(todayRows, true);
  const preview = todayRows.filter((r) => r.entry && states.get(r.period.number) !== 'done').slice(0, 3);

  return (
    <AppScreen padded={false} onRefresh={refresh} refreshing={f.kids.refreshing || att.refreshing}>
      <WelcomeHeader name={child?.name || auth.user?.name} subtitle={auth.tenant?.school?.name} unread={inbox.data?.meta?.unread || 0} onNotifications={() => navigation.navigate('Notifications')} onProfile={() => navigation.navigate('Profile')} />
      <View style={styles.body}>
        <FamilyGate>
          <ChildSwitcher card />

          {/* 3. today summary */}
          <StatGrid>
            {can.att ? (
              <StatCard
                label={markedToday ? 'Today' : 'Attendance'}
                icon={CalendarCheck}
                tone={markedToday ? (latest.status === 'absent' ? 'danger' : latest.status === 'present' ? 'success' : 'warning') : 'success'}
                value={att.data ? (markedToday ? titleCase(latest.status) : pct(att.data.summary.percentage)) : att.error ? 'Not available' : '…'}
                helper={att.data ? (markedToday ? `${pct(att.data.summary.percentage)} this year` : 'Today not marked yet') : null}
                onPress={() => navigation.navigate('Attendance')}
              />
            ) : null}
            {can.tt ? <StatCard label="Classes today" icon={CalendarDays} tone="info" value={tt.data ? String(todayClasses.length) : tt.error ? 'Not available' : '…'} onPress={() => navigation.navigate('Timetable')} /> : null}
            {can.hw ? <StatCard label="Homework pending" icon={BookOpenCheck} tone="warning" value={hw.data ? String(hw.data.meta?.total ?? hw.data.items.length) : hw.error ? 'Not available' : '…'} onPress={() => navigation.navigate('Homework')} /> : null}
          </StatGrid>

          {/* 4. today's timetable */}
          {can.tt ? (
            <>
              <SectionHeader title="Today’s classes" actionLabel="View timetable" onAction={() => navigation.navigate('Timetable')} />
              <SectionBlock query={tt}>
                {(t) =>
                  !t.schedule || !todayClasses.length ? (
                    <InfoCard><EmptyState compact icon={CalendarX2} title="No classes today" message={t.schedule ? 'Enjoy your day.' : 'No timetable published yet.'} /></InfoCard>
                  ) : !preview.length ? (
                    <InfoCard><EmptyState compact icon={CalendarCheck} title="Classes are over for today" /></InfoCard>
                  ) : (
                    preview.map((r) => <PeriodItem key={r.period.number} {...r} state={states.get(r.period.number)} onPress={() => navigation.navigate('Timetable')} />)
                  )
                }
              </SectionBlock>
            </>
          ) : null}

          {/* 5. homework */}
          {can.hw ? (
            <>
              <SectionHeader title="Homework" onAction={() => navigation.navigate('Homework')} />
              <SectionBlock query={hw}>
                {(h) =>
                  h.items.length ? (
                    h.items.map((item) => <HomeworkCard key={item._id} item={item} compact onPress={() => navigation.navigate('HomeworkDetail', { id: item._id })} />)
                  ) : (
                    <InfoCard><EmptyState compact icon={BookOpenCheck} title="No pending homework" message="You’re all caught up." /></InfoCard>
                  )
                }
              </SectionBlock>
            </>
          ) : null}

          {/* 6. upcoming exams */}
          {can.ex ? (
            <SectionBlock query={exams}>
              {(d) => {
                const up = upcomingExams(d.exams).slice(0, 2);
                if (!up.length) return null;
                return (
                  <>
                    <SectionHeader title="Upcoming exams" actionLabel="View schedule" onAction={() => navigation.navigate('ExamSchedule')} />
                    <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>
                      {up.map((e, i) => (
                        <ListRow key={String(e.id)} leading={<IconTile icon={School} tone="warning" />} title={e.name} subtitle={`${date(e.startDate)} – ${date(e.endDate)}`} last={i === up.length - 1} onPress={() => navigation.navigate('ExamSchedule')} />
                      ))}
                    </InfoCard>
                  </>
                );
              }}
            </SectionBlock>
          ) : null}

          {/* 7. announcements */}
          {can.news ? (
            <>
              <SectionHeader title="Announcements" onAction={() => navigation.navigate('Notices')} />
              <SectionBlock query={notices}>
                {(n) =>
                  n.items.length ? (
                    <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>
                      {n.items.map((x, i) => (
                        <ListRow key={x._id} leading={<IconTile icon={Megaphone} tone="info" />} title={x.title} subtitle={`${String(x.body || '').slice(0, 90)}${String(x.body || '').length > 90 ? '…' : ''}\n${dateTime(x.sentAt)}`} trailing={x.pinned ? <StatusChip label="Pinned" tone="primary" /> : null} last={i === n.items.length - 1} onPress={() => navigation.navigate('Notices')} />
                      ))}
                    </InfoCard>
                  ) : (
                    <InfoCard><EmptyState compact icon={Megaphone} title="No announcements" message="School announcements will appear here." /></InfoCard>
                  )
                }
              </SectionBlock>
            </>
          ) : null}
        </FamilyGate>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.screenPadding, marginTop: -spacing.lg },
});
