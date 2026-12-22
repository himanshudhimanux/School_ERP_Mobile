import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, Search, X } from 'lucide-react-native';
import { colors, layout, radius, spacing, type } from '../../theme';
import { ProfileAvatar } from './ProfileAvatar';

/** Horizontally scrollable choice chips (filters, days, child switcher). */
export function FilterChips({ options, value, onChange, style, accessibilityLabel }) {
  if (!options?.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[{ flexGrow: 0, marginBottom: spacing.md }, style]} contentContainerStyle={{ gap: spacing.sm }} accessibilityRole="tablist" accessibilityLabel={accessibilityLabel}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable key={String(o.value)} onPress={() => onChange(o.value)} accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel={o.a11y || o.label} style={[styles.chip, active && styles.chipOn]}>
            <Text style={[type.button, { color: active ? colors.white : colors.textPrimary }]}>{o.label}</Text>
            {o.hint ? <Text style={[type.caption, { color: active ? colors.primaryLight : colors.textSecondary }]}>{o.hint}</Text> : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Search field with a clear action. */
export function SearchInput({ value, onChangeText, placeholder = 'Search', style }) {
  return (
    <View style={[styles.search, style]}>
      <Search size={18} color={colors.textSecondary} />
      <TextInput style={styles.searchInput} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={colors.textMuted} accessibilityLabel={placeholder} returnKeyType="search" />
      {value ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear search" style={styles.clear}>
          <X size={18} color={colors.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** "Good morning, Name" with avatar and a notification bell showing the unread count. */
export function WelcomeHeader({ name, subtitle, unread = 0, onNotifications, onProfile }) {
  const insets = useSafeAreaInsets();
  const h = new Date().getHours();
  const greeting = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const first = String(name || '').split(' ')[0];
  return (
    <View style={[styles.welcome, { paddingTop: insets.top + spacing.lg }]}>
      <Pressable onPress={onProfile} accessibilityRole="button" accessibilityLabel="Open profile" hitSlop={6}>
        <ProfileAvatar name={name} size={48} inverted />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={[type.screenTitle, { color: colors.white }]} numberOfLines={1}>{greeting}{first ? `, ${first}` : ''}</Text>
        {subtitle ? <Text style={[type.bodySmall, { color: colors.primaryLight }]} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {onNotifications ? (
        <Pressable onPress={onNotifications} style={styles.bell} accessibilityRole="button" accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
          <Bell size={22} color={colors.white} />
          {unread > 0 ? <View style={styles.dot}><Text style={styles.dotText}>{unread > 99 ? '99+' : unread}</Text></View> : null}
        </Pressable>
      ) : null}
    </View>
  );
}

/** Bottom sheet for filters and contextual actions. */
export function BottomSheet({ visible, title, onClose, children }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
        <View style={styles.grip} />
        {title ? <Text style={[type.sectionTitle, { marginBottom: spacing.md }]} accessibilityRole="header">{title}</Text> : null}
        {children}
      </View>
    </Modal>
  );
}

/** Confirmation for destructive or irreversible actions (native dialog). */
export function confirmAction({ title, message, confirmLabel = 'Confirm', destructive = false, onConfirm }) {
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
  ]);
}

const styles = StyleSheet.create({
  chip: { minHeight: 40, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.lg, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: layout.touch, borderWidth: 1, borderColor: colors.border, borderRadius: radius.input, backgroundColor: colors.surface, paddingLeft: spacing.md, marginBottom: spacing.md },
  searchInput: { flex: 1, ...type.body, fontSize: 15, minHeight: layout.touch },
  clear: { width: layout.touch, height: layout.touch, alignItems: 'center', justifyContent: 'center' },
  welcome: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.primary, paddingHorizontal: layout.screenPadding, paddingBottom: spacing.xxl },
  bell: { width: layout.touch, height: layout.touch, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 6, right: 4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  dotText: { color: colors.white, fontSize: 10, fontWeight: '700' },
  backdrop: { flex: 1, backgroundColor: 'rgba(16,42,80,0.35)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.modal, borderTopRightRadius: radius.modal, paddingHorizontal: layout.screenPadding, paddingTop: spacing.sm },
  grip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: spacing.md },
});
