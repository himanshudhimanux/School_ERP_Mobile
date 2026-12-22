import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { Ban, BookOpenCheck, CircleCheck, NotebookPen, PencilLine, Plus, Trash2 } from 'lucide-react-native';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../api/client';
import { useMutation, usePagedQuery, useQuery } from '../../hooks';
import { useUnsavedGuard } from '../../app/useUnsavedGuard';
import { AppButton, AppScreen, AppTextInput, BottomSheet, DayStepper, EmptyState, ErrorState, FilterChips, InfoCard, ListRow, PrimaryButton, QueryBoundary, SkeletonLoader, StatusChip, confirmAction } from '../../components/common';
import { colors, layout, radius, spacing, type } from '../../theme';
import { addDaysYmd, date, dateTime, localYmd } from '../../utils/format';
import { teachingClasses } from './teaching';

const ymdOf = (v) => (v ? String(v).slice(0, 10) : null);

/** Teacher homework card: class and subject, title, dates and status. */
function TeacherHomeworkCard({ item, onPress }) {
  return (
    <InfoCard onPress={onPress} accessibilityLabel={`${item.section?.displayName}, ${item.subject?.name}: ${item.title}. Due ${date(item.dueDate)}. ${item.displayStatus.replace('_', ' ')}`}>
      <View style={styles.head}>
        <Text style={[type.caption, { color: colors.accent, flex: 1 }]} numberOfLines={1}>{item.section?.displayName} · {item.subject?.name?.toUpperCase()}</Text>
        <StatusChip status={item.displayStatus} />
      </View>
      <Text style={[type.cardTitle, { marginTop: spacing.xs }]} numberOfLines={2}>{item.title}</Text>
      <Text style={[type.bodySmall, { marginTop: spacing.xs }]}>Set {date(item.assignedOn)} · Due {date(item.dueDate)}</Text>
    </InfoCard>
  );
}

const FILTERS = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past due' },
  { value: 'cancelled', label: 'Cancelled' },
];
const filterQuery = (f) => {
  const today = localYmd();
  if (f === 'upcoming') return { status: 'published', from: today, order: 'asc' };
  if (f === 'past') return { status: 'published', to: addDaysYmd(today, -1) };
  return { status: 'cancelled' };
};

/** Homework the teacher has set (DESIGNAPP.md 7.5). The backend has no drafts or submissions. */
export function TeacherHomeworkScreen({ navigation }) {
  const auth = useAuth();
  const [filter, setFilter] = useState('upcoming');
  const q = usePagedQuery((page) => api.list('/homework', { mine: 'true', ...filterQuery(filter), page, limit: 20 }), [filter]);
  useEffect(() => navigation.addListener('focus', () => q.reload()), [navigation]); // eslint-disable-line react-hooks/exhaustive-deps
  const canCreate = auth.can('homework.create');

  let state = null;
  if (q.loading && !q.items.length) state = <SkeletonLoader lines={4} height={96} />;
  else if (q.error && !q.items.length) state = <ErrorState error={q.error} onRetry={q.reload} />;
  const empty = {
    upcoming: { title: 'No upcoming homework', message: canCreate ? 'Homework you set appears here until its due date.' : 'Homework you set appears here.' },
    past: { title: 'No past homework', message: 'Homework moves here after its due date.' },
    cancelled: { title: 'Nothing cancelled', message: 'Homework you cancel appears here.' },
  }[filter];

  return (
    <AppScreen scroll={false} padded={false} footer={canCreate ? <PrimaryButton title="Add homework" icon={Plus} onPress={() => navigation.navigate('HomeworkForm')} /> : null}>
      <FlatList
        data={state ? [] : q.items}
        keyExtractor={(h) => h._id}
        contentContainerStyle={styles.list}
        onRefresh={q.reload}
        refreshing={q.refreshing}
        onEndReached={q.loadMore}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={<><FilterChips accessibilityLabel="Homework filter" options={FILTERS} value={filter} onChange={setFilter} />{state}</>}
        ListEmptyComponent={state ? null : <EmptyState icon={BookOpenCheck} {...empty} />}
        ListFooterComponent={q.loadingMore ? <ActivityIndicator color={colors.accent} style={{ margin: spacing.lg }} /> : null}
        renderItem={({ item }) => <TeacherHomeworkCard item={item} onPress={() => navigation.navigate('TeacherHomeworkDetail', { id: item._id })} />}
      />
    </AppScreen>
  );
}

/** Homework detail with edit, cancel and delete for its author. */
export function TeacherHomeworkDetailScreen({ route, navigation }) {
  const { id, justSaved } = route.params;
  const auth = useAuth();
  const q = useQuery(() => api.get(`/homework/${id}`), [id]);
  const cancel = useMutation((reason) => api.post(`/homework/${id}/cancel`, reason ? { reason } : {}));
  const remove = useMutation(() => api.del(`/homework/${id}`));
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  useEffect(() => navigation.addListener('focus', () => q.refresh()), [navigation]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <AppScreen onRefresh={q.refresh} refreshing={q.refreshing}>
      <QueryBoundary query={q}>
        {(h) => {
          const open = h.status === 'published';
          return (
            <>
              {justSaved ? (
                <InfoCard style={[styles.banner, { backgroundColor: colors.successBg, borderColor: colors.success }]}>
                  <CircleCheck size={20} color={colors.success} />
                  <Text style={[type.body, { flex: 1 }]} accessibilityRole="alert">{justSaved === 'created' ? 'Homework set. Students and parents can see it now.' : 'Changes saved.'}</Text>
                </InfoCard>
              ) : null}
              <InfoCard>
                <View style={styles.head}>
                  <Text style={[type.caption, { color: colors.accent, flex: 1 }]}>{h.section?.displayName} · {h.subject?.name?.toUpperCase()}</Text>
                  <StatusChip status={h.displayStatus} />
                </View>
                <Text style={[type.sectionTitle, { marginTop: spacing.xs }]} accessibilityRole="header">{h.title}</Text>
                <Text style={[type.body, { marginTop: spacing.md }]} selectable>{h.instructions || 'No instructions added.'}</Text>
              </InfoCard>
              <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>
                <ListRow title="Assigned" trailing={<Text style={type.body}>{date(h.assignedOn)}</Text>} />
                <ListRow title="Due" trailing={<Text style={type.body}>{date(h.dueDate)}</Text>} />
                <ListRow title="Set by" trailing={<Text style={type.body}>{h.teacher?.name || '—'}</Text>} />
                <ListRow title="Last changed" trailing={<Text style={type.body}>{dateTime(h.updatedAt)}</Text>} last />
              </InfoCard>
              {h.status === 'cancelled' ? (
                <InfoCard style={styles.banner}>
                  <Ban size={20} color={colors.danger} />
                  <Text style={[type.body, { flex: 1 }]}>Cancelled{h.cancelReason ? `: ${h.cancelReason}` : '.'}</Text>
                </InfoCard>
              ) : null}
              {h.canEdit && open && auth.can('homework.update') ? (
                <View style={styles.actions}>
                  <AppButton variant="secondary" icon={PencilLine} title="Edit" style={{ flex: 1 }} onPress={() => navigation.navigate('HomeworkForm', { id: h._id })} />
                  <AppButton variant="secondary" icon={Ban} title="Cancel" style={{ flex: 1 }} onPress={() => setCancelling(true)} />
                </View>
              ) : null}
              {h.canEdit && auth.can('homework.delete') ? (
                <AppButton
                  variant="text"
                  icon={Trash2}
                  title="Delete homework"
                  loading={remove.pending}
                  style={{ marginTop: spacing.sm }}
                  onPress={() => confirmAction({ title: 'Delete this homework?', message: 'Students and parents will no longer see it. To keep a record, cancel it instead.', confirmLabel: 'Delete', destructive: true, onConfirm: () => remove.mutate().then(() => navigation.goBack()).catch((e) => Alert.alert('Could not delete', e.message)) })}
                />
              ) : null}
              {!h.canEdit ? <Text style={[type.caption, { marginTop: spacing.md }]}>Only the teacher who set this homework can change it.</Text> : null}
            </>
          );
        }}
      </QueryBoundary>
      <BottomSheet visible={cancelling} title="Cancel homework?" onClose={() => !cancel.pending && setCancelling(false)}>
        <Text style={[type.bodySmall, { marginBottom: spacing.md }]}>Students and parents will see it as cancelled.</Text>
        <AppTextInput label="Reason (optional)" value={reason} onChangeText={setReason} maxLength={300} multiline />
        <AppButton
          title="Cancel homework"
          variant="danger"
          loading={cancel.pending}
          onPress={() => cancel.mutate(reason.trim()).then((r) => { setCancelling(false); setReason(''); q.setData(r); }).catch((e) => Alert.alert('Could not cancel', e.message))}
        />
      </BottomSheet>
    </AppScreen>
  );
}

/** Option chips inside a card, for the class and subject choices. */
function ChoiceGroup({ label, options, value, onChange, disabled, error }) {
  return (
    <View style={{ marginBottom: spacing.lg }}>
      <Text style={[type.cardTitle, { marginBottom: spacing.xs }]}>{label}</Text>
      {disabled ? (
        <View style={styles.fixed}><Text style={type.body}>{options.find((o) => o.value === value)?.label || '—'}</Text></View>
      ) : (
        <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel={label}>
          {options.map((o) => {
            const on = o.value === value;
            return (
              <AppButton key={o.value} small variant={on ? 'primary' : 'secondary'} title={o.label} accessibilityLabel={`${o.label}${on ? ', selected' : ''}`} onPress={() => onChange(o.value)} />
            );
          })}
        </View>
      )}
      {error ? <Text style={[type.bodySmall, { color: colors.danger, marginTop: spacing.xs }]}>{error}</Text> : null}
    </View>
  );
}

/**
 * Create or edit homework. Classes and subjects come from the teacher's assignments (class
 * teachers may set homework for any subject of their class); the API checks it again.
 */
export function HomeworkFormScreen({ route, navigation }) {
  const editId = route.params?.id;
  const mine = useQuery(() => api.get('/academics/my-assignments'), []);
  const existing = useQuery(() => api.get(`/homework/${editId}`), [editId], { enabled: Boolean(editId) });
  const classes = useMemo(() => teachingClasses(mine.data), [mine.data]);
  const [form, setForm] = useState(() => ({ sectionId: route.params?.sectionId || null, subjectId: null, title: '', instructions: '', assignedOn: localYmd(), dueDate: addDaysYmd(localYmd(), 1) }));
  const [initial, setInitial] = useState(null);
  const chosen = classes.find((c) => c.sectionId === form.sectionId);
  // A class teacher may set homework for every subject of the class curriculum.
  const curriculum = useQuery(() => api.get('/academics/class-subjects', { classId: chosen.classId }), [chosen?.classId, chosen?.isClassTeacher], { enabled: Boolean(!editId && chosen?.isClassTeacher && chosen?.classId) });

  useEffect(() => {
    if (existing.data && !initial) {
      const h = existing.data;
      const v = { sectionId: String(h.section.id), subjectId: String(h.subject?.id), title: h.title, instructions: h.instructions || '', assignedOn: ymdOf(h.assignedOn), dueDate: ymdOf(h.dueDate) };
      setForm(v);
      setInitial(v);
    }
  }, [existing.data, initial]);
  // Only one class: choose it.
  useEffect(() => {
    if (!editId && !form.sectionId && classes.length === 1) setForm((f) => ({ ...f, sectionId: classes[0].sectionId }));
  }, [classes, editId, form.sectionId]);

  const subjectOptions = useMemo(() => {
    if (editId && existing.data?.subject) return [{ value: String(existing.data.subject.id), label: existing.data.subject.name }];
    const own = (chosen?.subjects || []).map((s) => ({ value: s.id, label: s.name }));
    const extra = chosen?.isClassTeacher ? (curriculum.data?.subjects || []).filter((r) => r.subject && !own.some((o) => o.value === String(r.subjectId))).map((r) => ({ value: String(r.subjectId), label: r.subject.name })) : [];
    return [...own, ...extra];
  }, [chosen, curriculum.data, editId, existing.data]);
  useEffect(() => {
    if (!editId && form.subjectId && !subjectOptions.some((o) => o.value === form.subjectId)) setForm((f) => ({ ...f, subjectId: null }));
    if (!editId && !form.subjectId && subjectOptions.length === 1) setForm((f) => ({ ...f, subjectId: subjectOptions[0].value }));
  }, [subjectOptions, editId, form.subjectId]);

  const save = useMutation(() => {
    const fields = { title: form.title.trim(), instructions: form.instructions.trim(), assignedOn: form.assignedOn, dueDate: form.dueDate };
    return editId ? api.patch(`/homework/${editId}`, fields) : api.post('/homework', { sectionId: form.sectionId, subjectId: form.subjectId, ...fields });
  });
  // New homework counts as changed once something is typed; an edit when it differs from the saved one.
  const dirty = editId ? Boolean(initial) && JSON.stringify(form) !== JSON.stringify(initial) : Boolean(form.title.trim() || form.instructions.trim());
  const guard = useUnsavedGuard(navigation, dirty && !save.pending, 'This homework has not been saved.');
  const fe = save.error?.fieldErrors?.() || {};
  const titleOk = form.title.trim().length >= 3;
  const ready = titleOk && form.sectionId && form.subjectId && form.dueDate >= form.assignedOn;

  const submit = () =>
    save
      .mutate()
      .then((h) => {
        guard.release();
        if (editId) navigation.popTo('TeacherHomeworkDetail', { id: h._id, justSaved: 'updated' });
        else navigation.replace('TeacherHomeworkDetail', { id: h._id, justSaved: 'created' });
      })
      .catch(() => {});

  if ((mine.loading && !mine.data) || (editId && existing.loading && !existing.data)) return <AppScreen><SkeletonLoader lines={4} height={72} /></AppScreen>;
  if (editId && existing.error && !existing.data) return <AppScreen><ErrorState error={existing.error} onRetry={existing.reload} /></AppScreen>;
  if (mine.error && !mine.data) return <AppScreen><ErrorState error={mine.error} onRetry={mine.reload} /></AppScreen>;
  if (!editId && !classes.length) return <AppScreen><EmptyState icon={NotebookPen} title="No classes assigned" message="You can set homework once the school assigns you to a class or subject." /></AppScreen>;

  return (
    <AppScreen footer={<PrimaryButton title={editId ? 'Save changes' : 'Set homework'} loading={save.pending} disabled={!ready || (editId && !dirty)} onPress={submit} />}>
      {save.error && save.error.code !== 'VALIDATION_ERROR' ? (
        <View style={styles.error} accessibilityRole="alert"><Text style={[type.bodySmall, { color: colors.danger }]}>{save.error.message}</Text></View>
      ) : null}
      <InfoCard>
        <ChoiceGroup label="Class" options={editId && existing.data ? [{ value: String(existing.data.section.id), label: existing.data.section.displayName }] : classes.map((c) => ({ value: c.sectionId, label: c.displayName }))} value={form.sectionId} disabled={Boolean(editId)} onChange={(v) => setForm((f) => ({ ...f, sectionId: v }))} error={fe.sectionId} />
        {form.sectionId ? (
          curriculum.loading && !curriculum.data && chosen?.isClassTeacher ? (
            <SkeletonLoader lines={1} height={40} />
          ) : subjectOptions.length ? (
            <ChoiceGroup label="Subject" options={subjectOptions} value={form.subjectId} disabled={Boolean(editId)} onChange={(v) => setForm((f) => ({ ...f, subjectId: v }))} error={fe.subjectId} />
          ) : (
            <Text style={[type.bodySmall, { marginBottom: spacing.lg }]}>You have no subjects in this class.</Text>
          )
        ) : null}
      </InfoCard>
      <InfoCard>
        <AppTextInput label="Title" value={form.title} onChangeText={(v) => setForm((f) => ({ ...f, title: v }))} maxLength={150} helper="3 to 150 characters" error={fe.title} />
        <AppTextInput label="Instructions" value={form.instructions} onChangeText={(v) => setForm((f) => ({ ...f, instructions: v }))} maxLength={5000} multiline placeholder="What students should do" error={fe.instructions} />
        <DayStepper label="Assigned on" value={form.assignedOn} onChange={(v) => setForm((f) => ({ ...f, assignedOn: v, dueDate: f.dueDate < v ? v : f.dueDate }))} />
        <DayStepper label="Due date" value={form.dueDate} min={form.assignedOn} onChange={(v) => setForm((f) => ({ ...f, dueDate: v }))} />
        {fe.dueDate ? <Text style={[type.bodySmall, { color: colors.danger }]}>{fe.dueDate}</Text> : null}
        <Text style={type.caption}>Students and parents see homework as soon as it is set. File attachments are not supported yet.</Text>
      </InfoCard>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: layout.screenPadding, paddingTop: spacing.lg, paddingBottom: spacing.huge, flexGrow: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.background },
  actions: { flexDirection: 'row', gap: spacing.sm },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  fixed: { minHeight: layout.input, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.input, backgroundColor: colors.background },
  error: { backgroundColor: colors.dangerBg, borderRadius: radius.input, padding: spacing.md, marginBottom: spacing.md },
});
