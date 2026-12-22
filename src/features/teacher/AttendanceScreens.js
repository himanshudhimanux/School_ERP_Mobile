import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { CalendarCheck, CalendarX2, CircleCheck, ClipboardList, Lock, TriangleAlert } from 'lucide-react-native';
import { api } from '../../api/client';
import { useMutation, usePagedQuery, useQuery } from '../../hooks';
import { useUnsavedGuard } from '../../app/useUnsavedGuard';
import { AppButton, AppScreen, AppTextInput, BottomSheet, DayStepper, EmptyState, ErrorState, InfoCard, ListRow, PrimaryButton, ProfileAvatar, QueryBoundary, SkeletonLoader, StatusChip, TextButton } from '../../components/common';
import { colors, layout, radius, spacing, tones, type } from '../../theme';
import { date, dateTime, localYmd, pct } from '../../utils/format';
import { ATTENDANCE_OPTIONS, countMarks, initialMarks, markRemainingPresent } from './teaching';

const LOCKED = {
  ATTENDANCE_LOCKED: 'This day is locked for teachers. Ask the office to make changes.',
  NON_WORKING_DAY: 'This is not a working day, so attendance is not taken.',
  FUTURE_DATE: 'Attendance cannot be marked for a future date.',
  SESSION_CLOSED: 'This academic session is closed.',
};

/** Choose a date and one of your classes to mark (DESIGNAPP.md 7.4 steps 1–3). */
export function TeacherAttendanceScreen({ navigation }) {
  const [day, setDay] = useState(localYmd());
  const q = useQuery(() => api.get('/attendance/daily', { date: day }), [day]);
  // Back from marking: show the new status.
  useEffect(() => navigation.addListener('focus', () => q.refresh()), [navigation]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <AppScreen onRefresh={q.refresh} refreshing={q.refreshing}>
      <DayStepper label="Date" value={day} max={localYmd()} todayLabel onChange={setDay} />
      <QueryBoundary query={q}>
        {(d) => {
          const sections = d.sections.filter((s) => s.enrolled > 0);
          if (!d.session) return <InfoCard><EmptyState compact icon={CalendarX2} title="No academic session on this date" /></InfoCard>;
          return (
            <>
              {!d.day?.isWorkingDay ? (
                <InfoCard style={styles.banner}>
                  <CalendarX2 size={20} color={colors.info} />
                  <Text style={[type.body, { flex: 1 }]}>{d.day?.title ? `Holiday: ${d.day.title}.` : 'Weekly day off.'} Attendance is not taken.</Text>
                </InfoCard>
              ) : sections.length ? (
                <Text style={[type.bodySmall, { marginBottom: spacing.md }]} accessibilityLiveRegion="polite">
                  {sections.filter((s) => s.marked).length} of {sections.length} classes submitted
                </Text>
              ) : null}
              {sections.length === 0 ? (
                <InfoCard><EmptyState compact icon={CalendarCheck} title="No classes to mark" message="Classes you teach with enrolled students appear here." /></InfoCard>
              ) : (
                <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>
                  {sections.map((s, i) => (
                    <ListRow
                      key={String(s.sectionId)}
                      title={s.displayName}
                      subtitle={s.marked ? `Present ${s.counts.present + s.counts.late} · Absent ${s.counts.absent} · ${pct(s.percentage)}${s.markedAt ? `\nSaved ${dateTime(s.markedAt)}` : ''}` : `${s.enrolled} students`}
                      trailing={<StatusChip status={s.marked ? 'marked' : 'not_marked'} />}
                      last={i === sections.length - 1}
                      onPress={() => navigation.navigate('MarkAttendance', { sectionId: String(s.sectionId), date: day, title: s.displayName })}
                    />
                  ))}
                </InfoCard>
              )}
              <TextButton title="Student leave requests" icon={ClipboardList} onPress={() => navigation.navigate('LeaveReview')} style={{ alignSelf: 'flex-start', marginTop: spacing.sm }} />
            </>
          );
        }}
      </QueryBoundary>
    </AppScreen>
  );
}

/** Large, labelled status buttons for one student (text plus colour, never colour alone). */
function StatusButtons({ name, value, onChange, disabled }) {
  return (
    <View style={styles.statusRow} accessibilityRole="radiogroup" accessibilityLabel={`Attendance for ${name}`}>
      {ATTENDANCE_OPTIONS.map((o) => {
        const on = value === o.value;
        const t = tones[o.tone];
        return (
          <Pressable
            key={o.value}
            disabled={disabled}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled }}
            accessibilityLabel={o.label}
            style={[styles.statusBtn, on && { backgroundColor: t.fg, borderColor: t.fg }, disabled && !on && { opacity: 0.5 }]}
          >
            <Text style={[type.button, { fontSize: 13, color: on ? colors.white : colors.textPrimary }]} numberOfLines={1}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const CountsBar = ({ counts }) => (
  <View style={styles.counts} accessibilityLiveRegion="polite">
    {ATTENDANCE_OPTIONS.map((o) => <StatusChip key={o.value} tone={o.tone} label={`${o.label} ${counts[o.value]}`} />)}
    {counts.none ? <StatusChip tone="neutral" label={`Not marked ${counts.none}`} /> : null}
  </View>
);

/**
 * Register for one class and date (DESIGNAPP.md 7.4 steps 4–9). The server's register is the
 * starting point; the save sends the version that was loaded so another person's save in the
 * meantime is reported instead of overwritten.
 */
export function MarkAttendanceScreen({ route, navigation }) {
  const { sectionId, date: day = localYmd() } = route.params;
  const q = useQuery(() => api.get(`/attendance/sections/${sectionId}`, { date: day }), [sectionId, day]);
  const save = useMutation((body) => api.put(`/attendance/sections/${sectionId}`, body));
  const [marks, setMarks] = useState({});
  const [review, setReview] = useState(false);
  const [saved, setSaved] = useState(null);
  const students = useMemo(() => (q.data?.students || []).filter((s) => s.inSection), [q.data]);
  const loaded = useMemo(() => initialMarks(students), [students]);
  useEffect(() => setMarks(loaded), [loaded]);

  const counts = countMarks(students, marks);
  const dirty = students.some((s) => (marks[s.studentId] || null) !== (loaded[s.studentId] || null));
  const sheet = q.data?.sheet;
  const canEdit = Boolean(q.data?.canEdit);
  const needsSubmit = canEdit && students.length > 0 && (dirty || !sheet);
  useUnsavedGuard(navigation, dirty && !save.pending, 'The attendance you changed has not been submitted.');

  const set = (id, status) => {
    setSaved(null);
    setMarks((m) => ({ ...m, [id]: status }));
  };

  const submit = () =>
    save
      .mutate({ date: day, expectedSubmissions: sheet?.submissions ?? 0, entries: students.map((s) => ({ studentId: s.studentId, status: marks[s.studentId] })) })
      .then((r) => {
        setReview(false);
        q.setData(r); // the register as the server now has it
        setSaved({ at: r.sheet?.updatedAt || new Date().toISOString(), created: r.result.created, changed: r.result.changed, alerts: r.result.alertsQueued });
      })
      .catch((e) => {
        setReview(false);
        if (e.code === 'ATTENDANCE_CHANGED') {
          Alert.alert('Attendance changed', `${e.details?.updatedBy ? `${e.details.updatedBy} saved` : 'Someone else saved'} this register while you were editing. Reload it to see the latest, then make your changes again.`, [
            { text: 'Keep my edits', style: 'cancel' },
            { text: 'Reload', onPress: () => q.reload() },
          ]);
        }
      });

  if (q.loading && !q.data) return <AppScreen><SkeletonLoader lines={6} height={88} /></AppScreen>;
  if (!q.data) return <AppScreen><ErrorState error={q.error} onRetry={q.reload} /></AppScreen>;
  const d = q.data;
  const locked = !canEdit ? LOCKED[d.lockedReason] || 'You cannot change this register.' : null;
  const exceptions = students.filter((s) => marks[s.studentId] && marks[s.studentId] !== 'present');
  const isToday = day === localYmd();

  return (
    <AppScreen
      onRefresh={dirty ? undefined : q.refresh}
      refreshing={q.refreshing}
      footer={
        canEdit && students.length ? (
          <>
            <CountsBar counts={counts} />
            <PrimaryButton
              title={counts.none ? `Mark ${counts.none} more ${counts.none === 1 ? 'student' : 'students'}` : sheet ? (dirty ? 'Review and update' : 'No changes to save') : 'Review and submit'}
              disabled={counts.none > 0 || !needsSubmit}
              loading={save.pending}
              onPress={() => setReview(true)}
            />
          </>
        ) : null
      }
    >
      <InfoCard>
        <Text style={type.cardTitle}>{d.section.displayName}</Text>
        <Text style={[type.bodySmall, { marginTop: 2 }]}>{date(d.date)}{isToday ? ' · Today' : ''}</Text>
        <Text style={[type.caption, { marginTop: spacing.xs }]}>
          {sheet ? `Last saved ${dateTime(sheet.updatedAt || sheet.markedAt)}${sheet.updatedBy || sheet.markedBy ? ` by ${sheet.updatedBy || sheet.markedBy}` : ''}` : 'Not submitted yet'}
        </Text>
      </InfoCard>

      {saved ? (
        <InfoCard style={[styles.banner, { backgroundColor: colors.successBg, borderColor: colors.success }]}>
          <CircleCheck size={20} color={colors.success} />
          <Text style={[type.body, { flex: 1 }]} accessibilityRole="alert">
            {saved.created ? 'Attendance submitted' : saved.changed ? `Attendance updated (${saved.changed} changed)` : 'Saved, no changes'} at {dateTime(saved.at)}.{saved.alerts ? ` ${saved.alerts} parent alert${saved.alerts === 1 ? '' : 's'} queued.` : ''}
          </Text>
        </InfoCard>
      ) : null}
      {locked ? (
        <InfoCard style={styles.banner}>
          <Lock size={20} color={colors.textSecondary} />
          <Text style={[type.body, { flex: 1 }]}>{locked}</Text>
        </InfoCard>
      ) : null}
      {save.error && save.error.code !== 'ATTENDANCE_CHANGED' ? (
        <InfoCard style={[styles.banner, { backgroundColor: colors.dangerBg, borderColor: colors.danger }]}>
          <TriangleAlert size={20} color={colors.danger} />
          <Text style={[type.body, { flex: 1 }]} accessibilityRole="alert">Not saved: {save.error.message}</Text>
        </InfoCard>
      ) : null}

      {canEdit && students.length ? (
        <View style={styles.bulk}>
          <AppButton small variant="secondary" icon={CircleCheck} title="Mark all present" onPress={() => { setSaved(null); setMarks(markRemainingPresent(students, marks)); }} />
          <Text style={[type.caption, { flex: 1 }]}>Keeps absent, late and leave you already chose.</Text>
        </View>
      ) : null}

      {students.length === 0 ? <InfoCard><EmptyState compact title="No active students in this class" /></InfoCard> : null}
      {students.map((s) => (
        <InfoCard key={String(s.studentId)} style={styles.student}>
          <View style={styles.who}>
            <ProfileAvatar name={s.name} uri={s.photoUrl} size={36} />
            <View style={{ flex: 1 }}>
              <Text style={type.cardTitle} numberOfLines={1}>{s.name}</Text>
              <Text style={type.caption}>Roll {s.rollNo ?? '–'}{s.onApprovedLeave ? ' · On approved leave' : ''}</Text>
            </View>
            {!marks[s.studentId] ? <StatusChip status="not_marked" /> : null}
          </View>
          <StatusButtons name={s.name} value={marks[s.studentId]} disabled={!canEdit || save.pending} onChange={(v) => set(s.studentId, v)} />
        </InfoCard>
      ))}

      <BottomSheet visible={review} title={sheet ? 'Update attendance?' : 'Submit attendance?'} onClose={() => !save.pending && setReview(false)}>
        <Text style={[type.bodySmall, { marginBottom: spacing.md }]}>{d.section.displayName} · {date(d.date)}</Text>
        <CountsBar counts={counts} />
        {exceptions.length ? (
          <View style={styles.exceptions}>
            {exceptions.slice(0, 8).map((s) => <ListRow key={String(s.studentId)} title={s.name} subtitle={`Roll ${s.rollNo ?? '–'}`} trailing={<StatusChip status={marks[s.studentId]} />} />)}
            {exceptions.length > 8 ? <Text style={type.caption}>and {exceptions.length - 8} more</Text> : null}
          </View>
        ) : (
          <Text style={[type.body, { marginBottom: spacing.md }]}>Everyone is present.</Text>
        )}
        {isToday && (counts.absent || counts.late) ? <Text style={[type.bodySmall, { marginBottom: spacing.md }]}>Parents of absent students are alerted if the school has alerts turned on.</Text> : null}
        <PrimaryButton title={sheet ? 'Update attendance' : 'Submit attendance'} loading={save.pending} onPress={submit} />
        <TextButton title="Back to the list" disabled={save.pending} onPress={() => setReview(false)} style={{ marginTop: spacing.sm }} />
      </BottomSheet>
    </AppScreen>
  );
}

/** Pending student leave requests for the teacher's classes, with a note on each decision. */
export function LeaveReviewScreen() {
  const q = usePagedQuery((page) => api.list('/attendance/leave-requests', { status: 'pending', page, limit: 20 }), []);
  const act = useMutation(({ id, status, note }) => api.post(`/attendance/leave-requests/${id}/review`, { status, ...(note ? { note } : {}) }));
  const [open, setOpen] = useState(null); // { request, status }
  const [note, setNote] = useState('');
  const decide = () =>
    act
      .mutate({ id: open.request._id, status: open.status, note: note.trim() })
      .then((x) => {
        setOpen(null);
        setNote('');
        q.reload();
        Alert.alert(open.status === 'approved' ? 'Leave approved' : 'Leave rejected', open.status === 'approved' && x?.recordsConverted ? `${x.recordsConverted} absence(s) changed to leave.` : undefined);
      })
      .catch((e) => Alert.alert('Could not update', e.message));
  return (
    <AppScreen onRefresh={q.reload} refreshing={q.refreshing}>
      {q.loading && !q.items.length ? <SkeletonLoader lines={3} height={120} /> : null}
      {q.error && !q.items.length ? <ErrorState error={q.error} onRetry={q.reload} /> : null}
      {!q.loading && !q.error && !q.items.length ? <EmptyState icon={ClipboardList} title="No pending leave requests" message="Requests from parents for your classes appear here." /> : null}
      {q.items.map((r) => (
        <InfoCard key={r._id}>
          <View style={styles.who}>
            <Text style={[type.cardTitle, { flex: 1 }]}>{r.student?.name}</Text>
            <StatusChip status={r.status} />
          </View>
          <Text style={[type.bodySmall, { marginTop: 2 }]}>{r.student?.classSection} · {date(r.fromDate)}{String(r.fromDate) !== String(r.toDate) ? ` – ${date(r.toDate)}` : ''}</Text>
          <Text style={[type.body, { marginVertical: spacing.sm }]}>{r.reason}</Text>
          <Text style={type.caption}>Requested by {r.requestedBy}</Text>
          <View style={styles.actions}>
            <AppButton small variant="secondary" title="Reject" style={{ flex: 1 }} onPress={() => setOpen({ request: r, status: 'rejected' })} />
            <AppButton small variant="success" title="Approve" style={{ flex: 1 }} onPress={() => setOpen({ request: r, status: 'approved' })} />
          </View>
        </InfoCard>
      ))}
      {q.hasMore ? <TextButton title="Show more" loading={q.loadingMore} onPress={q.loadMore} /> : null}
      <BottomSheet visible={Boolean(open)} title={open?.status === 'approved' ? 'Approve leave?' : 'Reject leave?'} onClose={() => !act.pending && setOpen(null)}>
        {open ? <Text style={[type.bodySmall, { marginBottom: spacing.md }]}>{open.request.student?.name} · {date(open.request.fromDate)} – {date(open.request.toDate)}</Text> : null}
        <AppTextInput label="Note for the parent (optional)" value={note} onChangeText={setNote} maxLength={300} multiline />
        <AppButton title={open?.status === 'approved' ? 'Approve' : 'Reject'} variant={open?.status === 'approved' ? 'success' : 'danger'} loading={act.pending} onPress={decide} />
      </BottomSheet>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.background },
  counts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md },
  bulk: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md },
  student: { paddingVertical: spacing.md },
  who: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  statusRow: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.md },
  statusBtn: { flex: 1, minHeight: 44, borderRadius: radius.input, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, paddingHorizontal: 2 },
  exceptions: { marginBottom: spacing.md },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
});
