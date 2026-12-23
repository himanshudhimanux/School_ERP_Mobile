import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { BadgeIndianRupee, CalendarDays, Check, CircleCheck, Globe, Hourglass, Receipt, Store, TriangleAlert, Wallet } from 'lucide-react-native';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../api/client';
import { useDebounced, useMutation, usePagedQuery, useQuery } from '../../hooks';
import { AppButton, AppScreen, AppTextInput, BottomSheet, DayStepper, Divider, EmptyState, ErrorState, FilterChips, IconTile, InfoCard, ListRow, PrimaryButton, ProfileAvatar, QueryBoundary, SearchInput, SectionHeader, SkeletonLoader, StatCard, StatGrid, StatusChip, describeError } from '../../components/common';
import { colors, layout, radius, spacing, type } from '../../theme';
import { addDaysYmd, date, dateTime, fromMinor, localYmd, money, titleCase, toMinor } from '../../utils/format';

export const PAYMENT_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'card', label: 'Card' },
  { value: 'other', label: 'Other' },
];
const NEEDS_REFERENCE = ['cheque', 'bank_transfer', 'upi', 'card'];
const OPEN = ['unpaid', 'partially_paid'];
const newKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${Math.random().toString(36).slice(2, 10)}`;
const methodLabel = (m) => PAYMENT_METHODS.find((x) => x.value === m)?.label || titleCase(m);

const Card = ({ children }) => <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>{children}</InfoCard>;

/** Collection, outstanding and overdue figures, recent receipts and fees due this week. */
export function FeeDashboardScreen({ navigation }) {
  const auth = useAuth();
  const c = auth.currency;
  const q = useQuery(() => api.get('/fees/dashboard'), []);
  const canCollect = auth.can('fees.collect');
  return (
    <AppScreen onRefresh={q.refresh} refreshing={q.refreshing} footer={canCollect ? <PrimaryButton title="Collect fee" icon={BadgeIndianRupee} onPress={() => navigation.navigate('CollectFee')} /> : null}>
      <QueryBoundary query={q}>
        {(d) => (
          <>
            <StatGrid>
              <StatCard label="Collected today" icon={Wallet} tone="success" value={money(d.collection.today.amount, c)} helper={`${d.collection.today.count} payments`} />
              <StatCard label="This month (net)" icon={CalendarDays} tone="primary" value={money(d.collection.month.net, c)} helper={d.collection.month.refunds ? `${money(d.collection.month.refunds, c)} refunded` : `${money(d.collection.month.amount, c)} received`} />
              <StatCard label="Outstanding" icon={Hourglass} tone="warning" value={money(d.outstanding.amount, c)} helper={`${d.outstanding.invoices} open invoices`} />
              <StatCard label="Overdue" icon={TriangleAlert} tone="danger" value={money(d.overdue.amount, c)} helper={`${d.overdue.invoices} invoices · ${d.overdue.students} students`} />
            </StatGrid>

            <SectionHeader title="This month by channel" />
            <Card>
              <ListRow leading={<IconTile icon={Store} />} title="At the counter" subtitle={`${d.collection.offline.count} payments`} trailing={<Text style={[type.cardTitle, type.numeric]}>{money(d.collection.offline.amount, c)}</Text>} />
              <ListRow leading={<IconTile icon={Globe} tone="info" />} title="Online" subtitle={`${d.collection.online.count} payments`} trailing={<Text style={[type.cardTitle, type.numeric]}>{money(d.collection.online.amount, c)}</Text>} last />
            </Card>

            <SectionHeader title="Recent payments" onAction={() => navigation.navigate('Payments')} />
            {d.recentPayments.length ? (
              <Card>
                {d.recentPayments.slice(0, 5).map((p, i, arr) => (
                  <ListRow key={String(p._id)} leading={<IconTile icon={Receipt} tone="success" />} title={p.student?.name || p.receiptNo} subtitle={`${p.receiptNo} · ${date(p.paidAt)}`} trailing={<Text style={[type.cardTitle, type.numeric]}>{money(p.amount, c)}</Text>} last={i === arr.length - 1} onPress={() => navigation.navigate('Receipt', { paymentId: String(p._id), staff: true })} />
                ))}
              </Card>
            ) : (
              <InfoCard><EmptyState compact icon={Receipt} title="No payments yet" /></InfoCard>
            )}

            <SectionHeader title="Due in the next 7 days" />
            {d.upcomingDue.length ? (
              <Card>
                {d.upcomingDue.map((inv, i, arr) => (
                  <ListRow
                    key={String(inv._id)}
                    title={inv.student?.name || inv.invoiceNo}
                    subtitle={`${inv.title || inv.invoiceNo} · due ${date(inv.dueDate)}`}
                    trailing={<Text style={[type.cardTitle, type.numeric]}>{money(inv.balance, c)}</Text>}
                    last={i === arr.length - 1}
                    onPress={canCollect && inv.studentId ? () => navigation.navigate('CollectFee', { studentId: String(inv.studentId) }) : undefined}
                  />
                ))}
              </Card>
            ) : (
              <InfoCard><EmptyState compact icon={CircleCheck} title="Nothing due this week" /></InfoCard>
            )}
          </>
        )}
      </QueryBoundary>
    </AppScreen>
  );
}

const RANGES = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'Last 7 days' },
  { value: 'month', label: 'This month' },
  { value: 'all', label: 'All' },
];
function rangeOf(key) {
  const today = localYmd();
  if (key === 'today') return { from: today, to: today };
  if (key === 'week') return { from: addDaysYmd(today, -6), to: today };
  if (key === 'month') return { from: `${today.slice(0, 8)}01`, to: today };
  return {};
}

/** Receipts, newest first, filtered by date range or receipt number. */
export function PaymentsScreen({ navigation }) {
  const auth = useAuth();
  const [range, setRange] = useState('today');
  const [search, setSearch] = useState('');
  const s = useDebounced(search.trim());
  const q = usePagedQuery((page) => api.list('/fees/payments', { ...rangeOf(range), search: s || undefined, page, limit: 25 }), [range, s]);
  return (
    <AppScreen scroll={false}>
      <SearchInput value={search} onChangeText={setSearch} placeholder="Receipt number" />
      <FilterChips options={RANGES} value={range} onChange={setRange} accessibilityLabel="Date range" />
      {q.loading ? (
        <SkeletonLoader lines={5} />
      ) : q.error && !q.items.length ? (
        <ErrorState error={q.error} onRetry={q.reload} />
      ) : (
        <FlatList
          data={q.items}
          keyExtractor={(p) => String(p._id)}
          refreshing={q.refreshing}
          onRefresh={q.reload}
          onEndReached={q.loadMore}
          onEndReachedThreshold={0.4}
          ListEmptyComponent={<EmptyState icon={Receipt} title="No payments" message={s ? 'No receipt matches this number.' : 'No payments were recorded in this period.'} />}
          ListFooterComponent={q.loadingMore ? <ActivityIndicator color={colors.accent} style={{ margin: spacing.lg }} /> : null}
          renderItem={({ item: p }) => (
            <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding, marginBottom: spacing.sm }}>
              <ListRow
                title={p.student?.name || '—'}
                subtitle={`${p.receiptNo} · ${dateTime(p.paidAt)}\n${p.source === 'online' ? 'Online' : methodLabel(p.method)}${p.invoices?.length ? ` · ${p.invoices.join(', ')}` : ''}`}
                trailing={
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Text style={[type.cardTitle, type.numeric]}>{money(p.amount, auth.currency)}</Text>
                    {p.status !== 'completed' ? <StatusChip status={p.status} /> : null}
                  </View>
                }
                last
                onPress={() => navigation.navigate('Receipt', { paymentId: String(p._id), staff: true })}
              />
            </InfoCard>
          )}
        />
      )}
    </AppScreen>
  );
}

/** Step 1 of collecting a fee: find the student by name, admission number or parent's phone. */
function StudentPicker({ onPick }) {
  const [search, setSearch] = useState('');
  const s = useDebounced(search.trim());
  const q = useQuery(() => api.list('/students', { search: s, limit: 20, sort: 'name' }), [s], { enabled: s.length >= 2 });
  return (
    <>
      <SearchInput value={search} onChangeText={setSearch} placeholder="Student name, admission no. or parent phone" />
      {s.length < 2 ? (
        <InfoCard><EmptyState compact icon={BadgeIndianRupee} title="Find the student" message="Type at least two letters or digits to search." /></InfoCard>
      ) : (
        <QueryBoundary query={q} compact>
          {(r) =>
            r.items.length ? (
              <Card>
                {r.items.map((st, i) => (
                  <ListRow key={st._id} leading={<ProfileAvatar name={st.fullName} size={40} />} title={st.fullName} subtitle={[st.admissionNo, st.enrollment?.displayName, st.primaryGuardian?.name].filter(Boolean).join(' · ')} trailing={st.status !== 'active' ? <StatusChip status={st.status} /> : null} last={i === r.items.length - 1} onPress={() => onPick(st._id)} />
                ))}
              </Card>
            ) : (
              <InfoCard><EmptyState compact title="No students found" message="Check the spelling, or search by admission number." /></InfoCard>
            )
          }
        </QueryBoundary>
      )}
    </>
  );
}

/**
 * Record a counter payment (cash, UPI, cheque…). The server applies it with a balance check in a
 * transaction and returns the receipt; the same idempotency key is sent on a retry so a payment
 * can never be recorded twice by tapping again or after a timeout.
 */
export function CollectFeeScreen({ route, navigation }) {
  const auth = useAuth();
  const c = auth.currency;
  const [studentId, setStudentId] = useState(route.params?.studentId || null);
  const account = useQuery(() => api.get(`/fees/students/${studentId}`), [studentId], { enabled: Boolean(studentId) });
  const open = useMemo(() => (account.data?.invoices || []).filter((i) => OPEN.includes(i.status) && i.balance > 0), [account.data]);
  const [amounts, setAmounts] = useState({}); // invoiceId → text; missing = full balance, '' = not paying
  const [form, setForm] = useState({ method: 'cash', reference: '', notes: '', paidAt: localYmd() });
  const [review, setReview] = useState(false);
  const key = useRef(newKey());
  const pay = useMutation((body) => api.post('/fees/payments', body));

  const pick = (id) => {
    setStudentId(id);
    setAmounts({});
    pay.reset();
    key.current = newKey();
  };
  const amountOf = (i) => (amounts[i._id] === undefined ? i.balance : amounts[i._id] === '' ? 0 : toMinor(amounts[i._id]));
  const rows = open.map((i) => {
    const on = amounts[i._id] !== '';
    const a = amountOf(i);
    return { invoice: i, on, amount: a, error: on && (a === null || a <= 0 || a > i.balance) ? `Enter 1 to ${money(i.balance, c)}` : null };
  });
  const chosen = rows.filter((r) => r.on);
  const invalid = chosen.some((r) => r.error);
  const total = chosen.reduce((t, r) => t + (r.error ? 0 : r.amount), 0);
  const refMissing = NEEDS_REFERENCE.includes(form.method) && !form.reference.trim();
  const canReview = chosen.length > 0 && !invalid && !refMissing && total > 0;

  const submit = () =>
    pay
      .mutate({
        studentId,
        allocations: chosen.map((r) => ({ invoiceId: String(r.invoice._id), amount: r.amount })),
        method: form.method,
        reference: form.reference.trim() || undefined,
        notes: form.notes.trim() || undefined,
        paidAt: form.paidAt === localYmd() ? undefined : new Date(`${form.paidAt}T12:00:00`).toISOString(),
        idempotencyKey: key.current,
      })
      .then((r) => {
        setReview(false);
        navigation.replace('Receipt', { paymentId: String(r.id || r._id), receipt: r, staff: true, justPaid: true, replayed: Boolean(r.replayed) });
      })
      .catch((e) => {
        setReview(false);
        if (e.code === 'BALANCE_CHANGED' || e.code === 'AMOUNT_EXCEEDS_BALANCE') {
          // Someone else took a payment meanwhile: show the new balances; a new attempt gets a new key.
          key.current = newKey();
          setAmounts({});
          account.reload();
          Alert.alert('Balance changed', 'This student’s balance changed while you were entering the payment. The latest balances are shown now; check the amounts and try again.');
        }
      });

  if (!studentId) {
    return (
      <AppScreen>
        <StudentPicker onPick={pick} />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      footer={
        account.data && open.length ? (
          <View style={styles.footer}>
            <View style={{ flex: 1 }}>
              <Text style={type.bodySmall}>Collecting</Text>
              <Text style={[type.screenTitle, type.numeric]}>{money(total, c)}</Text>
            </View>
            <AppButton title="Review payment" disabled={!canReview || pay.pending} onPress={() => setReview(true)} />
          </View>
        ) : null
      }
    >
      <QueryBoundary query={account}>
        {(acc) => (
          <>
            <InfoCard style={styles.studentCard}>
              <ProfileAvatar name={acc.student.name} size={48} />
              <View style={{ flex: 1 }}>
                <Text style={type.cardTitle}>{acc.student.name}</Text>
                <Text style={type.bodySmall}>{acc.student.admissionNo}</Text>
                <Text style={[type.bodySmall, { marginTop: 2 }]}>
                  Balance <Text style={[type.cardTitle, type.numeric]}>{money(acc.summary.balance, c)}</Text>
                  {acc.summary.overdue > 0 ? <Text style={{ color: colors.danger }}>{` · Overdue ${money(acc.summary.overdue, c)}`}</Text> : null}
                </Text>
              </View>
              {route.params?.studentId ? null : <AppButton small variant="text" title="Change" onPress={() => pick(null)} />}
            </InfoCard>

            {pay.error && !['BALANCE_CHANGED', 'AMOUNT_EXCEEDS_BALANCE'].includes(pay.error.code) ? (
              <InfoCard style={styles.errorBanner}>
                <TriangleAlert size={20} color={colors.danger} />
                <Text style={[type.body, { flex: 1 }]}>{describeError(pay.error).message}</Text>
              </InfoCard>
            ) : null}

            {open.length === 0 ? (
              <InfoCard><EmptyState compact icon={CircleCheck} title="No dues" message="This student has no unpaid fees." /></InfoCard>
            ) : (
              <>
                <SectionHeader title="Fees to pay" />
                {rows.map(({ invoice: i, on, error }) => (
                  <InfoCard key={String(i._id)} style={[styles.invoice, on && styles.invoiceOn]}>
                    <Pressable
                      onPress={() => setAmounts((m) => ({ ...m, [i._id]: on ? '' : fromMinor(i.balance) }))}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={`Pay ${i.title}, balance ${money(i.balance, c)}`}
                      style={styles.invoiceHead}
                    >
                      <View style={[styles.check, on && styles.checkOn]}>{on ? <Check size={16} color={colors.white} /> : null}</View>
                      <View style={{ flex: 1 }}>
                        <Text style={type.cardTitle}>{i.title}</Text>
                        <Text style={type.bodySmall}>{i.invoiceNo} · due {date(i.dueDate)}</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end', gap: 4 }}>
                        <Text style={[type.cardTitle, type.numeric]}>{money(i.balance, c)}</Text>
                        <StatusChip status={i.displayStatus} />
                      </View>
                    </Pressable>
                    {on ? (
                      <AppTextInput
                        label="Amount now"
                        keyboardType="decimal-pad"
                        value={amounts[i._id] ?? fromMinor(i.balance)}
                        onChangeText={(t) => setAmounts((m) => ({ ...m, [i._id]: t }))}
                        error={error}
                        style={{ marginTop: spacing.md, marginBottom: 0 }}
                      />
                    ) : null}
                  </InfoCard>
                ))}

                <SectionHeader title="Payment" />
                <Text style={[type.bodySmall, { marginBottom: spacing.sm }]}>Payment method</Text>
                <View style={styles.methods}>
                  {PAYMENT_METHODS.map((m) => {
                    const sel = form.method === m.value;
                    return (
                      <Pressable key={m.value} onPress={() => setForm((f) => ({ ...f, method: m.value }))} accessibilityRole="radio" accessibilityState={{ checked: sel }} style={[styles.method, sel && styles.methodOn]}>
                        <Text style={[type.button, { color: sel ? colors.white : colors.textPrimary }]}>{m.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                {form.method !== 'cash' ? (
                  <AppTextInput
                    label={form.method === 'cheque' ? 'Cheque number' : 'Transaction reference'}
                    value={form.reference}
                    onChangeText={(t) => setForm((f) => ({ ...f, reference: t }))}
                    helper={NEEDS_REFERENCE.includes(form.method) ? 'Required for this method' : 'Optional'}
                    error={pay.error?.fieldErrors?.().reference}
                    autoCapitalize="characters"
                  />
                ) : null}
                <DayStepper label="Payment date" value={form.paidAt} max={localYmd()} todayLabel onChange={(v) => setForm((f) => ({ ...f, paidAt: v }))} />
                <AppTextInput label="Notes (optional)" value={form.notes} onChangeText={(t) => setForm((f) => ({ ...f, notes: t }))} maxLength={300} />
              </>
            )}
          </>
        )}
      </QueryBoundary>

      <BottomSheet visible={review} title="Confirm payment" onClose={() => !pay.pending && setReview(false)}>
        <Text style={type.cardTitle}>{account.data?.student.name}</Text>
        <Text style={[type.bodySmall, { marginBottom: spacing.sm }]}>{account.data?.student.admissionNo}</Text>
        {chosen.map((r) => (
          <View key={String(r.invoice._id)} style={styles.line}>
            <Text style={[type.body, { flex: 1 }]}>{r.invoice.title}</Text>
            <Text style={[type.body, type.numeric]}>{money(r.amount, c)}</Text>
          </View>
        ))}
        <Divider style={{ marginVertical: spacing.sm }} />
        <View style={styles.line}>
          <Text style={[type.cardTitle, { flex: 1 }]}>Total</Text>
          <Text style={[type.cardTitle, type.numeric]}>{money(total, c)}</Text>
        </View>
        <Text style={[type.bodySmall, { marginTop: spacing.sm, marginBottom: spacing.lg }]}>
          {methodLabel(form.method)}{form.reference.trim() ? ` · Ref ${form.reference.trim()}` : ''} · {date(`${form.paidAt}T00:00:00Z`)}
        </Text>
        <PrimaryButton title={`Record ${money(total, c)}`} loading={pay.pending} disabled={pay.pending} onPress={submit} />
        <AppButton variant="text" title="Back" disabled={pay.pending} onPress={() => setReview(false)} style={{ marginTop: spacing.sm }} />
      </BottomSheet>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  studentCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  errorBanner: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.dangerBg, borderColor: colors.dangerBg },
  invoice: { padding: layout.cardPadding },
  invoiceOn: { borderColor: colors.accent },
  invoiceHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: layout.touch },
  check: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  methods: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  method: { minHeight: 44, paddingHorizontal: spacing.lg, borderRadius: radius.input, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, justifyContent: 'center' },
  methodOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  line: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.xs + 2 },
});
