import { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, View } from 'react-native';
import { Inbox, CircleAlert, Lock } from 'lucide-react-native';
import { colors, radius, spacing, type } from '../../theme';
import { AppButton } from './AppButton';
import { InfoCard } from './cards';

/** Icon, title, explanation and an optional call to action. Never used to hide an API error. */
export function EmptyState({ icon: Icon = Inbox, title, message, actionLabel, onAction, compact }) {
  return (
    <View style={[styles.box, compact && styles.compact]}>
      <View style={styles.iconWrap}><Icon size={26} color={colors.accent} /></View>
      <Text style={[type.cardTitle, styles.center]}>{title}</Text>
      {message ? <Text style={[type.bodySmall, styles.center, { marginTop: spacing.xs }]}>{message}</Text> : null}
      {onAction ? <AppButton small variant="secondary" title={actionLabel} onPress={onAction} style={{ marginTop: spacing.lg }} /> : null}
    </View>
  );
}

/** Plain-language messages per API error; raw server details are never shown. */
export function describeError(error) {
  const code = error?.code;
  const status = error?.status;
  if (code === 'NETWORK_ERROR') return { title: 'You’re offline', message: 'We couldn’t reach the school server. Check your connection and try again.', retry: true };
  if (code === 'MODULE_NOT_ENABLED') return { title: 'Not available', message: 'This feature is not part of your school’s plan.', locked: true };
  if (code === 'SUBSCRIPTION_INACTIVE') return { title: 'Not available', message: 'Your school’s subscription is not active. Please contact the school.', locked: true };
  if (status === 403) return { title: 'No access', message: 'Your account does not have access to this.', locked: true };
  if (status === 404) return { title: 'Not found', message: 'This item no longer exists or was moved.' };
  if (status === 429) return { title: 'Too many requests', message: 'Please wait a moment and try again.', retry: true };
  if (status >= 500) return { title: 'Something went wrong', message: 'The school server had a problem. Please try again shortly.', retry: true };
  // 409/422 messages from the API are written for people (e.g. "This day is locked").
  return { title: 'Something went wrong', message: error?.message || 'Please try again.', retry: true };
}

export function ErrorState({ error, onRetry, compact }) {
  const d = describeError(error);
  const Icon = d.locked ? Lock : CircleAlert;
  return (
    <View style={[styles.box, compact && styles.compact]} accessibilityRole="alert">
      <View style={[styles.iconWrap, { backgroundColor: d.locked ? colors.background : colors.dangerBg }]}><Icon size={26} color={d.locked ? colors.textSecondary : colors.danger} /></View>
      <Text style={[type.cardTitle, styles.center]}>{d.title}</Text>
      <Text style={[type.bodySmall, styles.center, { marginTop: spacing.xs }]}>{d.message}</Text>
      {onRetry && d.retry ? <AppButton small variant="secondary" title="Try again" onPress={onRetry} style={{ marginTop: spacing.lg }} /> : null}
    </View>
  );
}

/** Pulsing placeholder blocks. `lines` rows of `height`, or pass children shapes. */
export function SkeletonLoader({ lines = 3, height = 64, style }) {
  const a = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([Animated.timing(a, { toValue: 1, duration: 650, useNativeDriver: true }), Animated.timing(a, { toValue: 0.5, duration: 650, useNativeDriver: true })]));
    loop.start();
    return () => loop.stop();
  }, [a]);
  return (
    <View style={style} accessibilityLabel="Loading" accessibilityRole="progressbar">
      {Array.from({ length: lines }, (_, i) => <Animated.View key={i} style={[styles.skeleton, { height, opacity: a }]} />)}
    </View>
  );
}

export const FullScreenLoader = () => (
  <View style={styles.full} accessibilityLabel="Loading">
    <ActivityIndicator size="large" color={colors.accent} />
  </View>
);

/**
 * Loading / error / content for a useQuery result. Shows a skeleton the first time, keeps
 * showing data while refreshing, and an error (with retry) only when there is nothing to show.
 */
export function QueryBoundary({ query, children, skeleton, compact }) {
  if (query.loading && query.data === undefined) return skeleton || <SkeletonLoader />;
  if (query.error && query.data === undefined) return <ErrorState error={query.error} onRetry={query.reload} compact={compact} />;
  if (query.data === undefined) return null;
  return children(query.data);
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.huge, paddingHorizontal: spacing.xxl },
  compact: { paddingVertical: spacing.xl },
  iconWrap: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  center: { textAlign: 'center' },
  skeleton: { backgroundColor: colors.border, borderRadius: radius.card, marginBottom: spacing.md },
  full: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
});

/** A dashboard section that loads on its own: skeleton, compact error with retry, or content. */
export function SectionBlock({ query, children, lines = 2 }) {
  if (query.loading && query.data === undefined) return <SkeletonLoader lines={lines} height={56} />;
  if (query.error && query.data === undefined) return <InfoCard><ErrorState compact error={query.error} onRetry={query.reload} /></InfoCard>;
  if (query.data === undefined) return null;
  return children(query.data);
}
