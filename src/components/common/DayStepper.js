import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { colors, layout, radius, spacing, type } from '../../theme';
import { addDaysYmd, date, localYmd, weekdayOf } from '../../utils/format';

/**
 * Date chooser without a native picker: step one day at a time, never before `min` or after
 * `max` (YYYY-MM-DD). `todayLabel` shows "Today" instead of the date for the current day.
 */
export function DayStepper({ label, value, onChange, min, max, todayLabel = false, style }) {
  const atMin = Boolean(min) && value <= min;
  const atMax = Boolean(max) && value >= max;
  const shown = todayLabel && value === localYmd() ? 'Today' : `${weekdayOf(value).slice(0, 3)}, ${date(`${value}T00:00:00Z`)}`;
  return (
    <View style={[{ marginBottom: spacing.lg }, style]}>
      {label ? <Text style={[type.cardTitle, { marginBottom: spacing.xs }]}>{label}</Text> : null}
      <View style={styles.stepper}>
        <Pressable onPress={() => onChange(addDaysYmd(value, -1))} disabled={atMin} hitSlop={4} accessibilityRole="button" accessibilityLabel={`${label || 'Date'}: previous day`} accessibilityState={{ disabled: atMin }} style={[styles.step, atMin && styles.off]}>
          <ChevronLeft size={22} color={colors.primary} />
        </Pressable>
        <Text style={[type.cardTitle, type.numeric, { flex: 1, textAlign: 'center' }]} accessibilityLiveRegion="polite">{shown}</Text>
        <Pressable onPress={() => onChange(addDaysYmd(value, 1))} disabled={atMax} hitSlop={4} accessibilityRole="button" accessibilityLabel={`${label || 'Date'}: next day`} accessibilityState={{ disabled: atMax }} style={[styles.step, atMax && styles.off]}>
          <ChevronRight size={22} color={colors.primary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', minHeight: layout.input, borderWidth: 1, borderColor: colors.border, borderRadius: radius.input, backgroundColor: colors.surface },
  step: { width: layout.touch, height: layout.touch, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.35 },
});
