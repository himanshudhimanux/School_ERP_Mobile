import { StyleSheet, Text, View } from 'react-native';
import { radius, spacing, tones, type } from '../../theme';
import { titleCase } from '../../utils/format';

const TONE_OF = {
  success: ['paid', 'present', 'active', 'pass', 'published', 'approved', 'completed', 'submitted', 'sent', 'delivered', 'marked'],
  danger: ['overdue', 'absent', 'failed', 'fail', 'rejected', 'cancelled', 'refunded'],
  warning: ['pending', 'partially_paid', 'unpaid', 'due', 'late', 'queued', 'incomplete', 'draft', 'partially_refunded', 'not_marked', 'due_soon', 'due_today'],
  info: ['leave', 'info', 'new', 'upcoming', 'ongoing', 'scheduled'],
};
const LABEL = { unpaid: 'Pending', not_marked: 'Not marked', past_due: 'Past due', due_today: 'Due today' };

export const toneOfStatus = (status) => Object.keys(TONE_OF).find((k) => TONE_OF[k].includes(status)) || 'neutral';

/** Status chip: always text plus colour, never colour alone. `tone` overrides the lookup. */
export function StatusChip({ status, label, tone, style }) {
  if (!status && !label) return null;
  const t = tones[tone || toneOfStatus(status)];
  return (
    <View style={[styles.chip, { backgroundColor: t.bg }, style]}>
      <Text style={[styles.text, { color: t.fg }]} numberOfLines={1}>{label || LABEL[status] || titleCase(status)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { borderRadius: radius.pill, paddingHorizontal: spacing.sm + 2, paddingVertical: 3, alignSelf: 'flex-start' },
  text: { ...type.caption, fontSize: 12, fontWeight: '600' },
});
