import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radius, space, tone } from '../theme';
import { titleCase } from '../utils/format';

/** Scrollable screen with pull-to-refresh. */
export function Screen({ children, onRefresh, refreshing = false, contentStyle }) {
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, contentStyle]}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} /> : undefined}
    >
      {children}
    </ScrollView>
  );
}

export const H1 = ({ children, style }) => <Text style={[styles.h1, style]} accessibilityRole="header">{children}</Text>;
export const H2 = ({ children, style }) => <Text style={[styles.h2, style]} accessibilityRole="header">{children}</Text>;
export const Muted = ({ children, style }) => <Text style={[styles.muted, style]}>{children}</Text>;
export const Body = ({ children, style }) => <Text style={[styles.body, style]}>{children}</Text>;

export function Card({ children, style, title, right }) {
  return (
    <View style={[styles.card, style]}>
      {(title || right) && (
        <View style={styles.cardHeader}>
          {title ? <Text style={styles.cardTitle}>{title}</Text> : <View />}
          {right}
        </View>
      )}
      {children}
    </View>
  );
}

export function Button({ title, onPress, variant = 'primary', disabled, loading, style, small }) {
  const v = { primary: [colors.primary, '#fff'], success: [colors.success, '#fff'], danger: [colors.danger, '#fff'], outline: ['#fff', colors.primary], ghost: ['transparent', colors.primary] }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [styles.button, small && styles.buttonSmall, { backgroundColor: v[0], borderColor: variant === 'outline' ? colors.primary : v[0], opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, style]}
    >
      {loading ? <ActivityIndicator color={v[1]} /> : <Text style={[styles.buttonText, small && { fontSize: 13 }, { color: v[1] }]}>{title}</Text>}
    </Pressable>
  );
}

const STATUS_TONE = {
  success: ['paid', 'present', 'active', 'pass', 'published', 'approved', 'completed', 'sent', 'delivered'],
  danger: ['overdue', 'absent', 'failed', 'fail', 'rejected', 'cancelled', 'refunded'],
  warning: ['pending', 'partially_paid', 'late', 'queued', 'incomplete', 'draft', 'partially_refunded'],
  info: ['leave'],
};

/** Status chip: always text plus colour, never colour alone. */
export function Badge({ status, label }) {
  if (!status) return null;
  const t = Object.keys(STATUS_TONE).find((k) => STATUS_TONE[k].includes(status)) || 'muted';
  return (
    <View style={[styles.badge, { backgroundColor: tone[t].bg }]}>
      <Text style={[styles.badgeText, { color: tone[t].fg }]}>{label || titleCase(status === 'unpaid' ? 'pending' : status)}</Text>
    </View>
  );
}

export function Stat({ label, value, toneName = 'primary', hint }) {
  return (
    <View style={[styles.stat, { backgroundColor: tone[toneName].bg }]}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, { color: tone[toneName].fg }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      {hint ? <Text style={styles.statHint}>{hint}</Text> : null}
    </View>
  );
}

export const StatRow = ({ children }) => <View style={styles.statRow}>{children}</View>;

export function Row({ title, subtitle, right, onPress }) {
  const content = (
    <View style={styles.row}>
      <View style={{ flex: 1, paddingRight: space.sm }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.muted}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>{content}</Pressable> : content;
}

export function Field({ label, error, style, ...props }) {
  return (
    <View style={[{ marginBottom: space.md }, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput placeholderTextColor={colors.muted} style={[styles.input, error && { borderColor: colors.danger }]} accessibilityLabel={label} {...props} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

/** Horizontal choice chips (child selector, filters). */
export function Segmented({ options, value, onChange }) {
  if (!options || options.length < 2) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: space.md }} contentContainerStyle={{ gap: space.sm }}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => onChange(o.value)} style={[styles.chip, active && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
            <Text style={{ color: active ? '#fff' : colors.text, fontWeight: '600' }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export const LoadingView = () => (
  <View style={styles.center} accessibilityLabel="Loading">
    <ActivityIndicator size="large" color={colors.primary} />
  </View>
);

const DENIED = { MODULE_NOT_ENABLED: 'This feature is not included in your school’s plan.', SUBSCRIPTION_INACTIVE: 'Your school’s subscription is not active.', PERMISSION_DENIED: 'You do not have access to this.' };

export function ErrorView({ error, onRetry }) {
  return (
    <View style={styles.center}>
      <Text style={styles.h2}>{DENIED[error?.code] ? 'Not available' : 'Something went wrong'}</Text>
      <Text style={[styles.muted, { textAlign: 'center', marginVertical: space.sm }]}>{DENIED[error?.code] || error?.message}</Text>
      {onRetry && !DENIED[error?.code] ? <Button title="Try again" variant="outline" onPress={onRetry} /> : null}
    </View>
  );
}

export function EmptyView({ title, message }) {
  return (
    <View style={[styles.center, { paddingVertical: space.xl }]}>
      <Text style={styles.rowTitle}>{title}</Text>
      {message ? <Text style={[styles.muted, { textAlign: 'center', marginTop: space.xs }]}>{message}</Text> : null}
    </View>
  );
}

/** Renders loading / error / content for a query. */
export function QueryView({ query, children }) {
  if (query.loading && query.data === undefined) return <LoadingView />;
  if (query.error && query.data === undefined) return <ErrorView error={query.error} onRetry={query.reload} />;
  if (query.data === undefined) return null;
  return children(query.data);
}

export const Divider = () => <View style={{ height: 1, backgroundColor: colors.border, marginVertical: space.sm }} />;

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, paddingBottom: space.xl * 2 },
  h1: { fontSize: 24, fontWeight: '700', color: colors.text, marginBottom: space.xs },
  h2: { fontSize: 17, fontWeight: '600', color: colors.text },
  body: { fontSize: 15, color: colors.text },
  muted: { fontSize: 13, color: colors.muted },
  card: { backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, padding: space.lg, marginBottom: space.md },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.sm },
  cardTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  button: { minHeight: 48, borderRadius: radius.control, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg },
  buttonSmall: { minHeight: 36, paddingHorizontal: space.md },
  buttonText: { fontSize: 15, fontWeight: '600' },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' },
  badgeText: { fontSize: 12, fontWeight: '700' },
  statRow: { flexDirection: 'row', gap: space.sm, marginBottom: space.md, flexWrap: 'wrap' },
  stat: { flexGrow: 1, flexBasis: '45%', borderRadius: radius.card, padding: space.md },
  statLabel: { fontSize: 12, color: colors.secondary, fontWeight: '600' },
  statValue: { fontSize: 20, fontWeight: '700', marginTop: 2 },
  statHint: { fontSize: 12, color: colors.muted, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowTitle: { fontSize: 15, fontWeight: '600', color: colors.text },
  label: { fontSize: 13, fontWeight: '600', color: colors.secondary, marginBottom: 4 },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: radius.control, paddingHorizontal: space.md, fontSize: 15, color: colors.text, backgroundColor: '#fff' },
  error: { color: colors.danger, fontSize: 12, marginTop: 4 },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: space.lg, paddingVertical: space.sm, backgroundColor: '#fff' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, minHeight: 200 },
});
