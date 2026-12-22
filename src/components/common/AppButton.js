import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, layout, radius, spacing, type } from '../../theme';

const VARIANTS = {
  primary: { bg: colors.accent, fg: colors.white, border: colors.accent, pressed: colors.primary },
  secondary: { bg: colors.surface, fg: colors.accent, border: colors.border, pressed: colors.primaryLight },
  danger: { bg: colors.danger, fg: colors.white, border: colors.danger, pressed: '#B83A3A' },
  success: { bg: colors.success, fg: colors.white, border: colors.success, pressed: '#128565' },
  text: { bg: 'transparent', fg: colors.accent, border: 'transparent', pressed: colors.primaryLight },
};

/**
 * Button with a pressed state, a spinner while `loading` (which also blocks repeat taps) and a
 * 48 dp minimum height. `icon` is a lucide component.
 */
export function AppButton({ title, onPress, variant = 'primary', disabled, loading, icon: Icon, small, style, accessibilityLabel }) {
  const v = VARIANTS[variant];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: Boolean(off), busy: Boolean(loading) }}
      onPress={onPress}
      disabled={off}
      hitSlop={small ? 6 : 0}
      style={({ pressed }) => [styles.base, small && styles.small, { backgroundColor: pressed ? v.pressed : v.bg, borderColor: v.border, opacity: disabled && !loading ? 0.5 : 1 }, style]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <View style={styles.inner}>
          {Icon ? <Icon size={small ? 16 : 18} color={v.fg} /> : null}
          <Text style={[type.button, { color: v.fg }]} numberOfLines={1}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

export const PrimaryButton = (p) => <AppButton {...p} variant="primary" />;
export const SecondaryButton = (p) => <AppButton {...p} variant="secondary" />;
export const TextButton = (p) => <AppButton {...p} variant="text" />;

const styles = StyleSheet.create({
  base: { minHeight: layout.button, borderRadius: radius.input, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg },
  small: { minHeight: 40, paddingHorizontal: spacing.md },
  inner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
