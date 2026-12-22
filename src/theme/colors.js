/** DESIGNAPP.md 3.1 colour tokens. Screens use these names only; never hardcode colours. */
export const colors = {
  primary: '#173B70',
  primaryDark: '#102A50',
  primaryLight: '#EAF1FC',
  accent: '#3978E8',
  background: '#F5F7FB',
  surface: '#FFFFFF',
  textPrimary: '#172033',
  textSecondary: '#667085',
  textMuted: '#98A2B3',
  border: '#E4E9F1',
  success: '#16A078',
  successBg: '#E8F7F1',
  warning: '#D98B16',
  warningBg: '#FFF5E5',
  danger: '#D64545',
  dangerBg: '#FDECEC',
  info: '#2878B9',
  infoBg: '#EAF4FC',
  white: '#FFFFFF',
};

/** Semantic pairs for status chips and stat tiles (foreground on its soft background). */
export const tones = {
  success: { fg: colors.success, bg: colors.successBg },
  warning: { fg: colors.warning, bg: colors.warningBg },
  danger: { fg: colors.danger, bg: colors.dangerBg },
  info: { fg: colors.info, bg: colors.infoBg },
  primary: { fg: colors.accent, bg: colors.primaryLight },
  neutral: { fg: colors.textSecondary, bg: colors.background },
};
