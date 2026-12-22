import { Image, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme';

const initialsOf = (name) =>
  String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || '?';

/** Photo when the API supplies one, otherwise initials on a soft blue circle. */
export function ProfileAvatar({ name, uri, size = 44, inverted }) {
  const box = { width: size, height: size, borderRadius: size / 2 };
  if (uri) return <Image source={{ uri }} style={[box, styles.img]} accessibilityIgnoresInvertColors accessible={false} />;
  return (
    <View style={[box, styles.fallback, inverted && styles.inverted]} accessible={false}>
      <Text style={[styles.text, { fontSize: size * 0.38 }, inverted && { color: colors.white }]}>{initialsOf(name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  img: { backgroundColor: colors.primaryLight },
  fallback: { backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  inverted: { backgroundColor: 'rgba(255,255,255,0.18)' },
  text: { color: colors.primary, fontWeight: '700' },
});
