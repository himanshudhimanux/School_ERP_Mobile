import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { CircleCheck, ClipboardCheck, Lock, TriangleAlert } from 'lucide-react-native';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../api/client';
import { useMutation, useQuery } from '../../hooks';
import { useUnsavedGuard } from '../../app/useUnsavedGuard';
import { AppScreen, EmptyState, ErrorState, InfoCard, ListRow, PrimaryButton, QueryBoundary, SectionHeader, SkeletonLoader, StatusChip } from '../../components/common';
import { colors, layout, radius, spacing, type } from '../../theme';
import { date, dateTime, titleCase } from '../../utils/format';
import { MARK_STATUSES, buildMarkEntries, parseMark, teachesSubject, teachingClasses } from './teaching';

const LOCKED = {
  EXAM_PUBLISHED: 'Results are published, so marks can no longer be changed here.',
  MARKS_LOCKED: 'Marks entry is locked for this exam. Ask the exam coordinator to unlock it.',
  NOT_SUBJECT_TEACHER: 'Only the teacher of this subject in this class can enter these marks.',
  PERMISSION_DENIED: 'Your account cannot enter marks.',
};

/** Exams open for marks entry (draft exams; published results cannot be changed). */
export function MarksExamsScreen({ navigation }) {
  const q = useQuery(() => api.get('/exams', { status: 'draft' }), []);
  return (
    <AppScreen onRefresh={q.refresh} refreshing={q.refreshing}>
      <QueryBoundary query={q}>
        {(d) =>
          d.items.length ? (
            <InfoCard padded={false} style={styles.list}>
              {d.items.map((e, i) => (
                <ListRow
                  key={e._id}
                  title={e.name}
                  subtitle={`${titleCase(e.type)} · ${date(e.startDate)} – ${date(e.endDate)}\n${e.classes.map((c) => c.name).join(', ')}`}
                  trailing={e.marksLocked ? <StatusChip label="Locked" tone="neutral" /> : e.paperCount ? <StatusChip label="Open" tone="success" /> : <StatusChip label="No papers" tone="warning" />}
                  last={i === d.items.length - 1}
                  onPress={() => navigation.navigate('MarksSections', { examId: e._id, title: e.name })}
                />
              ))}
            </InfoCard>
          ) : (
            <EmptyState icon={ClipboardCheck} title="No exams open for marks" message={`Exams of ${d.session?.name || 'this session'} appear here until their results are published.`} />
          )
        }
      </QueryBoundary>
    </AppScreen>
  );
}

/** Your classes in the exam and the papers you enter, with progress from the server. */
export function MarksSectionsScreen({ route, navigation }) {
  const { examId } = route.params;
  const auth = useAuth();
  const q = useQuery(() => api.get(`/exams/${examId}/progress`), [examId]);
  const mine = useQuery(() => api.get('/academics/my-assignments'), []);
  useEffect(() => navigation.addListener('focus', () => q.refresh()), [navigation]); // eslint-disable-line react-hooks/exhaustive-deps
  const classes = useMemo(() => teachingClasses(mine.data), [mine.data]);
  // Coordinators (exams.update) enter any paper; teachers only the subjects they teach.
  const all = auth.can('exams.update');

  return (
    <AppScreen onRefresh={() => { q.refresh(); mine.refresh(); }} refreshing={q.refreshing}>
      <QueryBoundary query={q}>
        {(d) => {
          const rows = d.sections.map((s) => ({ ...s, mine: s.papers.filter((p) => all || teachesSubject(classes, s.sectionId, p.subject?._id || p.subject?.id)) })).filter((s) => s.mine.length);
          return (
            <>
              {d.exam.marksLocked ? (
                <InfoCard style={styles.banner}><Lock size={20} color={colors.textSecondary} /><Text style={[type.body, { flex: 1 }]}>{LOCKED.MARKS_LOCKED}</Text></InfoCard>
              ) : null}
              {mine.loading && !mine.data ? <SkeletonLoader lines={3} height={72} /> : null}
              {mine.data && !rows.length ? <EmptyState icon={ClipboardCheck} title="No papers for you" message="This exam has no papers for the subjects you teach." /> : null}
              {rows.map((s) => (
                <View key={String(s.sectionId)}>
                  <SectionHeader title={s.displayName} />
                  <InfoCard padded={false} style={styles.list}>
                    {s.mine.map((p, i) => {
                      const done = p.total > 0 && p.entered >= p.total;
                      return (
                        <ListRow
                          key={String(p.paperId)}
                          title={p.subject?.name || 'Paper'}
                          subtitle={`${date(p.date)} · ${p.entered} of ${p.total} entered`}
                          trailing={<StatusChip label={done ? 'Complete' : p.entered ? 'In progress' : 'Not started'} tone={done ? 'success' : p.entered ? 'warning' : 'neutral'} />}
                          last={i === s.mine.length - 1}
                          onPress={() => navigation.navigate('MarksEntry', { examId, paperId: String(p.paperId), sectionId: String(s.sectionId), title: p.subject?.name })}
                        />
                      );
                    })}
                  </InfoCard>
                </View>
              ))}
            </>
          );
        }}
      </QueryBoundary>
    </AppScreen>
  );
}

const fromServer = (students) => Object.fromEntries(students.map((s) => [String(s.studentId), { status: s.status || 'present', marks: s.marks === null || s.marks === undefined ? '' : String(s.marks) }]));

/**
 * Marks for one paper and class (DESIGNAPP.md 7.6). Values are checked against the maximum
 * here for quick feedback and again by the API, which also decides who may edit.
 */
export function MarksEntryScreen({ route, navigation }) {
  const { examId, paperId, sectionId } = route.params;
  const q = useQuery(() => api.get(`/exams/${examId}/papers/${paperId}/marks`, { sectionId }), [examId, paperId, sectionId]);
  const save = useMutation((entries) => api.put(`/exams/${examId}/papers/${paperId}/marks`, { sectionId, entries }));
  const [rows, setRows] = useState({});
  const [saved, setSaved] = useState(null);
  const [serverErrors, setServerErrors] = useState({});
  const students = useMemo(() => (q.data?.students || []).filter((s) => s.inSection).map((s) => ({ ...s, studentId: String(s.studentId) })), [q.data]);
  const loaded = useMemo(() => fromServer(students), [students]);
  useEffect(() => setRows(loaded), [loaded]);

  const max = q.data?.paper?.maxMarks ?? 0;
  const dirty = students.some((s) => JSON.stringify(rows[s.studentId]) !== JSON.stringify(loaded[s.studentId]));
  useUnsavedGuard(navigation, dirty && !save.pending, 'The marks you entered have not been saved.');
  const { entries, errors, empty } = buildMarkEntries(students, rows, max);
  const errorCount = Object.keys(errors).length;

  const set = (id, patch) => {
    setSaved(null);
    setServerErrors((e) => ({ ...e, [id]: undefined }));
    setRows((r) => ({ ...r, [id]: { ...r[id], ...patch } }));
  };

  const doSave = () =>
    save
      .mutate(entries)
      .then((r) => {
        q.setData(r);
        setServerErrors({});
        setSaved({ at: new Date().toISOString(), entered: r.entered, total: r.total });
      })
      .catch((e) => {
        if (e.code === 'VALIDATION_ERROR') {
          const fe = e.fieldErrors();
          setServerErrors(Object.fromEntries(Object.entries(fe).filter(([k]) => k.startsWith('entries.')).map(([k, v]) => [k.slice('entries.'.length), v])));
        }
      });
  const review = () =>
    Alert.alert('Save marks?', `${entries.length} ${entries.length === 1 ? 'student' : 'students'} will be saved.${empty ? `\n${empty} without marks will be left as not entered.` : ''}`, [
      { text: 'Back', style: 'cancel' },
      { text: 'Save', onPress: doSave },
    ]);

  if (q.loading && !q.data) return <AppScreen><SkeletonLoader lines={6} height={72} /></AppScreen>;
  if (!q.data) return <AppScreen><ErrorState error={q.error} onRetry={q.reload} /></AppScreen>;
  const d = q.data;
  const canEdit = d.canEdit;

  return (
    <AppScreen
      onRefresh={dirty ? undefined : q.refresh}
      refreshing={q.refreshing}
      footer={
        canEdit && students.length ? (
          <>
            <Text style={[type.bodySmall, { textAlign: 'center', marginBottom: spacing.sm }]} accessibilityLiveRegion="polite">
              {errorCount ? `${errorCount} ${errorCount === 1 ? 'entry needs' : 'entries need'} fixing` : `${students.length - empty} of ${students.length} filled`}
            </Text>
            <PrimaryButton title={dirty ? 'Review and save' : 'No changes to save'} disabled={!dirty || errorCount > 0 || !entries.length} loading={save.pending} onPress={review} />
          </>
        ) : null
      }
    >
      <InfoCard>
        <Text style={type.cardTitle}>{d.paper.subject?.name} · {d.section.displayName}</Text>
        <Text style={[type.bodySmall, { marginTop: 2 }]}>{d.exam.name} · {date(d.paper.date)}</Text>
        <View style={styles.facts}>
          <StatusChip tone="primary" label={`Maximum ${d.paper.maxMarks}`} />
          {d.paper.passMarks !== null && d.paper.passMarks !== undefined ? <StatusChip tone="neutral" label={`Pass ${d.paper.passMarks}`} /> : null}
          <StatusChip tone={d.entered >= d.total ? 'success' : 'warning'} label={`${d.entered} of ${d.total} entered`} />
        </View>
      </InfoCard>

      {saved ? (
        <InfoCard style={[styles.banner, { backgroundColor: colors.successBg, borderColor: colors.success }]}>
          <CircleCheck size={20} color={colors.success} />
          <Text style={[type.body, { flex: 1 }]} accessibilityRole="alert">Marks saved at {dateTime(saved.at)}. {saved.entered} of {saved.total} entered.</Text>
        </InfoCard>
      ) : null}
      {!canEdit ? (
        <InfoCard style={styles.banner}><Lock size={20} color={colors.textSecondary} /><Text style={[type.body, { flex: 1 }]}>{LOCKED[d.lockedReason] || 'You cannot change these marks.'}</Text></InfoCard>
      ) : null}
      {save.error && save.error.code !== 'VALIDATION_ERROR' ? (
        <InfoCard style={[styles.banner, { backgroundColor: colors.dangerBg, borderColor: colors.danger }]}>
          <TriangleAlert size={20} color={colors.danger} />
          <Text style={[type.body, { flex: 1 }]} accessibilityRole="alert">Not saved: {save.error.message}</Text>
        </InfoCard>
      ) : null}

      {students.length === 0 ? <EmptyState compact title="No active students in this class" /> : null}
      {students.map((s) => {
        const r = rows[s.studentId] || { status: 'present', marks: '' };
        const err = serverErrors[s.studentId] || (r.status === 'present' ? parseMark(r.marks, r.status, max).error : null);
        return (
          <InfoCard key={s.studentId} style={[styles.student, err && { borderColor: colors.danger }]}>
            <View style={styles.who}>
              <View style={{ flex: 1 }}>
                <Text style={type.cardTitle} numberOfLines={1}>{s.name}</Text>
                <Text style={type.caption}>Roll {s.rollNo ?? '–'} · {s.admissionNo}</Text>
              </View>
              <View style={styles.markBox}>
                <TextInput
                  value={r.status === 'present' ? r.marks : ''}
                  onChangeText={(v) => set(s.studentId, { marks: v.replace(',', '.') })}
                  editable={canEdit && r.status === 'present' && !save.pending}
                  keyboardType="decimal-pad"
                  placeholder={r.status === 'present' ? '–' : titleCase(r.status)}
                  placeholderTextColor={colors.textMuted}
                  maxLength={7}
                  accessibilityLabel={`Marks for ${s.name}, out of ${max}`}
                  style={[styles.markInput, err && { borderColor: colors.danger }, r.status !== 'present' && { backgroundColor: colors.background }]}
                />
                <Text style={[type.caption, type.numeric]}>/ {max}</Text>
              </View>
            </View>
            <View style={styles.statusRow} accessibilityRole="radiogroup" accessibilityLabel={`Status for ${s.name}`}>
              {MARK_STATUSES.map((o) => {
                const on = r.status === o.value;
                return (
                  <Pressable key={o.value} disabled={!canEdit || save.pending} onPress={() => set(s.studentId, { status: o.value, ...(o.value === 'present' ? null : { marks: '' }) })} accessibilityRole="radio" accessibilityState={{ checked: on, disabled: !canEdit }} accessibilityLabel={o.label} style={[styles.statusBtn, on && styles.statusOn]}>
                    <Text style={[type.button, { fontSize: 13, color: on ? colors.white : colors.textPrimary }]}>{o.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            {err ? <Text style={[type.bodySmall, { color: colors.danger, marginTop: spacing.xs }]} accessibilityLiveRegion="polite">{err}</Text> : null}
          </InfoCard>
        );
      })}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: layout.cardPadding },
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.background },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.md },
  student: { paddingVertical: spacing.md },
  who: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  markBox: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  markInput: { width: 76, minHeight: layout.touch, borderWidth: 1, borderColor: colors.border, borderRadius: radius.input, textAlign: 'center', ...type.cardTitle, ...type.numeric, backgroundColor: colors.surface },
  statusRow: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.md },
  statusBtn: { flex: 1, minHeight: 40, borderRadius: radius.input, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  statusOn: { backgroundColor: colors.primary, borderColor: colors.primary },
});
