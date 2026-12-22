import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, layout, spacing } from '../../theme';
import { OfflineBanner } from './OfflineBanner';

/**
 * Standard screen: safe areas, background, 16 dp padding, optional pull-to-refresh.
 * `scroll={false}` for screens that render their own FlatList. `edges` defaults to the sides
 * only, because the stack header and the tab bar already handle the top and bottom.
 */
export function AppScreen({ children, onRefresh, refreshing = false, scroll = true, padded = true, footer, edges = ['left', 'right'], contentStyle }) {
  const pad = padded ? styles.padded : null;
  return (
    <SafeAreaView style={styles.root} edges={edges}>
      <OfflineBanner />
      {scroll ? (
        <ScrollView
          style={styles.root}
          contentContainerStyle={[pad, styles.content, contentStyle]}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.accent]} /> : undefined}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.root, pad, contentStyle]}>{children}</View>
      )}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  padded: { paddingHorizontal: layout.screenPadding, paddingTop: spacing.lg },
  content: { paddingBottom: spacing.huge },
  footer: { backgroundColor: colors.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, padding: spacing.lg },
});
