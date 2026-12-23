import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, type } from '../../theme';

/**
 * Single-series column chart drawn with Views (no chart library). One hue (the accent), so no
 * legend is needed; thin columns with rounded tops anchored to the baseline, a recessive
 * baseline, and the first/last labels only. Tapping a column shows its exact value (the touch
 * equivalent of a hover tooltip); the latest column is selected by default.
 */
export function ColumnChart({ data, format = String, height = 120, accessibilityLabel }) {
  const [sel, setSel] = useState(data.length - 1);
  const max = Math.max(...data.map((d) => d.value || 0), 0);
  const cur = data[sel] ?? data[data.length - 1];
  if (!data.length) return null;
  return (
    <View accessibilityLabel={accessibilityLabel}>
      <View style={styles.readout} accessibilityLiveRegion="polite">
        <Text style={type.bodySmall}>{cur?.label}</Text>
        <Text style={[type.sectionTitle, type.numeric]}>{cur?.value === null || cur?.value === undefined ? '—' : format(cur.value)}</Text>
      </View>
      <View style={[styles.plot, { height }]}>
        {data.map((d, i) => {
          const h = max > 0 && d.value ? Math.max(2, (d.value / max) * height) : 0;
          const on = i === sel;
          return (
            <Pressable
              key={d.key}
              onPress={() => setSel(i)}
              style={styles.hit}
              accessibilityRole="button"
              accessibilityLabel={`${d.label}: ${d.value === null || d.value === undefined ? 'no data' : format(d.value)}`}
              accessibilityState={{ selected: on }}
            >
              <View style={[styles.col, { height: h, backgroundColor: on ? colors.primary : colors.accent, opacity: on ? 1 : 0.75 }]} />
            </Pressable>
          );
        })}
      </View>
      <View style={styles.axis}>
        <Text style={type.caption}>{data[0].short || data[0].label}</Text>
        <Text style={type.caption}>{data[data.length - 1].short || data[data.length - 1].label}</Text>
      </View>
    </View>
  );
}

/**
 * Horizontal bars for a ranked or ordered breakdown (by class, by role). Every row carries its
 * label and exact value as text, so the chart doubles as its own table.
 */
export function BarList({ rows, format = String, tone = colors.accent }) {
  const max = Math.max(...rows.map((r) => r.value || 0), 0);
  return (
    <View>
      {rows.map((r) => (
        <View key={r.key} style={styles.barRow} accessible accessibilityLabel={`${r.label}: ${format(r.value)}${r.helper ? `, ${r.helper}` : ''}`}>
          <View style={styles.barHead}>
            <Text style={[type.body, { flex: 1 }]} numberOfLines={1}>{r.label}</Text>
            <Text style={[type.cardTitle, type.numeric]}>{format(r.value)}</Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${max > 0 ? Math.max(1, (r.value / max) * 100) : 0}%`, backgroundColor: tone }]} />
          </View>
          {r.helper ? <Text style={[type.caption, { marginTop: 2 }]}>{r.helper}</Text> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  readout: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: spacing.sm },
  plot: { flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1, borderBottomColor: colors.border },
  hit: { flex: 1, height: '100%', justifyContent: 'flex-end', paddingHorizontal: 1 },
  col: { borderTopLeftRadius: 4, borderTopRightRadius: 4, minWidth: 3 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xs },
  barRow: { paddingVertical: spacing.sm },
  barHead: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.md, marginBottom: 6 },
  track: { height: 8, borderRadius: radius.pill, backgroundColor: colors.background, overflow: 'hidden' },
  fill: { height: 8, borderRadius: radius.pill },
});
