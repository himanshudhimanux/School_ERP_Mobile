import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { api } from '../api/client';
import { useMutation, useQuery } from '../hooks';
import { Badge, Button, Card, EmptyView, Field, H1, Muted, QueryView, Row, Screen, styles as ui } from '../components/ui';
import { colors, space } from '../theme';
import { dateTime, money } from '../utils/format';

export function NotificationsScreen() {
  const q = useQuery(() => api.list('/portal/notifications', { limit: 50 }), []);
  const readAll = useMutation(() => api.post('/portal/notifications/read-all'));
  return (
    <Screen onRefresh={q.refresh} refreshing={q.refreshing}>
      <QueryView query={q}>
        {(d) => (
          <>
            {d.meta?.unread > 0 && <Button small variant="outline" title={`Mark ${d.meta.unread} as read`} loading={readAll.pending} onPress={() => readAll.mutate().then(q.reload).catch(() => {})} style={{ marginBottom: space.md }} />}
            {d.items.length === 0 ? <EmptyView title="No notifications yet" message="Absence alerts, fee reminders and results will appear here." /> : null}
            {d.items.map((n) => (
              <Card key={n._id} style={!n.readAt && { borderColor: colors.primary }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
                  <Text style={[ui.rowTitle, { flex: 1 }]}>{n.title}</Text>
                  {!n.readAt && <Badge status="active" label="New" />}
                </View>
                <Text style={[ui.body, { marginTop: space.xs }]}>{n.body}</Text>
                <Muted style={{ marginTop: space.xs }}>{dateTime(n.createdAt)}</Muted>
              </Card>
            ))}
          </>
        )}
      </QueryView>
    </Screen>
  );
}

/** Current notices for the signed-in person (the API decides which notices apply to them). */
export function NoticesScreen() {
  const q = useQuery(() => api.list('/communication/notices', { limit: 50 }), []);
  return (
    <Screen onRefresh={q.refresh} refreshing={q.refreshing}>
      <QueryView query={q}>
        {(d) => (
          <>
            {d.items.length === 0 ? <EmptyView title="No notices right now" message="School notices will appear here." /> : null}
            {d.items.map((n) => (
              <Card key={n._id} style={n.pinned && { borderColor: colors.primary }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
                  <Text style={[ui.rowTitle, { flex: 1 }]}>{n.title}</Text>
                  {n.pinned && <Badge status="active" label="Pinned" />}
                </View>
                <Text style={[ui.body, { marginTop: space.xs }]}>{n.body}</Text>
                <Muted style={{ marginTop: space.xs }}>{dateTime(n.sentAt)}</Muted>
              </Card>
            ))}
          </>
        )}
      </QueryView>
    </Screen>
  );
}

export function ProfileScreen() {
  const auth = useAuth();
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const change = useMutation(() => api.post('/auth/change-password', pw));
  const fe = change.error?.fieldErrors?.() || {};
  const confirmLogout = () => Alert.alert('Sign out?', 'You will need to sign in again on this phone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: auth.logout }]);
  return (
    <Screen>
      <H1>{auth.user?.name}</H1>
      <Muted>{auth.user?.email}</Muted>
      <Card style={{ marginTop: space.lg }} title="School">
        <Text style={ui.body}>{auth.tenant?.school?.name}</Text>
        <Muted>{auth.roles.join(', ')}</Muted>
        {auth.schools.length > 1 && auth.schools.filter((s) => s.schoolId !== auth.tenant?.schoolId).map((s) => <Row key={s.schoolId} title={`Switch to ${s.name}`} onPress={() => auth.selectSchool(s.schoolId).catch((e) => Alert.alert('Could not switch', e.message))} />)}
      </Card>
      <Card title="Change password">
        {change.error && change.error.code !== 'VALIDATION_ERROR' ? <Text style={ui.error}>{change.error.message}</Text> : null}
        <Field label="Current password" secureTextEntry value={pw.currentPassword} onChangeText={(v) => setPw({ ...pw, currentPassword: v })} error={fe.currentPassword} />
        <Field label="New password" secureTextEntry value={pw.newPassword} onChangeText={(v) => setPw({ ...pw, newPassword: v })} error={fe.newPassword} placeholder="At least 8 characters with a letter and a number" />
        <Button title="Change password" loading={change.pending} disabled={!pw.currentPassword || !pw.newPassword} onPress={() => change.mutate().then(() => { setPw({ currentPassword: '', newPassword: '' }); Alert.alert('Password changed', 'Other devices have been signed out.'); }).catch(() => {})} />
      </Card>
      <Button title="Sign out" variant="danger" onPress={confirmLogout} />
    </Screen>
  );
}

/** Office roles (admin, accountant…) use the web app; the mobile app is for teachers and families. */
export function StaffHome() {
  const auth = useAuth();
  const fees = useQuery(() => api.get('/fees/dashboard'), [], { enabled: auth.can('fees.read') });
  return (
    <Screen onRefresh={fees.refresh} refreshing={fees.refreshing}>
      <H1>{auth.tenant?.school?.name}</H1>
      <Card>
        <Text style={ui.body}>The mobile app covers teacher and family tasks. Use the web app for administration, fee collection and reports.</Text>
      </Card>
      {auth.can('fees.read') && (
        <QueryView query={fees}>
          {(d) => (
            <Card title="Fees today">
              <Row title="Collected today" right={<Text style={ui.rowTitle}>{money(d.collection.today.amount, auth.currency)}</Text>} />
              <Row title="Overdue" right={<Text style={[ui.rowTitle, { color: colors.danger }]}>{money(d.overdue.amount, auth.currency)}</Text>} />
            </Card>
          )}
        </QueryView>
      )}
    </Screen>
  );
}
