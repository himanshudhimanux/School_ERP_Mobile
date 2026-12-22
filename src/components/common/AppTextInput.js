import { forwardRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { colors, layout, radius, spacing, type } from '../../theme';

/**
 * Labelled input with helper and validation text. `password` adds a show/hide toggle.
 * The error is announced to screen readers.
 */
export const AppTextInput = forwardRef(function AppTextInput({ label, helper, error, password, style, multiline, ...props }, ref) {
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.wrap, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.box, multiline && styles.multiline, focused && styles.focused, error && styles.invalid]}>
        <TextInput
          ref={ref}
          style={[styles.input, multiline && { textAlignVertical: 'top', paddingTop: spacing.md }]}
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={label}
          secureTextEntry={password && hidden}
          multiline={multiline}
          onFocus={(e) => { setFocused(true); props.onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); props.onBlur?.(e); }}
          {...props}
        />
        {password ? (
          <Pressable onPress={() => setHidden(!hidden)} hitSlop={8} style={styles.eye} accessibilityRole="button" accessibilityLabel={hidden ? 'Show password' : 'Hide password'}>
            {hidden ? <Eye size={20} color={colors.textSecondary} /> : <EyeOff size={20} color={colors.textSecondary} />}
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : helper ? <Text style={styles.helper}>{helper}</Text> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.lg },
  label: { ...type.bodySmall, fontWeight: '600', color: colors.textPrimary, marginBottom: spacing.xs + 2 },
  box: { minHeight: layout.input, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: radius.input, backgroundColor: colors.surface },
  multiline: { minHeight: 104, alignItems: 'stretch' },
  focused: { borderColor: colors.accent },
  invalid: { borderColor: colors.danger },
  input: { flex: 1, ...type.body, fontSize: 15, paddingHorizontal: spacing.md, minHeight: layout.input },
  eye: { width: layout.touch, height: layout.touch, alignItems: 'center', justifyContent: 'center' },
  error: { ...type.bodySmall, color: colors.danger, marginTop: spacing.xs },
  helper: { ...type.bodySmall, marginTop: spacing.xs },
});
