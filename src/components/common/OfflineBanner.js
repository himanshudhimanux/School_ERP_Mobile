import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { WifiOff } from 'lucide-react-native';
import { colors, spacing, type } from '../../theme';
import { isOnline, subscribeConnectivity } from '../../services/connectivity';

/** Discreet banner shown while the server cannot be reached. Pull down to retry. */
export function OfflineBanner() {
  const [online, setOnline] = useState(isOnline());
  useEffect(() => subscribeConnectivity(setOnline), []);
  if (online) return null;
  return (
    <View style={styles.bar} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <WifiOff size={16} color={colors.warning} />
      <Text style={styles.text}>You’re offline or the school server can’t be reached. Pull down to try again.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.warningBg, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  text: { ...type.bodySmall, color: colors.textPrimary, flex: 1 },
});
