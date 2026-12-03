import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { api } from '../api/client';
import { useMutation, useQuery } from '../hooks';
import { Badge, Button, Card, EmptyView, H1, LoadingView, Muted, QueryView, Row, Screen, Segmented, styles as ui } from '../components/ui';
import { colors, space, tone } from '../theme';
import { addDaysYmd, date, dateTime, localYmd, pct, weekdayOf, DAYS } from '../utils/format';

/* ------------------------------ home ------------------------------ */

export function TeacherHome({ navigation }) {
  const auth = useAuth();
  const att = useQuery(() => api.get('/attendance/daily'), [], { enabled: auth.canAny('attendance.mark', 'attendance.update') });
  const today = useQuery(() => api.get('/timetable/my', { day: 'today' }), [], { enabled: auth.can('timetable.read') });
  const mine = useQuery(() => api.get('/academics/my-assignments'), []);
  const refresh = () => {
    att.refresh();
    today.refresh();
    mine.refresh();
  };
  return (
    <Screen onRefresh={refresh} refreshing={att.refreshing}>
      <H1>Hello, {auth.user?.name?.split(' ')[0]}</H1>
      <Muted style={{ marginBottom: space.lg }}>{weekdayOf(localYmd())}, {date(`${localYmd()}T00:00:00Z`)}</Muted>
      <Card title="Attendance today">
        <QueryView query={att}>
          {(d) =>
            !d.day?.isWorkingDay ? <Muted>No school today{d.day?.title ? `: ${d.day.title}` : ''}.</Muted> : d.unmarked.length === 0 ? <Muted>All your sections are marked. Well done.</Muted> : d.unmarked.map((s) => <Row key={s.sectionId} title={s.displayName} subtitle="Not marked yet" right={<Text style={{ color: colors.primary, fontWeight: '700' }}>Mark</Text>} onPress={() => navigation.navigate('MarkAttendance', { sectionId: s.sectionId, date: localYmd(), title: s.displayName })} />)
          }
        </QueryView>
      </Card>
      <Card title="Today’s classes">
        <QueryView query={today}>{(d) => (d.entries.length === 0 ? <Muted>No classes scheduled today.</Muted> : d.entries.map((e) => <Row key={e._id} title={`${e.subject?.name} · ${e.section?.displayName}`} subtitle={e.period ? `Period ${e.periodNumber} · ${e.period.startTime}–${e.period.endTime}` : `Period ${e.periodNumber}`} />))}</QueryView>
      </Card>
      <Card title="My classes">
        <QueryView query={mine}>
          {(d) => (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {d.classTeacherOf.map((s) => <Badge key={s._id} status="active" label={`${s.displayName} · class teacher`} />)}
              {d.subjects.map((a) => <View key={a._id} style={[ui.badge, { backgroundColor: tone.muted.bg }]}><Text style={[ui.badgeText, { color: tone.muted.fg }]}>{a.section?.displayName} · {a.subject?.name}</Text></View>)}
              {!d.classTeacherOf.length && !d.subjects.length && <Muted>No classes assigned yet.</Muted>}
            </View>
          )}
        </QueryView>
      </Card>
    </Screen>
  );
}

/* ------------------------------ attendance ------------------------------ */

export function AttendanceSectionsScreen({ navigation }) {
  const [day, setDay] = useState(localYmd());
  const q = useQuery(() => api.get('/attendance/daily', { date: day }), [day]);
  return (
    <Screen onRefresh={q.refresh} refreshing={q.refreshing}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.md }}>
        <Button small variant="outline" title="‹ Prev" onPress={() => setDay(addDaysYmd(day, -1))} />
        <Text style={[ui.rowTitle, { flex: 1, textAlign: 'center' }]}>{day === localYmd() ? 'Today' : `${weekdayOf(day).slice(0, 3)}, ${date(`${day}T00:00:00Z`)}`}</Text>
        <Button small variant="outline" title="Next ›" disabled={day >= localYmd()} onPress={() => setDay(addDaysYmd(day, 1))} />
      </View>
      <QueryView query={q}>
        {(d) => (
          <>
            {d.session && !d.day?.isWorkingDay && <Card><Text style={ui.body}>{d.day?.title ? `Holiday: ${d.day.title}` : 'Weekly day off'}. Attendance is not taken.</Text></Card>}
            <Card title="Your sections">
              {d.sections.filter((s) => s.enrolled > 0).length === 0 && <Muted>No sections assigned to you.</Muted>}
              {d.sections.filter((s) => s.enrolled > 0).map((s) => (
                <Row key={s.sectionId} title={s.displayName} subtitle={s.marked ? `Present ${s.counts.present + s.counts.late} · Absent ${s.counts.absent} · ${pct(s.percentage)}` : `${s.enrolled} students`} right={s.marked ? <Badge status="completed" label="Marked" /> : <Badge status="pending" label="Not marked" />} onPress={() => navigation.navigate('MarkAttendance', { sectionId: s.sectionId, date: day, title: s.displayName })} />
              ))}
            </Card>
          </>
        )}
      </QueryView>
    </Screen>
  );
}

const STATUSES = [
  ['present', 'P', colors.success],
  ['absent', 'A', colors.danger],
  ['late', 'L', colors.warning],
  ['leave', 'LV', colors.info],
];

export function MarkAttendanceScreen({ route, navigation }) {
  const { sectionId, date: day } = route.params;
  const q = useQuery(() => api.get(`/attendance/sections/${sectionId}`, { date: day }), [sectionId, day]);
  const [marks, setMarks] = useState({});
  const save = useMutation((entries) => api.put(`/attendance/sections/${sectionId}`, { date: day, entries }));
  const students = useMemo(() => (q.data?.students || []).filter((s) => s.inSection), [q.data]);
  useEffect(() => setMarks(Object.fromEntries(students.map((s) => [s.studentId, s.status || s.suggestedStatus || null]))), [students]);
  const counts = useMemo(() => {
    const c = { present: 0, absent: 0, late: 0, leave: 0, none: 0 };
    for (const s of students) c[marks[s.studentId] || 'none'] += 1;
    return c;
  }, [students, marks]);
  if (q.loading && !q.data) return <LoadingView />;
  if (!q.data) return <QueryView query={q}>{() => null}</QueryView>;
  const s = q.data;
  const canEdit = s.canEdit;
  const locked = { ATTENDANCE_LOCKED: 'This day is locked. Ask the office to make changes.', NON_WORKING_DAY: 'This is not a working day.', FUTURE_DATE: 'You cannot mark a future date.', SESSION_CLOSED: 'This academic session is closed.' }[s.lockedReason];
  const markAll = () => setMarks(Object.fromEntries(students.map((st) => [st.studentId, marks[st.studentId] && marks[st.studentId] !== 'present' ? marks[st.studentId] : st.onApprovedLeave ? 'leave' : 'present'])));
  const submit = () =>
    Alert.alert('Submit attendance?', `Present ${counts.present} · Absent ${counts.absent} · Late ${counts.late} · Leave ${counts.leave}${day === localYmd() && counts.absent ? '\n\nParents of absent students will be alerted.' : ''}`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Submit',
        onPress: () =>
          save
            .mutate(students.map((st) => ({ studentId: st.studentId, status: marks[st.studentId] })))
            .then((r) => {
              q.setData(r);
              Alert.alert(r.result.created ? 'Attendance submitted' : 'Attendance updated', r.result.alertsQueued ? `${r.result.alertsQueued} parent alert(s) queued.` : undefined, [{ text: 'OK', onPress: () => navigation.goBack() }]);
            })
            .catch((e) => Alert.alert('Could not submit', e.message)),
      },
    ]);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen onRefresh={q.refresh} refreshing={q.refreshing} contentStyle={{ paddingBottom: 120 }}>
        <Muted>{date(s.date)} · {s.sheet ? `Marked by ${s.sheet.markedBy || '—'} at ${dateTime(s.sheet.markedAt)}` : 'Not marked yet'}</Muted>
        {locked && <Card style={{ marginTop: space.md, borderColor: colors.warning }}><Text style={ui.body}>{locked}</Text></Card>}
        {canEdit && <Button title="Mark all present" variant="success" onPress={markAll} style={{ marginVertical: space.md }} />}
        {students.length === 0 && <EmptyView title="No active students in this section" />}
        <Card style={{ padding: 0 }}>
          {students.map((st) => (
            <View key={st.studentId} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.md, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}>
              <Text style={[ui.muted, { width: 28, fontWeight: '700' }]}>{st.rollNo ?? '–'}</Text>
              <View style={{ flex: 1, paddingRight: space.sm }}>
                <Text style={ui.rowTitle} numberOfLines={1}>{st.name}</Text>
                {st.onApprovedLeave && <Text style={{ fontSize: 12, color: colors.info }}>Approved leave</Text>}
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }} accessibilityRole="radiogroup" accessibilityLabel={`Attendance for ${st.name}`}>
                {STATUSES.map(([v, short, color]) => {
                  const active = marks[st.studentId] === v;
                  return (
                    <Pressable key={v} disabled={!canEdit} accessibilityRole="radio" accessibilityState={{ checked: active, disabled: !canEdit }} accessibilityLabel={v} onPress={() => setMarks({ ...marks, [st.studentId]: v })} style={{ minWidth: 40, height: 40, borderRadius: 8, borderWidth: 1, borderColor: active ? color : colors.border, backgroundColor: active ? color : '#fff', alignItems: 'center', justifyContent: 'center', opacity: canEdit ? 1 : 0.6 }}>
                      <Text style={{ color: active ? '#fff' : colors.secondary, fontWeight: '700' }}>{short}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
        </Card>
      </Screen>
      {canEdit && students.length > 0 && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: colors.border, padding: space.md }}>
          <Text style={[ui.muted, { marginBottom: space.sm, textAlign: 'center' }]}>
            P {counts.present} · A {counts.absent} · L {counts.late} · LV {counts.leave}{counts.none ? ` · ${counts.none} not marked` : ''}
          </Text>
          <Button title={s.sheet ? 'Update attendance' : 'Submit attendance'} disabled={counts.none > 0} loading={save.pending} onPress={submit} />
        </View>
      )}
    </View>
  );
}

/* ------------------------------ timetable ------------------------------ */

export function TeacherTimetableScreen() {
  const q = useQuery(() => api.get('/timetable/my'), []);
  const todayDow = new Date().getDay();
  const days = [...new Set((q.data?.entries || []).map((e) => e.day))].sort();
  const [day, setDay] = useState(todayDow);
  const shown = days.includes(day) ? day : days[0];
  return (
    <Screen onRefresh={q.refresh} refreshing={q.refreshing}>
      <QueryView query={q}>
        {(d) =>
          d.entries.length === 0 ? (
            <EmptyView title="No timetable yet" message="Your periods appear here once the school publishes timetables." />
          ) : (
            <>
              <Segmented options={days.map((x) => ({ value: x, label: DAYS[x].slice(0, 3) }))} value={shown} onChange={setDay} />
              <Card title={DAYS[shown]}>
                {d.entries.filter((e) => e.day === shown).map((e) => <Row key={e._id} title={`${e.subject?.name} · ${e.section?.displayName}`} subtitle={e.period ? `Period ${e.periodNumber} · ${e.period.startTime}–${e.period.endTime}` : `Period ${e.periodNumber}`} />)}
              </Card>
            </>
          )
        }
      </QueryView>
    </Screen>
  );
}

/* ------------------------------ leave review ------------------------------ */

export function LeaveReviewScreen() {
  const q = useQuery(() => api.list('/attendance/leave-requests', { status: 'pending', limit: 50 }), []);
  const act = useMutation(({ id, status }) => api.post(`/attendance/leave-requests/${id}/review`, { status }));
  const decide = (r, status) =>
    act
      .mutate({ id: r._id, status })
      .then((x) => {
        q.reload();
        Alert.alert(status === 'approved' ? 'Leave approved' : 'Leave rejected', status === 'approved' && x.recordsConverted ? `${x.recordsConverted} absence(s) changed to leave.` : undefined);
      })
      .catch((e) => Alert.alert('Could not update', e.message));
  return (
    <Screen onRefresh={q.refresh} refreshing={q.refreshing}>
      <QueryView query={q}>
        {(d) => (
          <>
            {d.items.length === 0 && <EmptyView title="No pending leave requests" />}
            {d.items.map((r) => (
              <Card key={r._id}>
                <Text style={ui.rowTitle}>{r.student?.name}</Text>
                <Muted>{r.student?.classSection} · {date(r.fromDate)} – {date(r.toDate)}</Muted>
                <Text style={[ui.body, { marginVertical: space.sm }]}>{r.reason}</Text>
                <Muted>Requested by {r.requestedBy}</Muted>
                <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md }}>
                  <Button small variant="outline" title="Reject" style={{ flex: 1 }} disabled={act.pending} onPress={() => decide(r, 'rejected')} />
                  <Button small variant="success" title="Approve" style={{ flex: 1 }} disabled={act.pending} onPress={() => decide(r, 'approved')} />
                </View>
              </Card>
            ))}
          </>
        )}
      </QueryView>
    </Screen>
  );
}
