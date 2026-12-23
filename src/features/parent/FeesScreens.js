import { useEffect, useMemo, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Check, CircleCheck, Clock, IndianRupee, Receipt, TriangleAlert, Wallet } from 'lucide-react-native';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../api/client';
import { useMutation, useQuery } from '../../hooks';
import { AppScreen, BottomSheet, Divider, EmptyState, FilterChips, FullScreenLoader, IconTile, InfoCard, ListRow, PrimaryButton, QueryBoundary, SecondaryButton, SectionHeader, StatCard, StatGrid, StatusChip } from '../../components/common';
import { colors, layout, spacing, type } from '../../theme';
import { date, dateTime, money, titleCase } from '../../utils/format';
import { ChildSwitcher, FamilyGate, useFamily } from '../family/FamilyContext';

const OPEN = ['unpaid', 'partially_paid'];
const VIEWS = [
  { value: 'pending', label: 'Pending' },
  { value: 'all', label: 'All fees' },
  { value: 'payments', label: 'Payments' },
];

function Line({ label, value, strong, tone }) {
  return (
    <View style={styles.line}>
      <Text style={[strong ? type.cardTitle : type.body, { flex: 1 }]}>{label}</Text>
      <Text style={[strong ? type.cardTitle : type.body, type.numeric, tone && { color: tone }]}>{value}</Text>
    </View>
  );
}

/** Fee head lines and totals exactly as the invoice holds them. */
function InvoiceSheet({ invoice, onClose, currency }) {
  const i = invoice;
  return (
    <BottomSheet visible={Boolean(i)} title={i?.title} onClose={onClose}>
      {i ? (
        <>
          <View style={styles.sheetHead}>
            <Text style={[type.bodySmall, { flex: 1 }]}>{i.invoiceNo} · Due {date(i.dueDate)}</Text>
            <StatusChip status={i.displayStatus} />
          </View>
          {i.lines.map((l, n) => <Line key={n} label={l.name} value={money(l.amount, currency)} />)}
          {i.discountTotal ? <Line label="Discount" value={`− ${money(i.discountTotal, currency)}`} tone={colors.success} /> : null}
          {i.concession ? <Line label="Concession" value={`− ${money(i.concession, currency)}`} tone={colors.success} /> : null}
          {i.lateFee ? <Line label="Late fee" value={money(i.lateFee, currency)} tone={colors.danger} /> : null}
          <Divider style={{ marginVertical: spacing.sm }} />
          <Line label="Total" value={money(i.total, currency)} strong />
          <Line label="Paid" value={money(i.paidAmount, currency)} />
          <Line label="Balance" value={money(i.balance, currency)} strong tone={i.balance ? colors.warning : colors.success} />
        </>
      ) : null}
    </BottomSheet>
  );
}

/**
 * Fee overview for the selected child: totals from the server, pending invoices to pick for
 * online payment, all invoices and payment history with receipts.
 */
export function FeesScreen({ navigation }) {
  const auth = useAuth();
  const f = useFamily();
  const c = auth.currency;
  const q = useQuery(() => api.get('/portal/fees', { studentId: f.sid }), [f.studentId], { enabled: Boolean(f.studentId) });
  const [view, setView] = useState('pending');
  const [selected, setSelected] = useState([]);
  const [detail, setDetail] = useState(null);
  const open = useMemo(() => (q.data?.invoices || []).filter((i) => OPEN.includes(i.status)), [q.data]);
  // Pre-select what is overdue, else the earliest due invoice.
  useEffect(() => {
    const overdue = open.filter((i) => i.displayStatus === 'overdue').map((i) => i._id);
    setSelected(overdue.length ? overdue : open.slice(0, 1).map((i) => i._id));
  }, [open]);
  const total = open.filter((i) => selected.includes(i._id)).reduce((t, i) => t + i.balance, 0);
  const order = useMutation(() => api.post('/portal/fees/orders', { studentId: f.sid, invoiceIds: selected }));
  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const pay = () =>
    order
      .mutate()
      .then((o) => navigation.navigate('Pay', { order: o }))
      .catch((e) => Alert.alert('Payment not available', e.code === 'PAYMENTS_NOT_CONFIGURED' ? 'Online payment is not set up. Please pay at the school office.' : e.message));
  const canPay = q.data?.onlinePayment?.available && open.length > 0 && view === 'pending';

  return (
    <AppScreen
      onRefresh={q.refresh}
      refreshing={q.refreshing}
      footer={canPay ? <PrimaryButton title={selected.length ? `Pay ${money(total, c)}` : 'Select fees to pay'} icon={Wallet} disabled={!selected.length} loading={order.pending} onPress={pay} /> : null}
    >
      <FamilyGate>
        <ChildSwitcher />
        <QueryBoundary query={q}>
          {(a) => (
            <>
              <StatGrid>
                <StatCard label="Outstanding" value={money(a.summary.balance, c)} icon={IndianRupee} tone={a.summary.balance ? 'warning' : 'success'} helper={a.summary.balance ? null : 'All fees paid'} />
                <StatCard label="Overdue" value={money(a.summary.overdue, c)} icon={TriangleAlert} tone={a.summary.overdue ? 'danger' : 'success'} />
                <StatCard label="Total fees" value={money(a.summary.total, c)} icon={Receipt} tone="info" />
                <StatCard label="Paid" value={money(a.summary.paid, c)} icon={CircleCheck} tone="success" />
              </StatGrid>
              {a.summary.nextDue ? (
                <InfoCard>
                  <View style={styles.row}>
                    <IconTile icon={Clock} tone="warning" />
                    <View style={{ flex: 1 }}>
                      <Text style={type.cardTitle}>Next due {date(a.summary.nextDue.dueDate)}</Text>
                      <Text style={type.bodySmall}>{a.summary.nextDue.invoiceNo} · {money(a.summary.nextDue.balance, c)}</Text>
                    </View>
                  </View>
                </InfoCard>
              ) : null}

              <FilterChips accessibilityLabel="Fee view" options={VIEWS} value={view} onChange={setView} />

              {view === 'pending' ? (
                open.length === 0 ? (
                  <EmptyState icon={CircleCheck} title="No pending fees" message="Thank you! Every fee is paid." />
                ) : (
                  <>
                    {!a.onlinePayment.available ? <Text style={[type.bodySmall, { marginBottom: spacing.md }]}>Online payment is not set up by the school. Please pay at the school office.</Text> : <Text style={[type.bodySmall, { marginBottom: spacing.md }]}>Select the fees to pay now.</Text>}
                    {open.map((i) => {
                      const on = selected.includes(i._id);
                      return (
                        <InfoCard key={i._id} padded={false} style={[styles.invoice, on && styles.invoiceOn]}>
                          <View style={styles.row}>
                            {a.onlinePayment.available ? (
                              <Pressable onPress={() => toggle(i._id)} hitSlop={8} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`Pay ${i.title}, ${money(i.balance, c)}`} style={styles.checkHit}>
                                <View style={[styles.check, on && styles.checkOn]}>{on ? <Check size={16} color={colors.white} /> : null}</View>
                              </Pressable>
                            ) : null}
                            <Pressable style={{ flex: 1 }} onPress={() => setDetail(i)} accessibilityRole="button" accessibilityLabel={`${i.title}, due ${date(i.dueDate)}, ${money(i.balance, c)}. View details`}>
                              <View style={styles.row}>
                                <View style={{ flex: 1 }}>
                                  <Text style={type.cardTitle}>{i.title}</Text>
                                  <Text style={type.bodySmall}>Due {date(i.dueDate)} · {i.invoiceNo}</Text>
                                  <StatusChip status={i.displayStatus} style={{ marginTop: spacing.xs }} />
                                </View>
                                <Text style={[type.cardTitle, type.numeric]}>{money(i.balance, c)}</Text>
                              </View>
                            </Pressable>
                          </View>
                        </InfoCard>
                      );
                    })}
                  </>
                )
              ) : null}

              {view === 'all' ? (
                a.invoices.length === 0 ? (
                  <EmptyState icon={Receipt} title="No fees yet" message="Fees appear here once the school issues them." />
                ) : (
                  <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>
                    {a.invoices.map((i, n) => (
                      <ListRow key={i._id} title={i.title} subtitle={`Due ${date(i.dueDate)} · ${money(i.total, c)}`} trailing={<StatusChip status={i.displayStatus} />} onPress={() => setDetail(i)} last={n === a.invoices.length - 1} />
                    ))}
                  </InfoCard>
                )
              ) : null}

              {view === 'payments' ? (
                a.payments.length === 0 ? (
                  <EmptyState icon={Wallet} title="No payments yet" message="Receipts for fees you pay appear here." />
                ) : (
                  <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>
                    {a.payments.map((p, n) => (
                      <ListRow
                        key={p._id}
                        leading={<IconTile icon={Receipt} tone="success" />}
                        title={money(p.amount, c)}
                        subtitle={`${date(p.paidAt)} · ${p.source === 'online' ? 'Online' : titleCase(p.method)} · ${p.receiptNo}`}
                        trailing={<StatusChip status={p.status} />}
                        onPress={() => navigation.navigate('Receipt', { paymentId: p._id })}
                        last={n === a.payments.length - 1}
                      />
                    ))}
                  </InfoCard>
                )
              ) : null}
              <InvoiceSheet invoice={detail} currency={c} onClose={() => setDetail(null)} />
            </>
          )}
        </QueryBoundary>
      </FamilyGate>
    </AppScreen>
  );
}

/** Razorpay Checkout inside a WebView. The result is verified by the API before success is shown. */
function checkoutHtml(o, user) {
  const opts = { key: o.keyId, order_id: o.orderId, amount: o.amount, currency: o.currency, name: o.schoolName, description: o.invoices.map((i) => i.invoiceNo).join(', '), prefill: { name: user.name, email: user.email }, theme: { color: colors.primary } };
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><script src="https://checkout.razorpay.com/v1/checkout.js"></script></head>
<body style="font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:90vh;color:#667085">Opening secure payment…
<script>
  var send = function (m) { window.ReactNativeWebView.postMessage(JSON.stringify(m)); };
  var o = ${JSON.stringify(opts)};
  o.handler = function (r) { send({ type: 'success', orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature }); };
  o.modal = { ondismiss: function () { send({ type: 'dismiss' }); } };
  try { var rz = new Razorpay(o); rz.on('payment.failed', function (r) { send({ type: 'failed', message: (r.error && r.error.description) || 'Payment failed' }); }); rz.open(); }
  catch (e) { send({ type: 'error', message: 'Could not open the payment window' }); }
</script></body></html>`;
}

/**
 * Payment: review → gateway → the server verifies the signature and records the payment.
 * Success is shown only after that verification, never from the gateway callback alone.
 */
export function PayScreen({ route, navigation }) {
  const auth = useAuth();
  const { order } = route.params;
  const [state, setState] = useState('review'); // review | paying | verifying | unconfirmed | failed
  const [failure, setFailure] = useState(null);
  const verify = useMutation((b) => api.post('/portal/fees/orders/verify', b));
  const c = order.currency || auth.currency;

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
      } catch {
        setState('unconfirmed');
      }
    } else if (m.type === 'dismiss') setState('review');
    else if (m.type === 'failed' || m.type === 'error') {
      setFailure(m.message);
      setState('failed');
    }
  };

  if (state === 'verifying') {
    return (
      <AppScreen scroll={false}>
        <FullScreenLoader />
        <Text style={[type.body, { textAlign: 'center', marginBottom: spacing.huge }]}>Confirming your payment with the school…</Text>
      </AppScreen>
    );
  }
  if (state === 'unconfirmed') {
    return (
      <AppScreen>
        <EmptyState icon={Clock} title="Waiting for confirmation" message="We could not confirm this payment yet. If money was deducted, it will be recorded automatically. Check your fees again in a few minutes." actionLabel="Back to fees" onAction={() => navigation.goBack()} />
      </AppScreen>
    );
  }
  if (state === 'paying') {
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
  return (
    <AppScreen footer={<PrimaryButton title={`Continue to pay ${money(order.amount, c)}`} icon={Wallet} onPress={() => setState('paying')} />}>
      {state === 'failed' ? (
        <InfoCard style={{ backgroundColor: colors.dangerBg, borderColor: colors.dangerBg }}>
          <Text style={[type.cardTitle, { color: colors.danger }]}>Payment failed</Text>
          <Text style={[type.bodySmall, { marginTop: 2 }]}>{failure || 'The payment did not go through.'} No money was taken by the school. You can try again.</Text>
        </InfoCard>
      ) : null}
      <SectionHeader title="Review payment" />
      <InfoCard>
        {order.invoices.map((i) => <Line key={i.invoiceNo} label={`Invoice ${i.invoiceNo}`} value={money(i.amount, c)} />)}
        <Divider style={{ marginVertical: spacing.sm }} />
        <Line label="Total" value={money(order.amount, c)} strong />
      </InfoCard>
      <Text style={[type.bodySmall, { textAlign: 'center' }]}>You will pay {order.schoolName} through Razorpay’s secure checkout. Card and UPI details are never stored in this app.</Text>
      <SecondaryButton title="Cancel" onPress={() => navigation.goBack()} style={{ marginTop: spacing.lg }} />
    </AppScreen>
  );
}

/** Receipt as recorded by the school (opened from history, or right after a verified payment). */
export function ReceiptScreen({ route }) {
  const auth = useAuth();
  const { paymentId, receipt, justPaid, staff, replayed } = route.params;
  // Staff (fee desk) read any receipt; families only their own children's, through the portal.
  const path = staff ? `/fees/payments/${paymentId}/receipt` : `/portal/fees/payments/${paymentId}/receipt`;
  const q = useQuery(() => (receipt ? Promise.resolve(receipt) : api.get(path)), [paymentId]);
  const c = auth.currency;
  return (
    <AppScreen>
      <QueryBoundary query={q}>
        {(r) => (
          <>
            {justPaid ? (
              <InfoCard style={{ backgroundColor: colors.successBg, borderColor: colors.successBg }}>
                <View style={styles.row}>
                  <CircleCheck size={28} color={colors.success} />
                  <View style={{ flex: 1 }}>
                    <Text style={[type.cardTitle, { color: colors.success }]}>{staff ? (replayed ? 'Already recorded' : 'Payment recorded') : 'Payment successful'}</Text>
                    <Text style={type.bodySmall}>{staff ? (replayed ? 'This payment was recorded earlier; no second payment was made.' : `Receipt ${r.receiptNo} has been issued.`) : 'The school has confirmed and recorded your payment.'}</Text>
                  </View>
                </View>
              </InfoCard>
            ) : null}
            <InfoCard>
              <Text style={type.sectionTitle}>{r.school?.name}</Text>
              <Text style={type.bodySmall}>Receipt {r.receiptNo} · {dateTime(r.paidAt)}</Text>
              <Divider />
              <Text style={type.cardTitle}>{r.student?.name}</Text>
              <Text style={type.bodySmall}>{[r.student?.admissionNo, r.student?.classSection].filter(Boolean).join(' · ')}</Text>
              <Divider />
              {r.items.map((i) => <Line key={String(i.invoiceId)} label={`${i.title} (${i.invoiceNo})`} value={money(i.amount, c)} />)}
              {r.unallocatedAmount > 0 ? <Line label="Advance" value={money(r.unallocatedAmount, c)} /> : null}
              <Divider style={{ marginVertical: spacing.sm }} />
              <Line label="Total paid" value={money(r.amount, c)} strong />
              {r.refundedAmount > 0 ? <Line label="Refunded" value={money(r.refundedAmount, c)} tone={colors.danger} /> : null}
              <Text style={[type.bodySmall, { marginTop: spacing.md }]}>{r.amountInWords}</Text>
              <Text style={type.bodySmall}>Paid by {r.source === 'online' ? 'online payment' : titleCase(r.method)}{r.reference ? ` · Ref ${r.reference}` : ''}</Text>
            </InfoCard>
          </>
        )}
      </QueryBoundary>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  line: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.xs + 2 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  invoice: { padding: layout.cardPadding },
  invoiceOn: { borderColor: colors.accent },
  checkHit: { width: layout.touch, height: layout.touch, alignItems: 'center', justifyContent: 'center', marginLeft: -spacing.md },
  check: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
});

