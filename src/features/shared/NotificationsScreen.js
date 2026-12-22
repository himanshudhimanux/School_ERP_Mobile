import { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Bell, CalendarCheck, IndianRupee, Award, Megaphone, CheckCheck } from 'lucide-react-native';
import { api } from '../../api/client';
import { useMutation, usePagedQuery } from '../../hooks';
import { AppScreen, EmptyState, ErrorState, IconTile, SkeletonLoader, TextButton } from '../../components/common';
import { colors, layout, radius, spacing, type } from '../../theme';
import { dateTime, localYmd } from '../../utils/format';

/** Notification type → icon, tone and (for the current role) the screen it opens. */
const KINDS = [
  { prefix: 'attendance', icon: CalendarCheck, tone: 'danger', route: 'attendance' },
  { prefix: 'fees', icon: IndianRupee, tone: 'warning', route: 'fees' },
  { prefix: 'exam', icon: Award, tone: 'success', route: 'results' },
  { prefix: 'announcement', icon: Megaphone, tone: 'info', route: 'notices' },
];
const kindOf = (t) => KINDS.find((k) => String(t || '').startsWith(k.prefix)) || { icon: Bell, tone: 'primary' };

function groupOf(createdAt) {
  const d = localYmd(new Date(createdAt));
  const today = localYmd();
  const y = new Date();
  y.setDate(y.getDate() - 1);
  return d === today ? 'Today' : d === localYmd(y) ? 'Yesterday' : 'Earlier';
}

export function NotificationItem({ item, onPress }) {
  const k = kindOf(item.type);
  const unread = !item.readAt;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${unread ? 'Unread. ' : ''}${item.title}. ${item.body}`} style={({ pressed }) => [styles.item, unread && styles.unread, pressed && { backgroundColor: colors.background }]}>
      <IconTile icon={k.icon} tone={k.tone} />
      <View style={{ flex: 1 }}>
        <View style={styles.titleRow}>
          <Text style={[type.cardTitle, { flex: 1 }]} numberOfLines={2}>{item.title}</Text>
          {unread ? <View style={styles.dot} accessible={false} /> : null}
        </View>
        <Text style={[type.body, { color: colors.textSecondary, marginTop: 2 }]} numberOfLines={3}>{item.body}</Text>
        <Text style={[type.caption, { marginTop: spacing.xs }]}>{dateTime(item.createdAt)}</Text>
      </View>
    </Pressable>
  );
}

/**
 * Inbox grouped by Today / Yesterday / Earlier. Tapping marks the item read and opens the
 * related screen when the current role has one (`routes` maps attendance/fees/results/notices).
 */
export function NotificationsScreen({ navigation, route }) {
  const routes = route.params?.routes || {};
  const q = usePagedQuery((page) => api.list('/portal/notifications', { page, limit: 30 }));
  const readAll = useMutation(() => api.post('/portal/notifications/read-all'));
  const readOne = useMutation((id) => api.post(`/portal/notifications/${id}/read`));
  const unread = q.meta?.unread ?? q.items.filter((n) => !n.readAt).length;

  const rows = useMemo(() => {
    const out = [];
    let last = null;
    for (const n of q.items) {
      const g = groupOf(n.createdAt);
      if (g !== last) out.push({ header: g, _id: `h-${g}` });
      last = g;
      out.push(n);
    }
    return out;
  }, [q.items]);

  const open = (n) => {
    if (!n.readAt) readOne.mutate(n._id).then(() => q.patch(n._id, { readAt: new Date().toISOString() })).catch(() => {});
    const target = routes[kindOf(n.type).route]; // [routeName, params]
    if (target) navigation.navigate(...target);
  };

  if (q.loading && !q.items.length) return <AppScreen><SkeletonLoader lines={5} height={84} /></AppScreen>;
  if (q.error && !q.items.length) return <AppScreen><ErrorState error={q.error} onRetry={q.reload} /></AppScreen>;
  return (
    <AppScreen scroll={false} padded={false}>
      <FlatList
        data={rows}
        keyExtractor={(r) => r._id}
        contentContainerStyle={styles.list}
        onRefresh={q.reload}
        refreshing={q.refreshing}
        onEndReached={q.loadMore}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={unread > 0 ? <TextButton icon={CheckCheck} title={`Mark all ${unread} as read`} loading={readAll.pending} onPress={() => readAll.mutate().then(q.reload).catch(() => {})} style={{ alignSelf: 'flex-end' }} /> : null}
        ListEmptyComponent={<EmptyState icon={Bell} title="No notifications yet" message="Attendance alerts, fee reminders, results and school announcements will appear here." />}
        ListFooterComponent={q.loadingMore ? <SkeletonLoader lines={1} height={84} /> : null}
        renderItem={({ item }) => (item.header ? <Text style={styles.group} accessibilityRole="header">{item.header}</Text> : <NotificationItem item={item} onPress={() => open(item)} />)}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  list: { padding: layout.screenPadding, paddingBottom: spacing.huge },
  group: { ...type.caption, fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: spacing.lg, marginBottom: spacing.sm },
  item: { flexDirection: 'row', gap: spacing.md, backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, marginBottom: spacing.sm },
  unread: { borderColor: colors.accent, backgroundColor: '#FBFDFF' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent, marginTop: 5 },
});
