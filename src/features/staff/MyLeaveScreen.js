import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Plane } from 'lucide-react-native';
import { api } from '../../api/client';
import { useMutation, usePagedQuery, useQuery } from '../../hooks';
import { AppScreen, AppTextInput, DayStepper, EmptyState, ErrorState, FilterChips, InfoCard, PrimaryButton, SectionBlock, SectionHeader, SkeletonLoader, StatCard, StatGrid, StatusChip, TextButton, confirmAction } from '../../components/common';
import { colors, radius, spacing, type } from '../../theme';
import { date, localYmd, titleCase } from '../../utils/format';

const TYPES = ['casual', 'sick', 'earned', 'unpaid', 'other'];
const blank = () => ({ type: 'casual', fromDate: localYmd(), toDate: localYmd(), reason: '' });
const ymd = (v) => String(v).slice(0, 10);

/** Staff leave: balance, apply, and the status of earlier requests with reviewer notes. */
export function MyLeaveScreen() {
  const balance = useQuery(() => api.get('/hr/my/leave-balance'), []);
  const q = usePagedQuery((page) => api.list('/hr/my/leaves', { page, limit: 20 }), []);
  const [form, setForm] = useState(blank);
  const apply = useMutation(() => api.post('/hr/my/leaves', { ...form, reason: form.reason.trim() }));
  const cancel = useMutation((id) => api.post(`/hr/my/leaves/${id}/cancel`));
  const fe = apply.error?.fieldErrors?.() || {};
  const avail = (t) => balance.data?.types.find((x) => x.type === t)?.available;
  const refresh = () => { balance.refresh(); q.reload(); };

  const submit = () =>
    apply
      .mutate()
      .then((r) => {
        setForm(blank());
        refresh();
        Alert.alert('Leave request sent', `${r.days} working ${r.days === 1 ? 'day' : 'days'} of ${r.type} leave. You’ll see the decision here.`);
      })
      .catch(() => {});

  return (
    <AppScreen onRefresh={refresh} refreshing={q.refreshing}>
      <SectionBlock query={balance}>
        {(b) =>
          !b.types.some((t) => t.quota !== null) ? null : (
          <>
            <SectionHeader title={`Leave balance ${b.year}`} />
            <StatGrid>
              {b.types.filter((t) => t.quota !== null).map((t) => (
                <StatCard key={t.type} label={titleCase(t.type)} icon={Plane} tone={t.available === 0 ? 'danger' : 'primary'} value={`${t.available} left`} helper={`${t.taken} taken${t.pending ? ` · ${t.pending} pending` : ''} of ${t.quota}`} />
              ))}
            </StatGrid>
          </>
          )
        }
      </SectionBlock>

      <SectionHeader title="Apply for leave" />
      <InfoCard>
        {apply.error && apply.error.code !== 'VALIDATION_ERROR' ? (
          <View style={styles.error} accessibilityRole="alert"><Text style={[type.bodySmall, { color: colors.danger }]}>{apply.error.message}</Text></View>
        ) : null}
        <Text style={[type.cardTitle, { marginBottom: spacing.xs }]}>Type</Text>
        <FilterChips
          accessibilityLabel="Leave type"
          options={TYPES.map((t) => ({ value: t, label: titleCase(t), hint: avail(t) !== undefined && avail(t) !== null ? `${avail(t)} left` : null }))}
          value={form.type}
          onChange={(v) => setForm((s) => ({ ...s, type: v }))}
        />
        <DayStepper label="From" value={form.fromDate} onChange={(v) => setForm((s) => ({ ...s, fromDate: v, toDate: v > s.toDate ? v : s.toDate }))} />
        <DayStepper label="To" value={form.toDate} min={form.fromDate} onChange={(v) => setForm((s) => ({ ...s, toDate: v }))} />
        <AppTextInput label="Reason" value={form.reason} onChangeText={(v) => setForm((s) => ({ ...s, reason: v }))} multiline maxLength={500} helper="At least 3 characters. Weekly days off are not counted." error={fe.reason || fe.toDate || fe.fromDate} />
        <PrimaryButton title="Send request" icon={Plane} loading={apply.pending} disabled={form.reason.trim().length < 3} onPress={submit} />
      </InfoCard>

      <SectionHeader title="My requests" />
      {q.loading && !q.items.length ? <SkeletonLoader lines={2} height={88} /> : null}
      {q.error && !q.items.length ? <ErrorState compact error={q.error} onRetry={q.reload} /> : null}
      {!q.loading && !q.error && !q.items.length ? <EmptyState compact icon={Plane} title="No leave requests yet" message="Requests you send appear here with the decision." /> : null}
      {q.items.map((r) => {
        const cancellable = r.status === 'pending' || (r.status === 'approved' && ymd(r.fromDate) > localYmd());
        return (
          <InfoCard key={r._id}>
            <View style={styles.head}>
              <Text style={[type.caption, { flex: 1 }]}>{titleCase(r.type)} leave · {r.days} {r.days === 1 ? 'day' : 'days'}</Text>
              <StatusChip status={r.status} />
            </View>
            <Text style={[type.cardTitle, { marginTop: spacing.xs }]}>{date(r.fromDate)}{ymd(r.fromDate) !== ymd(r.toDate) ? ` – ${date(r.toDate)}` : ''}</Text>
            <Text style={[type.body, { marginTop: 2 }]}>{r.reason}</Text>
            {r.reviewedAt || r.reviewNote ? (
              <View style={styles.note}>
                <Text style={type.caption}>{titleCase(r.status)}{r.reviewedAt ? ` on ${date(r.reviewedAt)}` : ''}</Text>
                {r.reviewNote ? <Text style={[type.body, { marginTop: 2 }]}>{r.reviewNote}</Text> : null}
              </View>
            ) : null}
            {cancellable ? (
              <TextButton
                title="Cancel request"
                loading={cancel.pending}
                style={{ alignSelf: 'flex-start', marginTop: spacing.sm }}
                onPress={() => confirmAction({ title: 'Cancel this leave?', message: `${date(r.fromDate)} – ${date(r.toDate)}`, confirmLabel: 'Cancel leave', destructive: true, onConfirm: () => cancel.mutate(r._id).then(refresh).catch((e) => Alert.alert('Could not cancel', e.message)) })}
              />
            ) : null}
          </InfoCard>
        );
      })}
      {q.hasMore ? <TextButton title="Show older requests" loading={q.loadingMore} onPress={q.loadMore} /> : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  error: { backgroundColor: colors.dangerBg, borderRadius: radius.input, padding: spacing.md, marginBottom: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  note: { marginTop: spacing.md, padding: spacing.md, borderRadius: radius.input, backgroundColor: colors.background },
});
