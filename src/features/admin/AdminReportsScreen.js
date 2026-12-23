import { Text, View } from 'react-native';
import { BookOpen, CalendarCheck, GraduationCap, Hotel, Monitor, Users, Wallet } from 'lucide-react-native';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../api/client';
import { useQuery } from '../../hooks';
import { AppScreen, EmptyState, IconTile, InfoCard, QueryBoundary, SectionHeader, StatCard, StatGrid } from '../../components/common';
import { colors, spacing, type } from '../../theme';
import { date, money, monthLabel, pct, titleCase } from '../../utils/format';
import { BarList, ColumnChart } from './charts';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortMonth = (ym) => MONTHS_SHORT[Number(String(ym).slice(5, 7)) - 1] || ym;

/**
 * School analytics from GET /reports/overview. The server includes only the sections the member
 * may see (students, staff, attendance, fees, exams, library, hostel), each computed from stored
 * records; this screen shows whichever arrive. CSV exports stay on the web app.
 */
export function ReportsScreen() {
  const auth = useAuth();
  const c = auth.currency;
  const q = useQuery(() => api.get('/reports/overview'), []);
  return (
    <AppScreen onRefresh={q.refresh} refreshing={q.refreshing}>
      <QueryBoundary query={q}>
        {(d) => {
          const any = ['students', 'staff', 'attendance', 'fees', 'exams', 'library', 'hostel'].some((k) => d[k]);
          return (
            <>
              <Text style={[type.bodySmall, { marginBottom: spacing.sm }]}>As of {date(d.asOf)}{d.session ? ` · Session ${d.session.name}` : ''}</Text>
              {!any ? <InfoCard><EmptyState compact title="No reports available" message="Your role does not include any report areas." /></InfoCard> : null}

              {d.attendance ? (
                <>
                  <SectionHeader title="Attendance, last 30 days" />
                  <InfoCard>
                    {d.attendance.days.length ? (
                      <ColumnChart
                        data={d.attendance.days.map((x) => ({ key: x.date, label: `${date(x.date)} · ${x.present + x.late} of ${x.total} present`, short: date(x.date).slice(0, 6), value: x.percentage }))}
                        format={pct}
                        accessibilityLabel={`Daily attendance, average ${pct(d.attendance.average)}`}
                      />
                    ) : (
                      <EmptyState compact icon={CalendarCheck} title="No registers submitted" message="Attendance from the last 30 days appears here." />
                    )}
                  </InfoCard>
                  <StatGrid>
                    <StatCard label="30-day average" icon={CalendarCheck} tone="success" value={pct(d.attendance.average)} />
                    <StatCard label="Today" icon={CalendarCheck} tone="info" value={d.attendance.today ? pct(d.attendance.today.percentage) : '—'} helper={d.attendance.today ? `${d.attendance.today.sections} classes submitted` : 'Not marked yet'} />
                  </StatGrid>
                </>
              ) : null}

              {d.fees ? (
                <>
                  <SectionHeader title="Fee collection, last 12 months" />
                  <InfoCard>
                    <ColumnChart
                      data={d.fees.months.map((m) => ({ key: m.month, label: `${monthLabel(m.month)} · ${m.count} payments`, short: shortMonth(m.month), value: m.amount }))}
                      format={(v) => money(v, c)}
                      accessibilityLabel="Fee receipts per month"
                    />
                  </InfoCard>
                  <StatGrid>
                    <StatCard label="Received (12 months)" icon={Wallet} tone="success" value={money(d.fees.totals.received, c)} helper={d.fees.totals.refunded ? `${money(d.fees.totals.refunded, c)} refunded` : `${d.fees.totals.payments} payments`} />
                    <StatCard label="Outstanding" icon={Wallet} tone="warning" value={money(d.fees.outstanding.balance, c)} helper={`${money(d.fees.outstanding.overdue, c)} overdue`} />
                  </StatGrid>
                  {d.fees.outstandingByClass.length ? (
                    <>
                      <SectionHeader title="Outstanding by class" />
                      <InfoCard>
                        <BarList
                          rows={d.fees.outstandingByClass.map((r) => ({ key: String(r.classId ?? r.name), label: r.name, value: r.balance, helper: `${r.students} students${r.overdue ? ` · ${money(r.overdue, c)} overdue` : ''}` }))}
                          format={(v) => money(v, c)}
                          tone={colors.warning}
                        />
                      </InfoCard>
                    </>
                  ) : null}
                </>
              ) : null}

              {d.students ? (
                <>
                  <SectionHeader title="Students" />
                  <StatGrid>
                    <StatCard label="Active students" icon={GraduationCap} tone="info" value={String(d.students.active)} helper={d.students.activeNotEnrolled ? `${d.students.activeNotEnrolled} not in a class` : undefined} />
                  </StatGrid>
                  {d.students.byClass.length ? (
                    <InfoCard>
                      <BarList rows={d.students.byClass.map((r) => ({ key: String(r.classId), label: r.name, value: r.students }))} />
                    </InfoCard>
                  ) : null}
                  {Object.keys(d.students.byGender || {}).length ? (
                    <InfoCard>
                      <BarList rows={Object.entries(d.students.byGender).map(([g, n]) => ({ key: g, label: titleCase(g), value: n }))} tone={colors.info} />
                    </InfoCard>
                  ) : null}
                </>
              ) : null}

              {d.staff ? (
                <>
                  <SectionHeader title={`Staff · ${d.staff.active} active`} />
                  <InfoCard>
                    {d.staff.byRole.length ? <BarList rows={d.staff.byRole.map((r) => ({ key: r.role, label: r.label || titleCase(r.role), value: r.count }))} /> : <EmptyState compact icon={Users} title="No active staff" />}
                  </InfoCard>
                </>
              ) : null}

              {d.exams ? (
                <>
                  <SectionHeader title="Recent exam results" />
                  <InfoCard>
                    {d.exams.exams.length ? (
                      <BarList rows={d.exams.exams.map((e) => ({ key: String(e.examId), label: e.name, value: e.passRate ?? 0, helper: `${e.pass} passed · ${e.fail} failed${e.average !== null ? ` · average ${pct(e.average)}` : ''}` }))} format={pct} tone={colors.success} />
                    ) : (
                      <EmptyState compact title="No published results" message="Pass rates of published exams appear here." />
                    )}
                  </InfoCard>
                </>
              ) : null}

              {d.library || d.hostel ? (
                <>
                  <SectionHeader title="Campus services" />
                  <StatGrid>
                    {d.library ? <StatCard label="Library books on loan" icon={BookOpen} tone="primary" value={String(d.library.onLoan ?? 0)} helper={`${d.library.overdue ?? 0} overdue · ${d.library.titles ?? 0} titles`} /> : null}
                    {d.hostel ? <StatCard label="Hostel occupancy" icon={Hotel} tone="info" value={pct(d.hostel.occupancy)} helper={`${d.hostel.occupied} of ${d.hostel.beds} beds`} /> : null}
                  </StatGrid>
                </>
              ) : null}

              <InfoCard style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.md }}>
                <IconTile icon={Monitor} tone="neutral" />
                <View style={{ flex: 1 }}>
                  <Text style={type.bodySmall}>Download CSV reports (students, attendance, fee payments, defaulters, exam results) from the web app.</Text>
                </View>
              </InfoCard>
            </>
          );
        }}
      </QueryBoundary>
    </AppScreen>
  );
}
