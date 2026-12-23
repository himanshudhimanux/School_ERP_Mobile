import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, X } from 'lucide-react-native';
import { colors, layout, radius, spacing, type } from '../theme';

/**
 * A notification that arrived while the app is open (Android shows nothing itself then).
 * Tapping opens it; it hides by itself after a few seconds.
 */
export function PushBanner({ message, onOpen, onClose }) {
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!message) return undefined;
    const t = setTimeout(onClose, 6000);
    return () => clearTimeout(t);
  }, [message, onClose]);
  if (!message) return null;
  return (
    <View style={[styles.wrap, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
      <Pressable onPress={onOpen} style={styles.card} accessibilityRole="button" accessibilityLiveRegion="polite" accessibilityLabel={`New notification. ${message.title || ''}. ${message.body || ''}`}>
        <View style={styles.icon}><Bell size={20} color={colors.accent} /></View>
        <View style={{ flex: 1 }}>
          {message.title ? <Text style={type.cardTitle} numberOfLines={1}>{message.title}</Text> : null}
          {message.body ? <Text style={type.bodySmall} numberOfLines={2}>{message.body}</Text> : null}
        </View>
        <Pressable onPress={onClose} hitSlop={10} style={styles.close} accessibilityRole="button" accessibilityLabel="Dismiss notification">
          <X size={18} color={colors.textSecondary} />
        </Pressable>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: layout.screenPadding, right: layout.screenPadding, zIndex: 100, elevation: 12 },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, padding: spacing.md, elevation: 8, shadowColor: colors.textPrimary, shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  close: { width: layout.touch, height: layout.touch, alignItems: 'center', justifyContent: 'center' },
});
