import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Megaphone, Monitor, TriangleAlert, Wallet } from 'lucide-react-native';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../api/client';
import { useQuery } from '../../hooks';
import { AppScreen, EmptyState, IconTile, InfoCard, ListRow, SectionBlock, SectionHeader, StatCard, StatGrid, StatusChip, WelcomeHeader } from '../../components/common';
import { layout, spacing, type } from '../../theme';
import { dateTime, money } from '../../utils/format';

/** Office roles: a short summary. Administration, fee collection and reports are on the web app. */
export function StaffHomeScreen({ navigation }) {
  const auth = useAuth();
  const fees = useQuery(() => api.get('/fees/dashboard'), [], { enabled: auth.can('fees.read') });
  const notices = useQuery(() => api.list('/communication/notices', { limit: 3 }), [], { enabled: auth.can('communication.read') });
  const inbox = useQuery(() => api.list('/portal/notifications', { limit: 1 }), []);
  useEffect(() => navigation.addListener('focus', () => inbox.refresh()), [navigation]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <AppScreen padded={false} onRefresh={() => [fees, notices, inbox].forEach((q) => q.refresh())} refreshing={fees.refreshing || notices.refreshing}>
      <WelcomeHeader name={auth.user?.name} subtitle={auth.tenant?.school?.name} unread={inbox.data?.meta?.unread || 0} onNotifications={() => navigation.navigate('Notifications')} onProfile={() => navigation.navigate('Profile')} />
      <View style={styles.body}>
        <InfoCard style={styles.row}>
          <IconTile icon={Monitor} />
          <Text style={[type.body, { flex: 1 }]}>The app covers teacher and family tasks. Use the web app for administration, fee collection and reports.</Text>
        </InfoCard>
        {auth.can('fees.read') ? (
          <>
            <SectionHeader title="Fees today" />
            <SectionBlock query={fees}>
              {(d) => (
                <StatGrid>
                  <StatCard label="Collected today" icon={Wallet} tone="success" value={money(d.collection.today.amount, auth.currency)} />
                  <StatCard label="Overdue" icon={TriangleAlert} tone="danger" value={money(d.overdue.amount, auth.currency)} />
                </StatGrid>
              )}
            </SectionBlock>
          </>
        ) : null}
        {auth.can('communication.read') ? (
          <>
            <SectionHeader title="School notices" onAction={() => navigation.navigate('Notices')} />
            <SectionBlock query={notices}>
              {(n) =>
                n.items.length ? (
                  <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>
                    {n.items.map((x, i) => <ListRow key={x._id} leading={<IconTile icon={Megaphone} tone="info" />} title={x.title} subtitle={dateTime(x.sentAt)} trailing={x.pinned ? <StatusChip label="Pinned" tone="primary" /> : null} last={i === n.items.length - 1} onPress={() => navigation.navigate('Notices')} />)}
                  </InfoCard>
                ) : (
                  <InfoCard><EmptyState compact icon={Megaphone} title="No notices" message="School notices will appear here." /></InfoCard>
                )
              }
            </SectionBlock>
          </>
        ) : null}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.screenPadding, marginTop: -spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
