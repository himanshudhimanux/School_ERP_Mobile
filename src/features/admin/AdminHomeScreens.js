import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CalendarCheck, CalendarDays, ClipboardList, GraduationCap, Hourglass, TriangleAlert, Users, Wallet } from 'lucide-react-native';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../api/client';
import { useQuery } from '../../hooks';
import { AppScreen, EmptyState, IconTile, InfoCard, ListRow, SectionBlock, SectionHeader, StatCard, StatGrid, StatusChip, WelcomeHeader } from '../../components/common';
import { colors, layout, radius, spacing, tones, type } from '../../theme';
import { addDaysYmd, dateRange, localYmd, money, pct, titleCase } from '../../utils/format';
import { adminMenu } from './menu';

const canAttendance = (a) => a.canAny('attendance.update', 'attendance.reports');

/** One tile of the menu grid: icon plus label, the whole tile is the button. */
function MenuTile({ item, onPress }) {
  const t = tones[item.tone] || tones.primary;
  const Icon = item.icon;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={item.label} style={({ pressed }) => [styles.tile, pressed && { backgroundColor: colors.background }]}>
      <View style={[styles.tileIcon, { backgroundColor: t.bg }]}><Icon size={24} color={t.fg} /></View>
      <Text style={[type.cardTitle, styles.tileLabel]} numberOfLines={2}>{item.label}</Text>
    </Pressable>
  );
}

/** Administrator home: greeting, two headline figures and the menu of admin areas. */
export function AdminHomeScreen({ navigation }) {
  const auth = useAuth();
  const students = useQuery(() => api.get('/students/summary'), [], { enabled: auth.can('students.read') });
  const fees = useQuery(() => api.get('/fees/dashboard'), [], { enabled: auth.can('fees.read') });
  const inbox = useQuery(() => api.list('/portal/notifications', { limit: 1 }), []);
  useEffect(() => navigation.addListener('focus', () => inbox.refresh()), [navigation]); // eslint-disable-line react-hooks/exhaustive-deps
  const menu = adminMenu(auth);
  const queries = [students, fees, inbox];
  return (
    <AppScreen padded={false} onRefresh={() => queries.forEach((q) => q.refresh())} refreshing={students.refreshing || fees.refreshing}>
      <WelcomeHeader name={auth.user?.name} subtitle={auth.tenant?.school?.name} unread={inbox.data?.meta?.unread || 0} onNotifications={() => navigation.navigate('Notifications')} onProfile={() => navigation.navigate('Profile')} />
      <View style={styles.body}>
        {auth.can('students.read') || auth.can('fees.read') ? (
          <StatGrid>
            {auth.can('students.read') ? (
              <StatCard label="Active students" icon={GraduationCap} tone="info" value={students.data ? String(students.data.active) : students.error ? '—' : '…'} onPress={() => navigation.navigate('Students')} />
            ) : null}
            {auth.can('fees.read') ? (
              <StatCard label="Collected today" icon={Wallet} tone="success" value={fees.data ? money(fees.data.collection.today.amount, auth.currency) : fees.error ? '—' : '…'} onPress={() => navigation.navigate('Fees')} />
            ) : null}
          </StatGrid>
        ) : null}
        <SectionHeader title="Menu" />
        <View style={styles.grid}>
          {menu.map((m) => <MenuTile key={m.key} item={m} onPress={() => navigation.navigate(m.route)} />)}
        </View>
      </View>
    </AppScreen>
  );
}

/** School overview: students, today's attendance, fees, staff, pending leave and coming events. */
export function AdminDashboardScreen({ navigation }) {
  const auth = useAuth();
  const c = auth.currency;
  const today = localYmd();
  const students = useQuery(() => api.get('/students/summary'), [], { enabled: auth.can('students.read') });
  const daily = useQuery(() => api.get('/attendance/daily', { date: today }), [today], { enabled: canAttendance(auth) });
  const fees = useQuery(() => api.get('/fees/dashboard'), [], { enabled: auth.can('fees.read') });
  const staff = useQuery(() => api.list('/staff', { limit: 1, status: 'active' }), [], { enabled: auth.can('staff.read') });
  const leave = useQuery(() => api.list('/attendance/leave-requests', { status: 'pending', limit: 1 }), [], { enabled: canAttendance(auth) });
  const events = useQuery(() => api.get('/calendar', { from: today, to: addDaysYmd(today, 30) }), [today], { enabled: auth.can('calendar.read') });
  const all = [students, daily, fees, staff, leave, events];
  return (
    <AppScreen onRefresh={() => all.forEach((q) => q.refresh())} refreshing={all.some((q) => q.refreshing)}>
      {auth.can('students.read') || auth.can('staff.read') ? (
        <>
          <SectionHeader title="People" style={{ marginTop: 0 }} />
          <StatGrid>
            {auth.can('students.read') ? (
              <StatCard label="Active students" icon={GraduationCap} tone="info" value={students.data ? String(students.data.active) : '—'} helper={students.data?.activeNotEnrolled ? `${students.data.activeNotEnrolled} not in a class` : students.data?.session?.name} onPress={() => navigation.navigate('Students')} />
            ) : null}
            {auth.can('staff.read') ? (
              <StatCard label="Active staff" icon={Users} tone="primary" value={staff.data ? String(staff.data.meta?.total ?? staff.data.items.length) : '—'} onPress={() => navigation.navigate('Staff')} />
            ) : null}
          </StatGrid>
        </>
      ) : null}

      {canAttendance(auth) ? (
        <>
          <SectionHeader title="Attendance today" actionLabel="Open" onAction={() => navigation.navigate('Attendance')} />
          <SectionBlock query={daily}>
            {(d) =>
              !d.session ? (
                <InfoCard><EmptyState compact icon={CalendarCheck} title="No academic session today" /></InfoCard>
              ) : !d.day?.isWorkingDay ? (
                <InfoCard><EmptyState compact icon={CalendarDays} title={d.day?.title ? `Holiday: ${d.day.title}` : 'Weekly day off'} message="Attendance is not taken today." /></InfoCard>
              ) : (
                <StatGrid>
                  <StatCard label="Present" icon={CalendarCheck} tone="success" value={pct(d.totals.percentage)} helper={`${d.totals.present + d.totals.late} of ${d.totals.total} marked students`} />
                  <StatCard label="Classes submitted" icon={ClipboardList} tone={d.totals.markedSections < d.totals.sections ? 'warning' : 'success'} value={`${d.totals.markedSections} / ${d.totals.sections}`} helper={d.totals.absent ? `${d.totals.absent} absent` : undefined} />
                </StatGrid>
              )
            }
          </SectionBlock>
          {leave.data?.meta?.total ? (
            <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>
              <ListRow leading={<IconTile icon={ClipboardList} tone="warning" />} title="Student leave requests" subtitle={`${leave.data.meta.total} waiting for review`} last onPress={() => navigation.navigate('LeaveReview')} />
            </InfoCard>
          ) : null}
        </>
      ) : null}

      {auth.can('fees.read') ? (
        <>
          <SectionHeader title="Fees" actionLabel="Open" onAction={() => navigation.navigate('Fees')} />
          <SectionBlock query={fees}>
            {(d) => (
              <StatGrid>
                <StatCard label="Collected today" icon={Wallet} tone="success" value={money(d.collection.today.amount, c)} helper={`${d.collection.today.count} payments`} />
                <StatCard label="This month (net)" icon={CalendarDays} tone="primary" value={money(d.collection.month.net, c)} />
                <StatCard label="Outstanding" icon={Hourglass} tone="warning" value={money(d.outstanding.amount, c)} helper={`${d.outstanding.invoices} open invoices`} />
                <StatCard label="Overdue" icon={TriangleAlert} tone="danger" value={money(d.overdue.amount, c)} helper={`${d.overdue.students} students`} />
              </StatGrid>
            )}
          </SectionBlock>
        </>
      ) : null}

      {auth.can('calendar.read') ? (
        <>
          <SectionHeader title="Next 30 days" onAction={() => navigation.navigate('Calendar')} />
          <SectionBlock query={events}>
            {(d) =>
              d.items.length ? (
                <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>
                  {d.items.slice(0, 5).map((e, i, arr) => (
                    <ListRow key={e._id} leading={<IconTile icon={CalendarDays} tone={e.isNonWorking ? 'warning' : 'info'} />} title={e.title} subtitle={dateRange(e.startDate, e.endDate)} trailing={<StatusChip tone={e.isNonWorking ? 'warning' : 'info'} label={e.type === 'ptm' ? 'PTM' : titleCase(e.type)} />} last={i === arr.length - 1} />
                  ))}
                </InfoCard>
              ) : (
                <InfoCard><EmptyState compact icon={CalendarDays} title="Nothing on the calendar" message="No holidays or events in the next 30 days." /></InfoCard>
              )
            }
          </SectionBlock>
        </>
      ) : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.screenPadding, marginTop: -spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: layout.cardGap },
  tile: { flexBasis: '30%', flexGrow: 1, maxWidth: '32%', minHeight: 104, backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, padding: spacing.md, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  tileIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tileLabel: { textAlign: 'center', fontSize: 13 },
});
