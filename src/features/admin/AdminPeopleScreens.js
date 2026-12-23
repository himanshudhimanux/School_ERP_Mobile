import { useState } from 'react';
import { ActivityIndicator, FlatList, Linking, StyleSheet, Text, View } from 'react-native';
import { BadgeIndianRupee, CalendarCheck, GraduationCap, Mail, Phone, Users, Wallet } from 'lucide-react-native';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../api/client';
import { useDebounced, usePagedQuery, useQuery } from '../../hooks';
import { AppButton, AppScreen, EmptyState, ErrorState, FilterChips, IconTile, InfoCard, ListRow, ProfileAvatar, QueryBoundary, SearchInput, SectionBlock, SectionHeader, SkeletonLoader, StatCard, StatGrid, StatusChip } from '../../components/common';
import { colors, layout, spacing, type } from '../../theme';
import { date, money, pct, titleCase } from '../../utils/format';

const Card = ({ children }) => <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>{children}</InfoCard>;

function Field({ label, value, last }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <View style={[styles.field, !last && styles.fieldBorder]}>
      <Text style={[type.bodySmall, { flex: 1 }]}>{label}</Text>
      <Text style={[type.body, { flex: 1.4, textAlign: 'right' }]}>{value}</Text>
    </View>
  );
}

/** A server-paged, searchable list (shared by students and staff). */
function PagedList({ q, renderItem, empty, keyOf = (x) => String(x._id) }) {
  if (q.loading) return <SkeletonLoader lines={6} />;
  if (q.error && !q.items.length) return <ErrorState error={q.error} onRetry={q.reload} />;
  return (
    <FlatList
      data={q.items}
      keyExtractor={keyOf}
      refreshing={q.refreshing}
      onRefresh={q.reload}
      onEndReached={q.loadMore}
      onEndReachedThreshold={0.4}
      ListHeaderComponent={q.meta?.total !== undefined ? <Text style={[type.bodySmall, { marginBottom: spacing.sm }]}>{q.meta.total} found</Text> : null}
      ListEmptyComponent={empty}
      ListFooterComponent={q.loadingMore ? <ActivityIndicator color={colors.accent} style={{ margin: spacing.lg }} /> : null}
      renderItem={({ item }) => <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding, marginBottom: spacing.sm }}>{renderItem(item)}</InfoCard>}
    />
  );
}

const STUDENT_FILTERS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'alumni', label: 'Alumni' },
  { value: 'transferred', label: 'Transferred' },
  { value: 'all', label: 'All' },
];

/** All students the admin can see; search covers name, admission number and parent phone. */
export function StudentsScreen({ navigation }) {
  const [status, setStatus] = useState('active');
  const [search, setSearch] = useState('');
  const s = useDebounced(search.trim());
  const q = usePagedQuery((page) => api.list('/students', { search: s || undefined, status: status === 'all' ? undefined : status, sort: 'name', page, limit: 30 }), [status, s]);
  return (
    <AppScreen scroll={false}>
      <SearchInput value={search} onChangeText={setSearch} placeholder="Name, admission no. or parent phone" />
      <FilterChips options={STUDENT_FILTERS} value={status} onChange={setStatus} accessibilityLabel="Student status" />
      <PagedList
        q={q}
        empty={<EmptyState icon={GraduationCap} title="No students found" message={s ? 'Try another name or number.' : 'No students with this status.'} />}
        renderItem={(st) => (
          <ListRow
            leading={<ProfileAvatar name={st.fullName} uri={st.photoUrl || undefined} size={40} />}
            title={st.fullName}
            subtitle={[st.admissionNo, st.enrollment ? `${st.enrollment.displayName}${st.enrollment.rollNo ? ` · Roll ${st.enrollment.rollNo}` : ''}` : 'Not in a class'].join(' · ')}
            trailing={st.status !== 'active' ? <StatusChip status={st.status} /> : null}
            last
            onPress={() => navigation.navigate('AdminStudentDetail', { id: st._id, title: st.fullName })}
          />
        )}
      />
    </AppScreen>
  );
}

const call = (phone) => phone && Linking.openURL(`tel:${phone}`);

/** Student profile with parents, attendance and fee summary, and a shortcut to collect fees. */
export function AdminStudentDetailScreen({ route, navigation }) {
  const auth = useAuth();
  const { id } = route.params;
  const q = useQuery(() => api.get(`/students/${id}`), [id]);
  const fees = useQuery(() => api.get(`/fees/students/${id}`), [id], { enabled: auth.can('fees.read') });
  const att = useQuery(() => api.get(`/attendance/students/${id}`), [id], { enabled: auth.can('attendance.read') });
  const c = auth.currency;
  return (
    <AppScreen onRefresh={() => [q, fees, att].forEach((x) => x.refresh())} refreshing={q.refreshing}>
      <QueryBoundary query={q}>
        {(st) => (
          <>
            <InfoCard style={styles.head}>
              <ProfileAvatar name={st.fullName} uri={st.photoUrl || undefined} size={56} />
              <View style={{ flex: 1 }}>
                <Text style={type.sectionTitle}>{st.fullName}</Text>
                <Text style={type.bodySmall}>{[st.admissionNo, st.currentEnrollment?.displayName].filter(Boolean).join(' · ')}</Text>
              </View>
              <StatusChip status={st.status} />
            </InfoCard>

            {auth.can('fees.read') ? (
              <SectionBlock query={fees}>
                {(f) => (
                  <StatGrid>
                    <StatCard label="Fee balance" icon={Wallet} tone={f.summary.balance > 0 ? 'warning' : 'success'} value={money(f.summary.balance, c)} helper={f.summary.nextDue ? `Next due ${date(f.summary.nextDue.dueDate)}` : undefined} />
                    <StatCard label="Overdue" icon={Wallet} tone={f.summary.overdue > 0 ? 'danger' : 'success'} value={money(f.summary.overdue, c)} />
                  </StatGrid>
                )}
              </SectionBlock>
            ) : null}
            {auth.can('fees.collect') && st.status === 'active' ? (
              <AppButton title="Collect fee" icon={BadgeIndianRupee} onPress={() => navigation.navigate('CollectFee', { studentId: id })} style={{ marginBottom: layout.cardGap }} />
            ) : null}

            {auth.can('attendance.read') ? (
              <SectionBlock query={att}>
                {(a) => (
                  <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>
                    <ListRow leading={<IconTile icon={CalendarCheck} tone={a.summary.percentage !== null && a.summary.percentage < (a.threshold ?? 75) ? 'danger' : 'success'} />} title={`Attendance ${pct(a.summary.percentage)}`} subtitle={`${a.summary.present + a.summary.late} of ${a.summary.total} days · ${a.summary.absent} absent · ${a.session?.name || ''}`} last />
                  </InfoCard>
                )}
              </SectionBlock>
            ) : null}

            <SectionHeader title="Details" />
            <InfoCard>
              <Field label="Class" value={st.currentEnrollment ? `${st.currentEnrollment.displayName}${st.currentEnrollment.rollNo ? ` · Roll ${st.currentEnrollment.rollNo}` : ''}` : 'Not in a class'} />
              <Field label="Gender" value={titleCase(st.gender)} />
              <Field label="Date of birth" value={st.dateOfBirth ? date(st.dateOfBirth) : null} />
              <Field label="Admission date" value={st.admissionDate ? date(st.admissionDate) : null} />
              <Field label="Blood group" value={st.bloodGroup} />
              <Field label="Phone" value={st.phone} />
              <Field label="Campus" value={st.campus?.name} />
              <Field label="App login" value={st.portal?.enabled ? 'Enabled' : 'Not set up'} last />
            </InfoCard>

            <SectionHeader title="Parents and guardians" />
            {st.guardians?.length ? (
              <Card>
                {st.guardians.map((g, i) => (
                  <ListRow
                    key={String(g.guardianId)}
                    leading={<ProfileAvatar name={g.name} size={40} />}
                    title={g.name}
                    subtitle={`${titleCase(g.relation)}${g.isPrimary ? ' · Primary contact' : ''}\n${g.phone || ''}`}
                    trailing={g.phone ? <AppButton small variant="secondary" icon={Phone} title="Call" accessibilityLabel={`Call ${g.name}`} onPress={() => call(g.phone)} /> : null}
                    chevron={false}
                    last={i === st.guardians.length - 1}
                  />
                ))}
              </Card>
            ) : (
              <InfoCard><EmptyState compact icon={Users} title="No parents linked" message="Link parents from the web app." /></InfoCard>
            )}
          </>
        )}
      </QueryBoundary>
    </AppScreen>
  );
}

const STAFF_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'teacher', label: 'Teachers' },
  { value: 'principal', label: 'Principal' },
  { value: 'accountant', label: 'Accountants' },
  { value: 'staff', label: 'Office staff' },
];

/** Teachers and staff with designation and role. */
export function StaffScreen({ navigation }) {
  const [role, setRole] = useState('all');
  const [search, setSearch] = useState('');
  const s = useDebounced(search.trim());
  const q = usePagedQuery(
    async (page) => {
      const r = await api.list('/staff', { search: s || undefined, role: role === 'all' ? undefined : role, page, limit: 30 });
      return { ...r, items: r.items.map((m) => ({ ...m, _id: String(m.id) })) };
    },
    [role, s],
  );
  return (
    <AppScreen scroll={false}>
      <SearchInput value={search} onChangeText={setSearch} placeholder="Name, phone, employee code or designation" />
      <FilterChips options={STAFF_FILTERS} value={role} onChange={setRole} accessibilityLabel="Role" />
      <PagedList
        q={q}
        empty={<EmptyState icon={Users} title="No staff found" message={s ? 'Try another name.' : 'No staff with this role.'} />}
        renderItem={(m) => (
          <ListRow
            leading={<ProfileAvatar name={m.user?.name} size={40} />}
            title={m.user?.name || '—'}
            subtitle={[m.profile?.designation, (m.roleLabels || m.roles || []).join(', ')].filter(Boolean).join(' · ')}
            trailing={m.status !== 'active' ? <StatusChip status={m.status} /> : m.profile?.employmentStatus && m.profile.employmentStatus !== 'active' ? <StatusChip status={m.profile.employmentStatus} /> : null}
            last
            onPress={() => navigation.navigate('StaffDetail', { memberId: m._id, title: m.user?.name })}
          />
        )}
      />
    </AppScreen>
  );
}

/** One staff member: contact, employment record and teaching load this session. */
export function StaffDetailScreen({ route }) {
  const { memberId } = route.params;
  const q = useQuery(() => api.get(`/staff/${memberId}`), [memberId]);
  return (
    <AppScreen onRefresh={q.refresh} refreshing={q.refreshing}>
      <QueryBoundary query={q}>
        {(m) => {
          const p = m.profile;
          const t = m.teaching;
          return (
            <>
              <InfoCard style={styles.head}>
                <ProfileAvatar name={m.user?.name} size={56} />
                <View style={{ flex: 1 }}>
                  <Text style={type.sectionTitle}>{m.user?.name}</Text>
                  <Text style={type.bodySmall}>{[p?.designation, (m.roleLabels || m.roles || []).join(', ')].filter(Boolean).join(' · ')}</Text>
                </View>
                <StatusChip status={m.status} />
              </InfoCard>
              <View style={styles.actions}>
                {m.user?.phone ? <AppButton small variant="secondary" icon={Phone} title="Call" onPress={() => call(m.user.phone)} style={{ flex: 1 }} /> : null}
                {m.user?.email ? <AppButton small variant="secondary" icon={Mail} title="Email" onPress={() => Linking.openURL(`mailto:${m.user.email}`)} style={{ flex: 1 }} /> : null}
              </View>

              <SectionHeader title="Employment" />
              {p ? (
                <InfoCard>
                  <Field label="Employee code" value={p.employeeCode} />
                  <Field label="Department" value={p.department} />
                  <Field label="Designation" value={p.designation} />
                  <Field label="Employment" value={[titleCase(p.employmentType), titleCase(p.employmentStatus)].filter(Boolean).join(' · ')} />
                  <Field label="Joined" value={p.joiningDate ? date(p.joiningDate) : null} />
                  <Field label="Left" value={p.exitDate ? date(p.exitDate) : null} />
                  <Field label="Qualification" value={p.qualification} />
                  <Field label="Phone" value={m.user?.phone} />
                  <Field label="Email" value={m.user?.email} last />
                </InfoCard>
              ) : (
                <InfoCard>
                  <Field label="Phone" value={m.user?.phone} />
                  <Field label="Email" value={m.user?.email} last />
                  <Text style={[type.bodySmall, { marginTop: spacing.sm }]}>No employee record yet. Add it from the web app.</Text>
                </InfoCard>
              )}

              {t && (t.classTeacherOf?.length || t.subjects?.length) ? (
                <>
                  <SectionHeader title={`Teaching · ${t.session?.name || 'this session'}`} />
                  <Card>
                    {t.classTeacherOf.map((s, i) => (
                      <ListRow key={`ct-${s._id}`} leading={<IconTile icon={GraduationCap} tone="info" />} title={s.displayName} subtitle="Class teacher" last={i === t.classTeacherOf.length - 1 && !t.subjects.length} />
                    ))}
                    {t.subjects.map((a, i) => (
                      <ListRow key={`sub-${a._id || i}`} leading={<IconTile icon={CalendarCheck} />} title={a.subject?.name || 'Subject'} subtitle={a.section?.displayName} last={i === t.subjects.length - 1} />
                    ))}
                  </Card>
                </>
              ) : null}
            </>
          );
        }}
      </QueryBoundary>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  field: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.sm + 2 },
  fieldBorder: { borderBottomWidth: 0.5, borderBottomColor: colors.border },
  actions: { flexDirection: 'row', gap: spacing.sm, marginBottom: layout.cardGap },
});

const PARENT_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'true', label: 'App login' },
  { value: 'false', label: 'No app login' },
];

/** Parents and guardians with their children; search covers name, phone and email. */
export function ParentsScreen({ navigation }) {
  const [portal, setPortal] = useState('all');
  const [search, setSearch] = useState('');
  const s = useDebounced(search.trim());
  const q = usePagedQuery((page) => api.list('/parents', { search: s || undefined, hasPortal: portal === 'all' ? undefined : portal, page, limit: 30 }), [portal, s]);
  return (
    <AppScreen scroll={false}>
      <SearchInput value={search} onChangeText={setSearch} placeholder="Name, phone or email" />
      <FilterChips options={PARENT_FILTERS} value={portal} onChange={setPortal} accessibilityLabel="App login" />
      <PagedList
        q={q}
        empty={<EmptyState icon={Users} title="No parents found" message={s ? 'Try another name or phone number.' : 'No parents match this filter.'} />}
        renderItem={(g) => (
          <ListRow
            leading={<ProfileAvatar name={g.name} size={40} />}
            title={g.name}
            subtitle={`${g.phone || '—'}${g.children?.length ? `\n${g.children.map((ch) => `${ch.name}${ch.classSection ? ` (${ch.classSection})` : ''}`).join(', ')}` : '\nNo children linked'}`}
            trailing={g.portal?.enabled ? <StatusChip tone="success" label="App" /> : null}
            last
            onPress={() => navigation.navigate('ParentDetail', { id: g._id, title: g.name })}
          />
        )}
      />
    </AppScreen>
  );
}

/** One parent: contact details, app login status and linked children. */
export function ParentDetailScreen({ route, navigation }) {
  const auth = useAuth();
  const { id } = route.params;
  const q = useQuery(() => api.get(`/parents/${id}`), [id]);
  return (
    <AppScreen onRefresh={q.refresh} refreshing={q.refreshing}>
      <QueryBoundary query={q}>
        {(g) => (
          <>
            <InfoCard style={styles.head}>
              <ProfileAvatar name={g.name} size={56} />
              <View style={{ flex: 1 }}>
                <Text style={type.sectionTitle}>{g.name}</Text>
                <Text style={type.bodySmall}>{[g.occupation, g.phone].filter(Boolean).join(' · ')}</Text>
              </View>
            </InfoCard>
            <View style={styles.actions}>
              {g.phone ? <AppButton small variant="secondary" icon={Phone} title="Call" onPress={() => call(g.phone)} style={{ flex: 1 }} /> : null}
              {g.email ? <AppButton small variant="secondary" icon={Mail} title="Email" onPress={() => Linking.openURL(`mailto:${g.email}`)} style={{ flex: 1 }} /> : null}
            </View>

            <SectionHeader title="Details" />
            <InfoCard>
              <Field label="Phone" value={g.phone} />
              <Field label="Other phone" value={g.alternatePhone} />
              <Field label="Email" value={g.email} />
              <Field label="Occupation" value={g.occupation} />
              <Field label="Address" value={g.address} />
              <Field label="App login" value={g.portal?.enabled ? `Enabled${g.portal.email ? ` · ${g.portal.email}` : ''}` : 'Not set up'} />
              <Field label="Last app sign-in" value={g.portal?.lastLoginAt ? date(g.portal.lastLoginAt) : null} last />
            </InfoCard>

            <SectionHeader title="Children" />
            {g.children?.length ? (
              <Card>
                {g.children.map((ch, i) => (
                  <ListRow
                    key={String(ch.studentId)}
                    leading={<ProfileAvatar name={ch.name} size={40} />}
                    title={ch.name}
                    subtitle={[titleCase(ch.relation), ch.classSection || 'Not in a class', ch.admissionNo, ch.isPrimary ? 'Primary contact' : null].filter(Boolean).join(' · ')}
                    trailing={ch.status !== 'active' ? <StatusChip status={ch.status} /> : null}
                    last={i === g.children.length - 1}
                    onPress={auth.can('students.read') ? () => navigation.navigate('AdminStudentDetail', { id: String(ch.studentId), title: ch.name }) : undefined}
                  />
                ))}
              </Card>
            ) : (
              <InfoCard><EmptyState compact icon={GraduationCap} title="No children linked" message="Link this parent to a student from the web app." /></InfoCard>
            )}
          </>
        )}
      </QueryBoundary>
    </AppScreen>
  );
}
