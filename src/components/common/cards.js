import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { colors, layout, radius, spacing, tones, type } from '../../theme';

/** Common card surface. `onPress` makes the whole card a button. */
export function InfoCard({ children, style, onPress, accessibilityLabel, padded = true }) {
  const s = [styles.card, padded && styles.padded, style];
  if (!onPress) return <View style={s}>{children}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={({ pressed }) => [...s, pressed && styles.pressed]}>
      {children}
    </Pressable>
  );
}

/** Section title with an optional "View all" action. */
export function SectionHeader({ title, actionLabel = 'View all', onAction, style }) {
  return (
    <View style={[styles.section, style]}>
      <Text style={type.sectionTitle} accessibilityRole="header">{title}</Text>
      {onAction ? (
        <Pressable onPress={onAction} hitSlop={12} accessibilityRole="button" accessibilityLabel={`${actionLabel}: ${title}`} style={styles.sectionAction}>
          <Text style={[type.button, { color: colors.accent }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Label, value, icon and optional helper text. `tone` colours the icon tile only. */
export function StatCard({ label, value, icon: Icon, tone = 'primary', helper, style, onPress }) {
  const t = tones[tone];
  return (
    <InfoCard style={[styles.stat, style]} onPress={onPress} accessibilityLabel={`${label}: ${value}${helper ? `, ${helper}` : ''}`}>
      {Icon ? (
        <View style={[styles.statIcon, { backgroundColor: t.bg }]}>
          <Icon size={20} color={t.fg} />
        </View>
      ) : null}
      <Text style={type.bodySmall} numberOfLines={2}>{label}</Text>
      <Text style={[type.sectionTitle, type.numeric, { fontSize: 20, marginTop: 2 }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      {helper ? <Text style={[type.caption, { marginTop: 2 }]} numberOfLines={2}>{helper}</Text> : null}
    </InfoCard>
  );
}

/** Two-column grid of stat cards that wraps on narrow screens. */
export const StatGrid = ({ children }) => <View style={styles.grid}>{children}</View>;

/** List item: leading icon/avatar, title, subtitle, trailing metadata, optional chevron. */
export function ListRow({ title, subtitle, leading, trailing, onPress, last, chevron = Boolean(onPress), accessibilityLabel }) {
  const body = (
    <View style={[styles.row, !last && styles.rowBorder]}>
      {leading ? <View style={styles.leading}>{leading}</View> : null}
      <View style={styles.rowText}>
        <Text style={type.cardTitle}>{title}</Text>
        {subtitle ? <Text style={[type.bodySmall, { marginTop: 2 }]}>{subtitle}</Text> : null}
      </View>
      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
      {chevron ? <ChevronRight size={18} color={colors.textMuted} /> : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel || (subtitle ? `${title}, ${subtitle}` : title)} style={({ pressed }) => pressed && { backgroundColor: colors.background }}>
      {body}
    </Pressable>
  );
}

/** Small round icon tile used as a ListRow leading element. */
export function IconTile({ icon: Icon, tone = 'primary', size = 40 }) {
  const t = tones[tone];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon size={20} color={t.fg} />
    </View>
  );
}

export const Divider = ({ style }) => <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: spacing.md }, style]} />;

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, marginBottom: layout.cardGap },
  padded: { padding: layout.cardPadding },
  pressed: { backgroundColor: colors.background },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md, marginBottom: spacing.md, minHeight: 32 },
  sectionAction: { minHeight: 32, justifyContent: 'center', paddingLeft: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: layout.cardGap, marginBottom: layout.cardGap },
  stat: { flexGrow: 1, flexBasis: '45%', minWidth: 140, marginBottom: 0 },
  statIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingVertical: spacing.md, gap: spacing.md },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  leading: { alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1 },
  trailing: { alignItems: 'flex-end', maxWidth: '45%' },
});
