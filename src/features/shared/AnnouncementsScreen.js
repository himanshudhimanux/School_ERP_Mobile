import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { Megaphone, Pin } from 'lucide-react-native';
import { api } from '../../api/client';
import { usePagedQuery } from '../../hooks';
import { AppScreen, EmptyState, ErrorState, InfoCard, SkeletonLoader } from '../../components/common';
import { colors, layout, spacing, type } from '../../theme';
import { dateTime } from '../../utils/format';

/**
 * Notices that apply to the signed-in person; the API decides the audience. Pinned first.
 * Read-only: the backend has no two-way messaging, so there is no composer.
 */
export function AnnouncementsScreen({ header = null }) {
  const q = usePagedQuery((page) => api.list('/communication/notices', { page, limit: 20 }), []);
  let state = null;
  if (q.loading && !q.items.length) state = <SkeletonLoader lines={4} height={96} />;
  else if (q.error && !q.items.length) state = <ErrorState error={q.error} onRetry={q.reload} />;
  return (
    <AppScreen scroll={false} padded={false}>
      <FlatList
        data={state ? [] : q.items}
        keyExtractor={(n) => n._id}
        contentContainerStyle={styles.list}
        onRefresh={q.reload}
        refreshing={q.refreshing}
        onEndReached={q.loadMore}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={<>{header}{state}</>}
        ListEmptyComponent={state ? null : <EmptyState icon={Megaphone} title="No announcements right now" message="School announcements will appear here." />}
        ListFooterComponent={q.loadingMore ? <ActivityIndicator color={colors.accent} style={{ margin: spacing.lg }} /> : null}
        renderItem={({ item: n }) => (
          <InfoCard style={n.pinned && styles.pinned}>
            <View style={styles.head}>
              {n.pinned ? <Pin size={14} color={colors.accent} accessibilityLabel="Pinned" /> : null}
              <Text style={[type.caption, { flex: 1 }]}>{dateTime(n.sentAt)}</Text>
            </View>
            <Text style={[type.cardTitle, { marginTop: spacing.xs }]} accessibilityRole="header">{n.title}</Text>
            <Text style={[type.body, { marginTop: spacing.xs }]} selectable>{n.body}</Text>
          </InfoCard>
        )}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: layout.screenPadding, paddingTop: spacing.lg, paddingBottom: spacing.huge, flexGrow: 1 },
  pinned: { borderColor: colors.accent },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
