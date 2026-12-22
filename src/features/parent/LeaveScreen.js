import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Plane } from 'lucide-react-native';
import { api } from '../../api/client';
import { useMutation, usePagedQuery } from '../../hooks';
import { AppScreen, AppTextInput, DayStepper, EmptyState, ErrorState, InfoCard, PrimaryButton, SectionHeader, SkeletonLoader, StatusChip, TextButton, confirmAction } from '../../components/common';
import { colors, radius, spacing, type } from '../../theme';
import { date, localYmd } from '../../utils/format';
import { ChildSwitcher, FamilyGate, useFamily } from '../family/FamilyContext';

const ref = (id) => `#${String(id).slice(-6).toUpperCase()}`;
const blank = () => ({ fromDate: localYmd(), toDate: localYmd(), reason: '' });

/** Leave application for the selected child and the status of earlier requests. */
export function LeaveScreen() {
  const f = useFamily();
  const q = usePagedQuery((page) => api.list('/portal/leave-requests', { studentId: f.sid, page, limit: 20 }), [f.studentId], { enabled: Boolean(f.studentId) });
  const [form, setForm] = useState(blank);
  const add = useMutation(() => api.post('/portal/leave-requests', { studentId: f.studentId, ...form }));
  const cancel = useMutation((id) => api.post(`/portal/leave-requests/${id}/cancel`));
  const fe = add.error?.fieldErrors?.() || {};
  const reasonOk = form.reason.trim().length >= 3;
  const mine = q.items.filter((r) => String(r.studentId) === String(f.studentId));

  const submit = () =>
    add
      .mutate()
      .then((r) => {
        setForm(blank());
        q.reload();
        Alert.alert('Request sent', `Request ${ref(r._id)} is pending. You’ll see the school’s decision here.`);
      })
      .catch(() => {});

  return (
    <AppScreen onRefresh={q.reload} refreshing={q.refreshing}>
      <FamilyGate>
        <ChildSwitcher />
        <SectionHeader title={`Request leave${f.child ? ` for ${f.child.firstName || f.child.name}` : ''}`} />
        <InfoCard>
          {add.error && add.error.code !== 'VALIDATION_ERROR' ? (
            <View style={styles.error} accessibilityRole="alert"><Text style={[type.bodySmall, { color: colors.danger }]}>{add.error.message}</Text></View>
          ) : null}
          <DayStepper label="From" value={form.fromDate} min={localYmd()} onChange={(v) => setForm((s) => ({ ...s, fromDate: v, toDate: v > s.toDate ? v : s.toDate }))} />
          <DayStepper label="To" value={form.toDate} min={form.fromDate} onChange={(v) => setForm((s) => ({ ...s, toDate: v }))} />
          <AppTextInput label="Reason" value={form.reason} onChangeText={(v) => setForm((s) => ({ ...s, reason: v }))} multiline maxLength={500} helper="At least 3 characters" error={fe.reason || fe.toDate || fe.fromDate} />
          <PrimaryButton title="Send request" icon={Plane} loading={add.pending} disabled={!reasonOk} onPress={submit} />
        </InfoCard>

        <SectionHeader title="Requests" />
        {q.loading && !q.items.length ? <SkeletonLoader lines={2} height={88} /> : null}
        {q.error && !q.items.length ? <ErrorState compact error={q.error} onRetry={q.reload} /> : null}
        {!q.loading && !q.error && mine.length === 0 ? <EmptyState compact icon={Plane} title="No leave requests yet" message="Requests you send appear here with the school’s decision." /> : null}
        {mine.map((r) => (
          <InfoCard key={r._id}>
            <View style={styles.head}>
              <Text style={[type.caption, { flex: 1 }]}>Request {ref(r._id)}</Text>
              <StatusChip status={r.status} />
            </View>
            <Text style={[type.cardTitle, { marginTop: spacing.xs }]}>{date(r.fromDate)}{String(r.fromDate) !== String(r.toDate) ? ` – ${date(r.toDate)}` : ''}</Text>
            <Text style={[type.body, { marginTop: 2 }]}>{r.reason}</Text>
            {r.reviewNote || r.reviewedBy ? (
              <View style={styles.note}>
                <Text style={type.caption}>{r.status === 'approved' ? 'Approved' : r.status === 'rejected' ? 'Rejected' : 'Reviewed'}{r.reviewedBy ? ` by ${r.reviewedBy}` : ''}{r.reviewedAt ? ` · ${date(r.reviewedAt)}` : ''}</Text>
                {r.reviewNote ? <Text style={[type.body, { marginTop: 2 }]}>{r.reviewNote}</Text> : null}
              </View>
            ) : null}
            {r.status === 'pending' ? (
              <TextButton
                title="Cancel request"
                variant="text"
                loading={cancel.pending}
                style={{ alignSelf: 'flex-start', marginTop: spacing.sm }}
                onPress={() => confirmAction({ title: 'Cancel this request?', message: `${date(r.fromDate)} – ${date(r.toDate)}`, confirmLabel: 'Cancel request', destructive: true, onConfirm: () => cancel.mutate(r._id).then(q.reload).catch((e) => Alert.alert('Could not cancel', e.message)) })}
              />
            ) : null}
          </InfoCard>
        ))}
        {q.hasMore ? <TextButton title="Show older requests" loading={q.loadingMore} onPress={q.loadMore} /> : null}
      </FamilyGate>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  error: { backgroundColor: colors.dangerBg, borderRadius: radius.input, padding: spacing.md, marginBottom: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  note: { marginTop: spacing.md, padding: spacing.md, borderRadius: radius.input, backgroundColor: colors.background },
});
