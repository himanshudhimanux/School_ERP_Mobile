import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Alert, Linking, Pressable, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useAuth } from '../auth/AuthContext';
import { api } from '../api/client';
import { useMutation, useQuery } from '../hooks';
import { Badge, Button, Card, Divider, EmptyView, ErrorView, Field, H1, LoadingView, Muted, QueryView, Row, Screen, Segmented, Stat, StatRow, styles as ui } from '../components/ui';
import { colors, space } from '../theme';
import { addDaysYmd, date, dateTime, localYmd, money, pct, titleCase, DAYS } from '../utils/format';

/* ------------------------------ child selection ------------------------------ */

const FamilyContext = createContext(null);

/** Children of the signed-in parent (or the student themself) and the selected child. */
export function FamilyProvider({ children }) {
  const auth = useAuth();
  const kids = useQuery(() => (auth.isParent ? api.get('/portal/children').then((d) => d.children) : api.get('/portal/student').then((d) => [d.student])), [auth.tenant?.schoolId]);
  const [selected, setSelected] = useState(null);
  useEffect(() => {
    if (kids.data?.length && !kids.data.some((k) => k.studentId === selected)) setSelected(kids.data[0].studentId);
  }, [kids.data, selected]);
  const value = useMemo(
    () => ({ kids, studentId: selected, setStudentId: setSelected, child: kids.data?.find((k) => k.studentId === selected), sid: auth.isParent ? selected : undefined }),
    [kids, selected, auth.isParent],
  );
  return <FamilyContext.Provider value={value}>{children}</FamilyContext.Provider>;
}
const useFamily = () => useContext(FamilyContext);

function ChildPicker() {
  const f = useFamily();
  return <Segmented options={(f.kids.data || []).map((k) => ({ value: k.studentId, label: k.firstName || k.name }))} value={f.studentId} onChange={f.setStudentId} />;
}

/** Wraps a family screen: waits for the child list, handles "no child linked". */
function FamilyScreen({ children, onRefresh, refreshing }) {
  const f = useFamily();
  if (f.kids.loading && !f.kids.data) return <LoadingView />;
  if (f.kids.error) return <ErrorView error={f.kids.error} onRetry={f.kids.reload} />;
  if (!f.kids.data?.length) return <EmptyView title="No student linked to your account" message="Please contact the school office." />;
  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing}>
      <ChildPicker />
      {f.studentId ? children : null}
    </Screen>
  );
}

/* ------------------------------ home ------------------------------ */

export function FamilyHome({ navigation }) {
  const auth = useAuth();
  const f = useFamily();
  const fees = useQuery(() => api.get('/portal/fees', { studentId: f.sid }), [f.studentId], { enabled: Boolean(f.studentId) && auth.isParent && auth.can('fees.read') });
  const att = useQuery(() => api.get('/portal/attendance', { studentId: f.sid }), [f.studentId], { enabled: Boolean(f.studentId) && auth.can('attendance.read') });
  const inbox = useQuery(() => api.list('/portal/notifications', { limit: 3 }), []);
  const latest = att.data?.records?.[0];
  const today = latest && new Date(latest.date).toISOString().slice(0, 10) === localYmd();
  const refresh = () => {
    fees.refresh();
    att.refresh();
    inbox.refresh();
  };
  return (
    <FamilyScreen onRefresh={refresh} refreshing={att.refreshing}>
      {f.child && (
        <Card>
          <H1 style={{ fontSize: 20 }}>{f.child.name}</H1>
          <Muted>{f.child.currentEnrollment?.displayName || 'Not enrolled'} · {f.child.admissionNo}</Muted>
          {f.child.currentEnrollment?.classTeacher && <Muted>Class teacher: {f.child.currentEnrollment.classTeacher.name}</Muted>}
          <View style={{ marginTop: space.md }}>{today ? <Badge status={latest.status} label={`Today: ${titleCase(latest.status)}`} /> : <Muted>Today’s attendance not marked yet</Muted>}</View>
        </Card>
      )}
      <StatRow>
        <Stat label="Attendance" value={pct(att.data?.summary?.percentage)} toneName={att.data?.summary?.percentage < att.data?.threshold ? 'danger' : 'success'} hint={att.data && `${att.data.summary.absent} absent`} />
        {auth.isParent && <Stat label="Fee due" value={money(fees.data?.summary?.balance, auth.currency)} toneName={fees.data?.summary?.overdue ? 'danger' : 'primary'} hint={fees.data?.summary?.nextDue ? `Next due ${date(fees.data.summary.nextDue.dueDate)}` : null} />}
      </StatRow>
      {auth.isParent && fees.data?.summary?.balance > 0 && <Button title={`Pay ${money(fees.data.summary.balance, auth.currency)}`} onPress={() => navigation.navigate('Fees')} style={{ marginBottom: space.md }} />}
      <Card title="Notices and alerts" right={<Pressable onPress={() => navigation.navigate('Notifications')}><Text style={{ color: colors.primary }}>All</Text></Pressable>}>
        {inbox.data?.items.length === 0 && <Muted>No notifications yet.</Muted>}
        {inbox.data?.items.map((n) => <Row key={n._id} title={n.title} subtitle={`${n.body}\n${dateTime(n.createdAt)}`} />)}
      </Card>
    </FamilyScreen>
  );
}

/* ------------------------------ fees ------------------------------ */

export function FeesScreen({ navigation }) {
  const auth = useAuth();
  const f = useFamily();
  const q = useQuery(() => api.get('/portal/fees', { studentId: f.sid }), [f.studentId], { enabled: Boolean(f.studentId) });
  const [selected, setSelected] = useState([]);
  const open = useMemo(() => (q.data?.invoices || []).filter((i) => ['unpaid', 'partially_paid'].includes(i.status)), [q.data]);
  useEffect(() => setSelected(open.filter((i, idx) => i.displayStatus === 'overdue' || idx === 0).map((i) => i._id)), [open]);
  const total = open.filter((i) => selected.includes(i._id)).reduce((t, i) => t + i.balance, 0);
  const order = useMutation(() => api.post('/portal/fees/orders', { studentId: f.sid, invoiceIds: selected }));
  const c = auth.currency;
  const pay = () =>
    order
      .mutate()
      .then((o) => navigation.navigate('Pay', { order: o, studentId: f.studentId }))
      .catch((e) => Alert.alert('Payment not available', e.code === 'PAYMENTS_NOT_CONFIGURED' ? 'Online payment is not set up. Please pay at the school office.' : e.message));
  return (
    <FamilyScreen onRefresh={q.refresh} refreshing={q.refreshing}>
      <QueryView query={q}>
        {(a) => (
          <>
            <StatRow>
              <Stat label="Balance due" value={money(a.summary.balance, c)} toneName={a.summary.balance ? 'warning' : 'success'} />
              <Stat label="Overdue" value={money(a.summary.overdue, c)} toneName={a.summary.overdue ? 'danger' : 'success'} />
            </StatRow>
            <Card title="Pending fees">
              {open.length === 0 && <Muted>No pending fees. Thank you!</Muted>}
              {open.map((i) => {
                const on = selected.includes(i._id);
                return (
                  <Pressable key={i._id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => setSelected(on ? selected.filter((x) => x !== i._id) : [...selected, i._id])} style={[ui.row, { gap: space.md }]}>
                    <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : '#fff', alignItems: 'center', justifyContent: 'center' }}>{on && <Text style={{ color: '#fff', fontWeight: '800' }}>✓</Text>}</View>
                    <View style={{ flex: 1 }}>
                      <Text style={ui.rowTitle}>{i.title}</Text>
                      <Muted>Due {date(i.dueDate)} · {i.invoiceNo}</Muted>
                      <View style={{ marginTop: 4 }}><Badge status={i.displayStatus} /></View>
                    </View>
                    <Text style={ui.rowTitle}>{money(i.balance, c)}</Text>
                  </Pressable>
                );
              })}
              {open.length > 0 && (
                <>
                  <Divider />
                  {a.onlinePayment.available ? <Button title={`Pay ${money(total, c)} online`} disabled={!selected.length} loading={order.pending} onPress={pay} /> : <Muted>Online payment is not set up by the school. Please pay at the school office.</Muted>}
                </>
              )}
            </Card>
            <Card title="Payment history">
              {a.payments.length === 0 && <Muted>No payments yet.</Muted>}
              {a.payments.map((p) => <Row key={p._id} title={`${money(p.amount, c)} · ${p.receiptNo}`} subtitle={`${date(p.paidAt)} · ${p.source === 'online' ? 'Online' : titleCase(p.method)}`} right={<Badge status={p.status} />} onPress={() => navigation.navigate('Receipt', { paymentId: p._id })} />)}
            </Card>
          </>
        )}
      </QueryView>
    </FamilyScreen>
  );
}

/** Razorpay Checkout inside a WebView. The result is verified by the API before success is shown. */
function checkoutHtml(o, user) {
  const opts = { key: o.keyId, order_id: o.orderId, amount: o.amount, currency: o.currency, name: o.schoolName, description: o.invoices.map((i) => i.invoiceNo).join(', '), prefill: { name: user.name, email: user.email } };
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><script src="https://checkout.razorpay.com/v1/checkout.js"></script></head>
<body style="font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:90vh;color:#64748b">Opening secure payment…
<script>
  var send = function (m) { window.ReactNativeWebView.postMessage(JSON.stringify(m)); };
  var o = ${JSON.stringify(opts)};
  o.handler = function (r) { send({ type: 'success', orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature }); };
  o.modal = { ondismiss: function () { send({ type: 'dismiss' }); } };
  try { var rz = new Razorpay(o); rz.on('payment.failed', function (r) { send({ type: 'failed', message: (r.error && r.error.description) || 'Payment failed' }); }); rz.open(); }
  catch (e) { send({ type: 'error', message: 'Could not open the payment window' }); }
</script></body></html>`;
}

export function PayScreen({ route, navigation }) {
  const auth = useAuth();
  const { order } = route.params;
  const [state, setState] = useState('paying');
  const verify = useMutation((b) => api.post('/portal/fees/orders/verify', b));
  const onMessage = async (e) => {
    let m;
    try {
      m = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (m.type === 'success') {
      setState('verifying');
      try {
        const r = await verify.mutate({ orderId: m.orderId, paymentId: m.paymentId, signature: m.signature });
        navigation.replace('Receipt', { receipt: r, justPaid: true });
      } catch (err) {
        setState('unconfirmed');
        Alert.alert('Payment not confirmed yet', `${err.message}. If money was deducted it will be recorded automatically; check your fees again in a few minutes.`);
      }
    } else if (m.type === 'dismiss') navigation.goBack();
    else if (m.type === 'failed' || m.type === 'error') Alert.alert('Payment failed', m.message);
  };
  if (state === 'verifying') return <LoadingView />;
  if (state === 'unconfirmed') return <EmptyView title="Waiting for confirmation" message="We could not confirm this payment yet. Please check your fees again shortly." />;
  return (
    <WebView
      source={{ html: checkoutHtml(order, auth.user), baseUrl: 'https://checkout.razorpay.com' }}
      originWhitelist={['*']}
      onMessage={onMessage}
      javaScriptEnabled
      setSupportMultipleWindows={false}
      onShouldStartLoadWithRequest={(req) => {
        // UPI and other app links leave the WebView and open the installed app.
        if (!/^https?:|^about:|^data:/.test(req.url)) {
          Linking.openURL(req.url).catch(() => Alert.alert('App not found', 'No app is installed to handle this payment method.'));
          return false;
        }
        return true;
      }}
      startInLoadingState
    />
  );
}

export function ReceiptScreen({ route }) {
  const auth = useAuth();
  const { paymentId, receipt, justPaid } = route.params;
  const q = useQuery(() => (receipt ? Promise.resolve(receipt) : api.get(`/portal/fees/payments/${paymentId}/receipt`)), [paymentId]);
  const c = auth.currency;
  return (
    <Screen>
      <QueryView query={q}>
        {(r) => (
          <>
            {justPaid && <Card style={{ borderColor: colors.success }}><Text style={[ui.rowTitle, { color: colors.success }]}>Payment successful</Text><Muted>The school has received your payment.</Muted></Card>}
            <Card>
              <Text style={ui.h2}>{r.school?.name}</Text>
              <Muted>Fee receipt {r.receiptNo} · {dateTime(r.paidAt)}</Muted>
              <Divider />
              <Text style={ui.rowTitle}>{r.student?.name}</Text>
              <Muted>{r.student?.admissionNo} · {r.student?.classSection}</Muted>
              <Divider />
              {r.items.map((i) => <Row key={i.invoiceId} title={i.title} subtitle={i.invoiceNo} right={<Text style={ui.body}>{money(i.amount, c)}</Text>} />)}
              {r.unallocatedAmount > 0 && <Row title="Advance" right={<Text style={ui.body}>{money(r.unallocatedAmount, c)}</Text>} />}
              <Row title="Total paid" right={<Text style={ui.rowTitle}>{money(r.amount, c)}</Text>} />
              {r.refundedAmount > 0 && <Row title="Refunded" right={<Text style={[ui.body, { color: colors.danger }]}>{money(r.refundedAmount, c)}</Text>} />}
              <Muted style={{ marginTop: space.sm }}>{r.amountInWords}</Muted>
              <Muted>Paid by {r.source === 'online' ? 'online payment' : titleCase(r.method)}{r.reference ? ` · Ref ${r.reference}` : ''}</Muted>
            </Card>
          </>
        )}
      </QueryView>
    </Screen>
  );
}

/* ------------------------------ attendance ------------------------------ */

export function FamilyAttendanceScreen() {
  const f = useFamily();
  const q = useQuery(() => api.get('/portal/attendance', { studentId: f.sid }), [f.studentId], { enabled: Boolean(f.studentId) });
  return (
    <FamilyScreen onRefresh={q.refresh} refreshing={q.refreshing}>
      <QueryView query={q}>
        {(a) => (
          <>
            <StatRow>
              <Stat label="Attendance" value={pct(a.summary.percentage)} toneName={a.summary.percentage !== null && a.summary.percentage < a.threshold ? 'danger' : 'success'} hint={a.summary.percentage !== null && a.summary.percentage < a.threshold ? `Below ${a.threshold}% required` : null} />
              <Stat label="Present" value={String(a.summary.present + a.summary.late)} toneName="success" hint={`${a.summary.late} late`} />
              <Stat label="Absent" value={String(a.summary.absent)} toneName="danger" />
              <Stat label="Leave" value={String(a.summary.leave)} toneName="info" />
            </StatRow>
            <Card title="Day by day">
              {a.records.length === 0 && <Muted>No attendance recorded yet.</Muted>}
              {a.records.slice(0, 60).map((r) => <Row key={r.date} title={`${DAYS[new Date(r.date).getUTCDay()].slice(0, 3)}, ${date(r.date)}`} subtitle={r.remark || null} right={<Badge status={r.status} />} />)}
            </Card>
          </>
        )}
      </QueryView>
    </FamilyScreen>
  );
}

/* ------------------------------ results ------------------------------ */

export function ResultsScreen({ navigation }) {
  const f = useFamily();
  const q = useQuery(() => api.get('/portal/results', { studentId: f.sid }), [f.studentId], { enabled: Boolean(f.studentId) });
  const schedule = useQuery(() => api.get('/portal/exams', { studentId: f.sid }), [f.studentId], { enabled: Boolean(f.studentId) });
  const upcoming = (schedule.data?.exams || []).filter((e) => new Date(e.endDate) >= new Date(localYmd()));
  return (
    <FamilyScreen onRefresh={() => { q.refresh(); schedule.refresh(); }} refreshing={q.refreshing}>
      {upcoming.map((e) => (
        <Card key={e.id} title={`Upcoming: ${e.name}`}>
          {e.papers.map((p, i) => <Row key={i} title={p.subject?.name} subtitle={`${date(p.date)}${p.startTime ? ` · ${p.startTime}` : ''}`} right={<Muted>Max {p.maxMarks}</Muted>} />)}
        </Card>
      ))}
      <QueryView query={q}>
        {(r) => (
          <Card title="Published results">
            {r.results.length === 0 && <Muted>No results published yet.</Muted>}
            {r.results.map((x) => <Row key={x.examId} title={x.exam?.name} subtitle={`${x.total} / ${x.maxTotal} · ${pct(x.percentage)} · Grade ${x.grade || '—'}${x.rankInSection ? ` · Rank ${x.rankInSection}` : ''}`} right={<Badge status={x.result} />} onPress={() => navigation.navigate('ReportCard', { examId: x.examId, studentId: f.sid })} />)}
            {r.results.length > 1 && <Button variant="outline" title="Whole-year report card" style={{ marginTop: space.md }} onPress={() => navigation.navigate('ReportCard', { studentId: f.sid })} />}
          </Card>
        )}
      </QueryView>
    </FamilyScreen>
  );
}

export function ReportCardScreen({ route }) {
  const { examId, studentId } = route.params;
  const q = useQuery(() => (examId ? api.get(`/portal/results/${examId}`, { studentId }) : api.get('/portal/report-card', { studentId })), [examId, studentId]);
  return (
    <Screen>
      <QueryView query={q}>
        {(c) => (
          <Card>
            <Text style={ui.h2}>{c.school?.name}</Text>
            <Muted>{c.session?.name} · {c.exam ? c.exam.name : 'Whole year'}</Muted>
            <Divider />
            <Text style={ui.rowTitle}>{c.student?.name}</Text>
            <Muted>{c.student?.classSection} · Attendance {pct(c.attendance?.percentage)}</Muted>
            <Divider />
            {c.subjects.map((s) => (
              <Row key={String(s.subjectId)} title={s.name} right={<Text style={ui.body}>{c.exam ? (s.status === 'absent' ? 'Absent' : s.status === 'exempt' ? 'Exempt' : s.marks === null ? '—' : `${s.marks}/${s.maxMarks}`) : pct(s.percentage)}  {s.grade || ''}</Text>} />
            ))}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, marginTop: space.md }}>
              {c.exam && <Text style={ui.body}>Total <Text style={ui.rowTitle}>{c.total}/{c.maxTotal}</Text></Text>}
              <Text style={ui.body}>Percentage <Text style={ui.rowTitle}>{pct(c.percentage)}</Text></Text>
              <Text style={ui.body}>Grade <Text style={ui.rowTitle}>{c.grade || '—'}</Text></Text>
              {c.rankInSection ? <Text style={ui.body}>Rank <Text style={ui.rowTitle}>{c.rankInSection}</Text></Text> : null}
            </View>
            {c.result ? <View style={{ marginTop: space.sm }}><Badge status={c.result} /></View> : null}
            {c.remark ? <Text style={[ui.body, { marginTop: space.md }]}>Teacher’s remark: {c.remark}</Text> : null}
          </Card>
        )}
      </QueryView>
    </Screen>
  );
}

/* ------------------------------ timetable ------------------------------ */

export function Timetable({ data }) {
  const todayDow = new Date().getDay();
  const [day, setDay] = useState(data.schedule.workingDays.includes(todayDow) ? todayDow : data.schedule.workingDays[0]);
  return (
    <>
      <Segmented options={data.schedule.workingDays.map((d) => ({ value: d, label: DAYS[d].slice(0, 3) }))} value={day} onChange={setDay} />
      <Card title={`${DAYS[day]} · ${data.section?.displayName || ''}`}>
        {data.schedule.periods.map((p) => {
          const e = data.entries.find((x) => x.day === day && x.periodNumber === p.number);
          return <Row key={p.number} title={p.isBreak ? p.label || 'Break' : e?.subject?.name || 'Free'} subtitle={`${p.startTime}–${p.endTime}${e?.teacher ? ` · ${e.teacher.name}` : ''}`} />;
        })}
      </Card>
    </>
  );
}

export function FamilyTimetableScreen() {
  const f = useFamily();
  const q = useQuery(() => api.get('/portal/timetable', { studentId: f.sid }), [f.studentId], { enabled: Boolean(f.studentId) });
  return (
    <FamilyScreen onRefresh={q.refresh} refreshing={q.refreshing}>
      <QueryView query={q}>{(t) => (t.schedule ? <Timetable data={t} /> : <EmptyView title="No timetable yet" />)}</QueryView>
    </FamilyScreen>
  );
}

/* ------------------------------ leave ------------------------------ */

function DayStepper({ label, value, onChange, min }) {
  return (
    <View style={{ marginBottom: space.md }}>
      <Text style={ui.label}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Button small variant="outline" title="−" disabled={min && value <= min} onPress={() => onChange(addDaysYmd(value, -1))} />
        <Text style={[ui.body, { flex: 1, textAlign: 'center' }]}>{date(`${value}T00:00:00Z`)} ({DAYS[new Date(`${value}T12:00:00`).getDay()].slice(0, 3)})</Text>
        <Button small variant="outline" title="+" onPress={() => onChange(addDaysYmd(value, 1))} />
      </View>
    </View>
  );
}

export function LeaveScreen() {
  const f = useFamily();
  const q = useQuery(() => api.list('/portal/leave-requests', { studentId: f.sid, limit: 30 }), [f.studentId], { enabled: Boolean(f.studentId) });
  const [form, setForm] = useState({ fromDate: localYmd(), toDate: localYmd(), reason: '' });
  const add = useMutation(() => api.post('/portal/leave-requests', { studentId: f.studentId, ...form }));
  const cancel = useMutation((id) => api.post(`/portal/leave-requests/${id}/cancel`));
  const fe = add.error?.fieldErrors?.() || {};
  return (
    <FamilyScreen onRefresh={q.refresh} refreshing={q.refreshing}>
      <Card title={`Request leave${f.child ? ` for ${f.child.firstName || f.child.name}` : ''}`}>
        {add.error && add.error.code !== 'VALIDATION_ERROR' ? <Text style={ui.error}>{add.error.message}</Text> : null}
        <DayStepper label="From" value={form.fromDate} min={localYmd()} onChange={(v) => setForm({ ...form, fromDate: v, toDate: v > form.toDate ? v : form.toDate })} />
        <DayStepper label="To" value={form.toDate} min={form.fromDate} onChange={(v) => setForm({ ...form, toDate: v })} />
        <Field label="Reason" value={form.reason} onChangeText={(v) => setForm({ ...form, reason: v })} multiline error={fe.reason || fe.toDate} />
        <Button title="Send request" loading={add.pending} disabled={form.reason.trim().length < 3} onPress={() => add.mutate().then(() => { setForm({ fromDate: localYmd(), toDate: localYmd(), reason: '' }); q.reload(); Alert.alert('Request sent', 'The school will review your leave request.'); }).catch(() => {})} />
      </Card>
      <QueryView query={q}>
        {(d) => (
          <Card title="Your requests">
            {d.items.length === 0 && <Muted>No leave requests yet.</Muted>}
            {d.items.map((r) => (
              <Row
                key={r._id}
                title={`${date(r.fromDate)} – ${date(r.toDate)}`}
                subtitle={`${r.reason}${r.reviewNote ? `\nSchool: ${r.reviewNote}` : ''}`}
                right={
                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <Badge status={r.status} />
                    {r.status === 'pending' && <Pressable onPress={() => Alert.alert('Cancel request?', '', [{ text: 'Keep' }, { text: 'Cancel request', style: 'destructive', onPress: () => cancel.mutate(r._id).then(q.reload).catch((e) => Alert.alert('Could not cancel', e.message)) }])}><Text style={{ color: colors.danger }}>Cancel</Text></Pressable>}
                  </View>
                }
              />
            ))}
          </Card>
        )}
      </QueryView>
    </FamilyScreen>
  );
}
