import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CalendarDays, CircleCheck, CreditCard, Lock, Monitor, Sparkles } from 'lucide-react-native';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../api/client';
import { useQuery } from '../../hooks';
import { AppScreen, EmptyState, FilterChips, IconTile, InfoCard, ListRow, QueryBoundary, SectionHeader, StatCard, StatGrid, StatusChip } from '../../components/common';
import { colors, layout, spacing, type } from '../../theme';
import { date, dateRange, localYmd, money, monthLabel, titleCase } from '../../utils/format';

const Card = ({ children, style }) => <InfoCard padded={false} style={[{ paddingHorizontal: layout.cardPadding }, style]}>{children}</InfoCard>;
const WebNote = ({ children }) => (
  <InfoCard style={styles.note}>
    <IconTile icon={Monitor} tone="neutral" />
    <Text style={[type.bodySmall, { flex: 1 }]}>{children}</Text>
  </InfoCard>
);

/* ------------------------------ academic calendar ------------------------------ */

const EVENT_TYPES = [
  { value: 'all', label: 'All' },
  { value: 'holiday', label: 'Holidays' },
  { value: 'vacation', label: 'Vacations' },
  { value: 'event', label: 'Events' },
  { value: 'exam', label: 'Exams' },
  { value: 'ptm', label: 'PTM' },
  { value: 'other', label: 'Other' },
];
const typeLabel = (t) => (t === 'ptm' ? 'Parent-teacher meeting' : titleCase(t));
const monthKey = (d) => new Date(d).toISOString().slice(0, 7);

/** The current session's holidays and events, grouped by month; upcoming first by default. */
export function CalendarScreen() {
  const [when, setWhen] = useState('upcoming');
  const [kind, setKind] = useState('all');
  const q = useQuery(() => api.get('/calendar'), []);
  const today = localYmd();
  const groups = useMemo(() => {
    const items = (q.data?.items || []).filter((e) => (kind === 'all' || e.type === kind) && (when === 'all' || new Date(e.endDate || e.startDate).toISOString().slice(0, 10) >= today));
    const map = new Map();
    for (const e of items) {
      const k = monthKey(e.startDate);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(e);
    }
    return [...map.entries()];
  }, [q.data, kind, when, today]);
  return (
    <AppScreen onRefresh={q.refresh} refreshing={q.refreshing}>
      <FilterChips options={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'all', label: 'Whole session' }]} value={when} onChange={setWhen} accessibilityLabel="Period" />
      <FilterChips options={EVENT_TYPES} value={kind} onChange={setKind} accessibilityLabel="Event type" />
      <QueryBoundary query={q}>
        {(d) => (
          <>
            {d.session?.name ? <Text style={[type.bodySmall, { marginBottom: spacing.sm }]}>Session {d.session.name}</Text> : null}
            {groups.length === 0 ? (
              <InfoCard><EmptyState compact icon={CalendarDays} title="Nothing to show" message={when === 'upcoming' ? 'No upcoming holidays or events of this type.' : 'No holidays or events of this type in this session.'} /></InfoCard>
            ) : (
              groups.map(([month, events]) => (
                <View key={month}>
                  <SectionHeader title={monthLabel(month)} />
                  <Card>
                    {events.map((e, i) => (
                      <ListRow
                        key={e._id}
                        leading={<IconTile icon={CalendarDays} tone={e.isNonWorking ? 'warning' : 'info'} />}
                        title={e.title}
                        subtitle={`${dateRange(e.startDate, e.endDate)}${e.isNonWorking ? ' · School closed' : ''}${e.description ? `\n${e.description}` : ''}`}
                        trailing={<StatusChip tone={e.isNonWorking ? 'warning' : 'info'} label={e.type === 'ptm' ? 'PTM' : typeLabel(e.type)} />}
                        last={i === events.length - 1}
                      />
                    ))}
                  </Card>
                </View>
              ))
            )}
            <WebNote>Add or change holidays and events from the web app.</WebNote>
          </>
        )}
      </QueryBoundary>
    </AppScreen>
  );
}

/* ------------------------------ HR payroll ------------------------------ */

const RUN_TONE = { draft: 'warning', finalized: 'info', paid: 'success' };

/** Monthly payroll runs with their status and totals. */
export function PayrollScreen({ navigation }) {
  const auth = useAuth();
  const q = useQuery(() => api.get('/hr/payroll'), []);
  return (
    <AppScreen onRefresh={q.refresh} refreshing={q.refreshing}>
      <QueryBoundary query={q}>
        {(runs) => (
          <>
            {runs.length ? (
              <Card>
                {runs.map((r, i) => (
                  <ListRow
                    key={r._id}
                    leading={<IconTile icon={CreditCard} tone={RUN_TONE[r.status] || 'primary'} />}
                    title={monthLabel(r.month)}
                    subtitle={`${r.totals?.staff ?? 0} staff · ${money(r.totals?.net, auth.currency)} net`}
                    trailing={<StatusChip tone={RUN_TONE[r.status]} label={titleCase(r.status)} />}
                    last={i === runs.length - 1}
                    onPress={() => navigation.navigate('PayrollRun', { id: r._id, title: `Payroll ${monthLabel(r.month)}` })}
                  />
                ))}
              </Card>
            ) : (
              <InfoCard><EmptyState compact icon={CreditCard} title="No payroll yet" message="Prepare a month’s payroll from the web app." /></InfoCard>
            )}
            <WebNote>Preparing, finalizing and paying payroll, and setting salaries, are done from the web app.</WebNote>
          </>
        )}
      </QueryBoundary>
    </AppScreen>
  );
}

/** One payroll month: totals and every payslip. */
export function PayrollRunScreen({ route }) {
  const auth = useAuth();
  const c = auth.currency;
  const q = useQuery(() => api.get(`/hr/payroll/${route.params.id}`), [route.params.id]);
  return (
    <AppScreen onRefresh={q.refresh} refreshing={q.refreshing}>
      <QueryBoundary query={q}>
        {(r) => (
          <>
            <View style={styles.runHead}>
              <StatusChip tone={RUN_TONE[r.status]} label={titleCase(r.status)} />
              {r.status === 'paid' ? <Text style={type.bodySmall}>Paid {date(r.paidAt)} · {titleCase(r.paymentMethod)}{r.voucherNo ? ` · ${r.voucherNo}` : ''}</Text> : null}
            </View>
            <StatGrid>
              <StatCard label="Net pay" icon={CreditCard} tone="success" value={money(r.totals?.net, c)} helper={`${r.totals?.staff ?? r.payslips.length} staff`} />
              <StatCard label="Gross" icon={CreditCard} tone="primary" value={money(r.totals?.gross ?? r.payslips.reduce((t, p) => t + p.gross, 0), c)} />
            </StatGrid>
            {r.status === 'draft' ? <Text style={[type.bodySmall, { marginBottom: spacing.md }]}>Draft payslips are not visible to staff until the payroll is finalized.</Text> : null}
            <SectionHeader title="Payslips" />
            {r.payslips.length ? (
              <Card>
                {r.payslips.map((p, i) => (
                  <ListRow
                    key={p._id}
                    title={p.employee?.name || '—'}
                    subtitle={`${p.employee?.designation ? `${p.employee.designation} · ` : ''}Gross ${money(p.gross, c)} · Deductions ${money(p.totalDeductions, c)}${p.unpaidLeaveDays > 0 ? `\n${p.unpaidLeaveDays} unpaid leave days` : ''}`}
                    trailing={<Text style={[type.cardTitle, type.numeric]}>{money(p.net, c)}</Text>}
                    last={i === r.payslips.length - 1}
                  />
                ))}
              </Card>
            ) : (
              <InfoCard><EmptyState compact title="No staff with a salary" message="Set salaries on the web app, then recalculate." /></InfoCard>
            )}
          </>
        )}
      </QueryBoundary>
    </AppScreen>
  );
}

/* ------------------------------ subscription ------------------------------ */

const SUB_TONE = { active: 'success', trialing: 'info', past_due: 'warning', expired: 'danger', cancelled: 'danger', suspended: 'danger' };

function Usage({ label, used, max }) {
  const near = max && used >= max * 0.9;
  return (
    <View style={styles.usage}>
      <Text style={[type.body, { flex: 1 }]}>{label}</Text>
      <Text style={[type.cardTitle, type.numeric, near && { color: colors.danger }]}>{used ?? 0} <Text style={type.bodySmall}>/ {max ?? 'Unlimited'}</Text></Text>
    </View>
  );
}

/** The school's plan, its limits and usage, and which modules it includes. */
export function SubscriptionScreen() {
  const q = useQuery(() => api.get('/subscription'), []);
  return (
    <AppScreen onRefresh={q.refresh} refreshing={q.refreshing}>
      <QueryBoundary query={q}>
        {(s) => (
          <>
            <InfoCard>
              <View style={styles.planHead}>
                <IconTile icon={Sparkles} tone="warning" size={48} />
                <View style={{ flex: 1 }}>
                  <Text style={type.bodySmall}>Current plan</Text>
                  <Text style={type.screenTitle}>{s.planName || 'No plan'}</Text>
                </View>
                <StatusChip tone={SUB_TONE[s.status] || 'neutral'} label={titleCase(s.status)} />
              </View>
              <Text style={[type.bodySmall, { marginTop: spacing.md }]}>
                {s.status === 'trialing' ? `Trial ends ${date(s.trialEndsAt)}` : s.currentPeriodEnd ? `Current period ends ${date(s.currentPeriodEnd)}` : ''}
                {s.billingCycle ? ` · Billed ${s.billingCycle}` : ''}
              </Text>
            </InfoCard>

            <SectionHeader title="Usage" />
            <InfoCard>
              <Usage label="Students" used={s.usage?.maxStudents} max={s.limits?.maxStudents} />
              <Usage label="Staff logins" used={s.usage?.maxUsers} max={s.limits?.maxUsers} />
              <Usage label="Campuses" used={s.usage?.maxCampuses} max={s.limits?.maxCampuses} />
            </InfoCard>

            <SectionHeader title="Modules" />
            <Card>
              {(s.modules || []).map((m, i, arr) => (
                <ListRow
                  key={m.key}
                  leading={<IconTile icon={m.included ? CircleCheck : Lock} tone={m.included ? 'success' : 'neutral'} />}
                  title={m.label}
                  trailing={<StatusChip tone={m.included ? 'success' : 'neutral'} label={m.included ? 'Included' : 'Not included'} />}
                  last={i === arr.length - 1}
                />
              ))}
            </Card>
            <WebNote>To change your plan, contact the platform administrator.</WebNote>
          </>
        )}
      </QueryBoundary>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  note: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.md },
  runHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap', marginBottom: spacing.md },
  planHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  usage: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm },
});
