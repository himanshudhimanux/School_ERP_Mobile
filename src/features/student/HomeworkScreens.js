import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { BookOpenCheck, CalendarClock, NotebookPen, User } from 'lucide-react-native';
import { api } from '../../api/client';
import { usePagedQuery, useQuery } from '../../hooks';
import { AppScreen, EmptyState, ErrorState, FilterChips, InfoCard, ListRow, QueryBoundary, SearchInput, SkeletonLoader, StatusChip, IconTile } from '../../components/common';
import { colors, layout, spacing, type } from '../../theme';
import { date, dateTime } from '../../utils/format';
import { ChildSwitcher, FamilyGate, useFamily } from '../family/FamilyContext';

/** Homework card: subject, title, teacher, assigned and due dates, status. */
export function HomeworkCard({ item, onPress, compact }) {
  return (
    <InfoCard onPress={onPress} accessibilityLabel={`${item.subject?.name}: ${item.title}. Due ${date(item.dueDate)}. ${item.displayStatus.replace('_', ' ')}`}>
      <View style={styles.head}>
        <Text style={[type.caption, { color: colors.accent, flex: 1 }]} numberOfLines={1}>{item.subject?.name?.toUpperCase()}</Text>
        <StatusChip status={item.displayStatus} />
      </View>
      <Text style={[type.cardTitle, { marginTop: spacing.xs }]} numberOfLines={2}>{item.title}</Text>
      <Text style={[type.bodySmall, { marginTop: spacing.xs }]} numberOfLines={1}>
        {compact ? `Due ${date(item.dueDate)}` : `${item.teacher?.name ? `${item.teacher.name} · ` : ''}Set ${date(item.assignedOn)} · Due ${date(item.dueDate)}`}
      </Text>
    </InfoCard>
  );
}

const FILTERS = [
  { value: 'upcoming', label: 'Pending' },
  { value: 'past', label: 'Past' },
];

/**
 * Homework of the student's current class. "Pending" = due today or later (soonest first),
 * "Past" = due date has passed (latest first). The school decides "today" (meta.today).
 */
export function HomeworkListScreen({ navigation }) {
  const f = useFamily();
  const [when, setWhen] = useState('upcoming');
  const [search, setSearch] = useState('');
  const q = usePagedQuery((page) => api.list('/portal/homework', { studentId: f.sid, when, page, limit: 20 }), [f.studentId, when], { enabled: Boolean(f.studentId) });
  const needle = search.trim().toLowerCase();
  const items = useMemo(() => (needle ? q.items.filter((h) => `${h.title} ${h.subject?.name || ''}`.toLowerCase().includes(needle)) : q.items), [q.items, needle]);
  const open = (h) => navigation.navigate('HomeworkDetail', { id: h._id, studentId: f.sid });

  let body;
  if (q.loading && !q.items.length) body = <SkeletonLoader lines={4} height={96} />;
  else if (q.error && !q.items.length) body = <ErrorState error={q.error} onRetry={q.reload} />;
  else body = null;

  return (
    <AppScreen scroll={false} padded={false}>
      <FamilyGate>
        <FlatList
          data={body ? [] : items}
          keyExtractor={(h) => h._id}
          renderItem={({ item }) => <HomeworkCard item={item} onPress={() => open(item)} />}
          contentContainerStyle={styles.list}
          onRefresh={q.reload}
          refreshing={q.refreshing}
          onEndReached={needle ? undefined : q.loadMore}
          onEndReachedThreshold={0.4}
          ListHeaderComponent={
            <>
              <ChildSwitcher />
              <FilterChips accessibilityLabel="Homework filter" options={FILTERS} value={when} onChange={setWhen} />
              {q.items.length > 8 || search ? <SearchInput value={search} onChangeText={setSearch} placeholder="Search subject or title" /> : null}
              {body}
            </>
          }
          ListEmptyComponent={
            body ? null : needle ? (
              <EmptyState title="No matching homework" message="Try a different subject or title." />
            ) : (
              <EmptyState icon={BookOpenCheck} title={when === 'upcoming' ? 'No pending homework' : 'No past homework'} message={when === 'upcoming' ? 'All caught up. New homework from teachers will appear here.' : 'Homework whose due date has passed will appear here.'} />
            )
          }
          ListFooterComponent={q.loadingMore ? <ActivityIndicator color={colors.accent} style={{ margin: spacing.lg }} /> : null}
        />
      </FamilyGate>
    </AppScreen>
  );
}

export function HomeworkDetailScreen({ route }) {
  const { id, studentId } = route.params;
  const q = useQuery(() => api.get(`/portal/homework/${id}`, { studentId }), [id, studentId]);
  return (
    <AppScreen onRefresh={q.refresh} refreshing={q.refreshing}>
      <QueryBoundary query={q}>
        {(h) => (
          <>
            <InfoCard>
              <View style={styles.head}>
                <Text style={[type.caption, { color: colors.accent, flex: 1 }]}>{h.subject?.name?.toUpperCase()}</Text>
                <StatusChip status={h.displayStatus} />
              </View>
              <Text style={[type.screenTitle, { marginTop: spacing.sm }]} accessibilityRole="header">{h.title}</Text>
              {h.status === 'cancelled' ? (
                <View style={styles.cancelled}>
                  <Text style={[type.cardTitle, { color: colors.danger }]}>This homework was cancelled</Text>
                  {h.cancelReason ? <Text style={[type.bodySmall, { marginTop: 2 }]}>{h.cancelReason}</Text> : null}
                </View>
              ) : null}
            </InfoCard>
            <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>
              <ListRow leading={<IconTile icon={CalendarClock} tone="warning" />} title="Due date" subtitle={date(h.dueDate)} />
              <ListRow leading={<IconTile icon={NotebookPen} />} title="Set on" subtitle={date(h.assignedOn)} />
              <ListRow leading={<IconTile icon={User} tone="info" />} title="Teacher" subtitle={h.teacher?.name || 'Not available'} last />
            </InfoCard>
            <InfoCard>
              <Text style={[type.sectionTitle, { marginBottom: spacing.sm }]} accessibilityRole="header">Instructions</Text>
              <Text style={type.body} selectable>{h.instructions || 'No written instructions. Follow your teacher’s directions in class.'}</Text>
            </InfoCard>
            <Text style={[type.caption, { textAlign: 'center' }]}>Hand in your work as your teacher directs. Last updated {dateTime(h.updatedAt)}.</Text>
          </>
        )}
      </QueryBoundary>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: layout.screenPadding, paddingTop: spacing.lg, paddingBottom: spacing.huge, flexGrow: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cancelled: { marginTop: spacing.md, padding: spacing.md, borderRadius: 12, backgroundColor: colors.dangerBg },
});
