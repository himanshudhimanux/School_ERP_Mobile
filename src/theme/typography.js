import { colors } from './colors';

/** DESIGNAPP.md 3.2 type scale. Roboto is the Android system font, so no fontFamily is set. */
export const type = {
  display: { fontSize: 28, fontWeight: '700', color: colors.textPrimary },
  screenTitle: { fontSize: 22, fontWeight: '700', color: colors.textPrimary },
  sectionTitle: { fontSize: 17, fontWeight: '600', color: colors.textPrimary },
  cardTitle: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  body: { fontSize: 14, fontWeight: '400', color: colors.textPrimary, lineHeight: 20 },
  bodySmall: { fontSize: 12, fontWeight: '400', color: colors.textSecondary, lineHeight: 17 },
  button: { fontSize: 14, fontWeight: '600' },
  caption: { fontSize: 11, fontWeight: '500', color: colors.textSecondary },
  /** Amounts, percentages and marks line up in columns. */
  numeric: { fontVariant: ['tabular-nums'] },
};
