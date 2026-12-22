import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Award, Bell, BookOpenCheck, CalendarCheck, CalendarDays, CalendarX2, Clock, IndianRupee, Megaphone, TriangleAlert } from 'lucide-react-native';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../api/client';
import { useQuery } from '../../hooks';
import { AppScreen, EmptyState, IconTile, InfoCard, ListRow, PrimaryButton, SectionBlock, SectionHeader, StatCard, StatGrid, StatusChip, WelcomeHeader } from '../../components/common';
import { colors, layout, spacing, type } from '../../theme';
import { date, dateTime, localYmd, money, pct, titleCase } from '../../utils/format';
import { ChildSwitcher, FamilyGate, useFamily } from '../family/FamilyContext';
import { PeriodItem } from '../student/TimetableScreen';
import { classesOf, dayPeriods, periodState } from '../student/schedule';

const short = (s, n = 90) => (String(s || '').length > n ? `${String(s).slice(0, n)}…` : String(s || ''));

/**
 * "How is my child doing, and what needs my attention?" (DESIGNAPP 6.2). Every child-specific
 * query is keyed by the selected child, and its data is cleared on a switch, so two children's
 * information never mixes.
 */
export function ParentHomeScreen({ navigation }) {
  const auth = useAuth();
  const f = useFamily();
  const sid = f.sid;
  const on = Boolean(f.studentId);
  const can = { att: auth.can('attendance.read'), fees: auth.can('fees.read'), hw: auth.can('homework.read'), ex: auth.can('exams.read'), tt: auth.can('timetable.read'), news: auth.can('communication.read') };
  const att = useQuery(() => api.get('/portal/attendance', { studentId: sid }), [f.studentId], { enabled: on && can.att });
  const fees = useQuery(() => api.get('/portal/fees', { studentId: sid }), [f.studentId], { enabled: on && can.fees });
  const hw = useQuery(() => api.list('/portal/homework', { studentId: sid, when: 'upcoming', limit: 1 }), [f.studentId], { enabled: on && can.hw });
  const results = useQuery(() => api.get('/portal/results', { studentId: sid }), [f.studentId], { enabled: on && can.ex });
  const tt = useQuery(() => api.get('/portal/timetable', { studentId: sid }), [f.studentId], { enabled: on && can.tt });
  const notices = useQuery(() => api.list('/communication/notices', { limit: 2 }), [], { enabled: can.news });
  const inbox = useQuery(() => api.list('/portal/notifications', { limit: 3 }), []);

  useEffect(() => navigation.addListener('focus', () => inbox.refresh()), [navigation]); // eslint-disable-line react-hooks/exhaustive-deps
  const refresh = () => [f.kids, att, fees, hw, results, tt, notices, inbox].forEach((q) => q.refresh());
  const c = auth.currency;

  const latest = att.data?.records?.[0];
  const markedToday = latest && new Date(latest.date).toISOString().slice(0, 10) === localYmd();
  const low = att.data && att.data.summary.percentage !== null && att.data.summary.percentage < att.data.threshold;
  const fs = fees.data?.summary;
  const lastResult = results.data?.results?.at(-1);
  const today = new Date().getDay();
  const rows = tt.data?.schedule?.workingDays.includes(today) ? dayPeriods(tt.data, today) : [];
  const states = periodState(rows, true);
  const nextClasses = rows.filter((r) => r.entry && states.get(r.period.number) !== 'done').slice(0, 2);
  const first = f.child?.firstName || f.child?.name;

  return (
    <AppScreen padded={false} onRefresh={refresh} refreshing={f.kids.refreshing || att.refreshing || fees.refreshing}>
      <WelcomeHeader name={auth.user?.name} subtitle={auth.tenant?.school?.name} unread={inbox.data?.meta?.unread || 0} onNotifications={() => navigation.navigate('Notifications')} onProfile={() => navigation.navigate('Profile')} />
      <View style={styles.body}>
        <FamilyGate>
          <ChildSwitcher card />

          {/* overview */}
          <StatGrid>
            {can.att ? (
              <StatCard
                label="Today"
                icon={CalendarCheck}
                tone={!markedToday ? 'neutral' : latest.status === 'absent' ? 'danger' : latest.status === 'present' ? 'success' : 'warning'}
                value={att.data ? (markedToday ? titleCase(latest.status) : 'Not marked') : att.error ? 'Not available' : '…'}
                helper={markedToday && latest.remark ? latest.remark : null}
                onPress={() => navigation.navigate('Attendance')}
              />
            ) : null}
            {can.att ? (
              <StatCard label="Attendance" icon={CalendarDays} tone={low ? 'danger' : 'success'} value={att.data ? pct(att.data.summary.percentage) : att.error ? 'Not available' : '…'} helper={low ? `Below ${att.data.threshold}% required` : att.data ? `${att.data.summary.absent} absent this year` : null} onPress={() => navigation.navigate('Attendance')} />
            ) : null}
            {can.fees ? (
              <StatCard label="Fees due" icon={IndianRupee} tone={fs?.overdue ? 'danger' : fs?.balance ? 'warning' : 'success'} value={fs ? (fs.balance ? money(fs.balance, c) : 'Paid') : fees.error ? 'Not available' : '…'} helper={fs?.overdue ? `${money(fs.overdue, c)} overdue` : null} onPress={() => navigation.navigate('Fees')} />
            ) : null}
            {can.hw ? <StatCard label="Homework pending" icon={BookOpenCheck} tone="info" value={hw.data ? String(hw.data.meta?.total ?? hw.data.items.length) : hw.error ? 'Not available' : '…'} onPress={() => navigation.navigate('FamilyHomework')} /> : null}
          </StatGrid>

          {/* fee reminder */}
          {can.fees && fs && (fs.overdue > 0 || fs.nextDue) ? (
            <InfoCard style={fs.overdue > 0 && { borderColor: colors.danger }}>
              <View style={styles.row}>
                <IconTile icon={fs.overdue > 0 ? TriangleAlert : Clock} tone={fs.overdue > 0 ? 'danger' : 'warning'} />
                <View style={{ flex: 1 }}>
                  <Text style={type.cardTitle}>{fs.overdue > 0 ? `${money(fs.overdue, c)} is overdue` : `Next fee due ${date(fs.nextDue.dueDate)}`}</Text>
                  <Text style={type.bodySmall}>{fs.overdue > 0 ? 'Please pay to avoid late fees.' : `${fs.nextDue.invoiceNo} · ${money(fs.nextDue.balance, c)}`}</Text>
                </View>
              </View>
              {fs.balance > 0 ? <PrimaryButton small title={fees.data.onlinePayment.available ? 'Pay fees' : 'View fees'} onPress={() => navigation.navigate('Fees')} style={{ marginTop: spacing.md }} /> : null}
            </InfoCard>
          ) : null}

          {/* academic snapshot */}
          {can.ex ? (
            <>
              <SectionHeader title="Latest result" actionLabel="View results" onAction={() => navigation.navigate('FamilyResults')} />
              <SectionBlock query={results}>
                {() =>
                  lastResult ? (
                    <InfoCard onPress={() => navigation.navigate('FamilyResults')} accessibilityLabel={`${lastResult.exam?.name}: ${pct(lastResult.percentage)}${lastResult.grade ? `, grade ${lastResult.grade}` : ''}`}>
                      <View style={styles.row}>
                        <IconTile icon={Award} tone="success" />
                        <View style={{ flex: 1 }}>
                          <Text style={type.cardTitle}>{lastResult.exam?.name}</Text>
                          <Text style={type.bodySmall}>{lastResult.total} / {lastResult.maxTotal}{lastResult.grade ? ` · Grade ${lastResult.grade}` : ''}{lastResult.rankInSection ? ` · Rank ${lastResult.rankInSection}` : ''}</Text>
                        </View>
                        <View style={{ alignItems: 'flex-end', gap: 4 }}>
                          <Text style={[type.sectionTitle, type.numeric]}>{pct(lastResult.percentage)}</Text>
                          {lastResult.result ? <StatusChip status={lastResult.result} /> : null}
                        </View>
                      </View>
                    </InfoCard>
                  ) : (
                    <InfoCard><EmptyState compact icon={Award} title="No results published yet" /></InfoCard>
                  )
                }
              </SectionBlock>
            </>
          ) : null}

          {/* timetable */}
          {can.tt ? (
            <>
              <SectionHeader title={`${first ? `${first}’s` : 'Today’s'} classes`} actionLabel="Timetable" onAction={() => navigation.navigate('FamilyTimetable')} />
              <SectionBlock query={tt}>
                {(t) =>
                  !t.schedule || !classesOf(rows).length ? (
                    <InfoCard><EmptyState compact icon={CalendarX2} title="No classes today" /></InfoCard>
                  ) : nextClasses.length ? (
                    nextClasses.map((r) => <PeriodItem key={r.period.number} {...r} state={states.get(r.period.number)} onPress={() => navigation.navigate('FamilyTimetable')} />)
                  ) : (
                    <InfoCard><EmptyState compact icon={CalendarCheck} title="Classes are over for today" /></InfoCard>
                  )
                }
              </SectionBlock>
            </>
          ) : null}

          {/* announcements */}
          {can.news ? (
            <>
              <SectionHeader title="Announcements" onAction={() => navigation.navigate('Messages')} />
              <SectionBlock query={notices}>
                {(n) =>
                  n.items.length ? (
                    <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>
                      {n.items.map((x, i) => <ListRow key={x._id} leading={<IconTile icon={Megaphone} tone="info" />} title={x.title} subtitle={`${short(x.body)}\n${dateTime(x.sentAt)}`} last={i === n.items.length - 1} onPress={() => navigation.navigate('Messages')} />)}
                    </InfoCard>
                  ) : (
                    <InfoCard><EmptyState compact icon={Megaphone} title="No announcements" /></InfoCard>
                  )
                }
              </SectionBlock>
            </>
          ) : null}

          {/* recent alerts from the school */}
          <SectionHeader title="Recent messages" onAction={() => navigation.navigate('Notifications')} />
          <SectionBlock query={inbox}>
            {(n) =>
              n.items.length ? (
                <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>
                  {n.items.map((x, i) => <ListRow key={x._id} leading={<IconTile icon={Bell} tone={x.readAt ? 'neutral' : 'primary'} />} title={x.title} subtitle={`${short(x.body)}\n${dateTime(x.createdAt)}`} last={i === n.items.length - 1} onPress={() => navigation.navigate('Notifications')} />)}
                </InfoCard>
              ) : (
                <InfoCard><EmptyState compact icon={Bell} title="No messages yet" message="Alerts from the school appear here." /></InfoCard>
              )
            }
          </SectionBlock>
        </FamilyGate>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.screenPadding, marginTop: -spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
