import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GraduationCap, Users, BookOpen, Briefcase, LayoutDashboard, ChevronRight, School, MailCheck, WifiOff } from 'lucide-react-native';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../api/client';
import { useMutation } from '../../hooks';
import { AppButton, AppTextInput, InfoCard, IconTile, TextButton, OfflineBanner } from '../../components/common';
import { colors, layout, radius, spacing, type } from '../../theme';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Brand({ title, subtitle }) {
  return (
    <View style={styles.brand}>
      <View style={styles.logo} accessible={false}>
        <GraduationCap size={34} color={colors.white} />
      </View>
      <Text style={[type.display, styles.center]} accessibilityRole="header">{title}</Text>
      {subtitle ? <Text style={[type.body, styles.center, { color: colors.textSecondary, marginTop: spacing.xs }]}>{subtitle}</Text> : null}
    </View>
  );
}

/** Scrollable, keyboard-aware wrapper for the signed-out screens. */
function AuthLayout({ children }) {
  return (
    <SafeAreaView style={styles.root}>
      <OfflineBanner />
      <KeyboardAvoidingView style={styles.root} behavior="height">
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Plain-language sign-in errors; never says whether an account exists. */
function signInMessage(e) {
  if (!e) return null;
  if (e.code === 'INVALID_CREDENTIALS') return 'The email or password is incorrect.';
  if (e.code === 'ACCOUNT_LOCKED') return 'Too many failed attempts. Your account is locked for a few minutes; try again later.';
  if (e.code === 'ACCOUNT_DISABLED') return 'This account is inactive. Please contact your school.';
  if (e.status === 429) return 'Too many sign-in attempts. Please wait a moment and try again.';
  if (e.code === 'NETWORK_ERROR') return 'We couldn’t reach the school server. Check your connection and try again.';
  if (e.code === 'VALIDATION_ERROR') return 'Enter a valid email address and your password.';
  return 'Sign-in failed. Please try again.';
}

export function SignInScreen({ navigation }) {
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const passwordRef = useRef(null);
  const m = useMutation(() => auth.login(email.trim(), password));
  const emailError = touched && email && !EMAIL.test(email.trim()) ? 'Enter a valid email address' : null;
  const submit = () => {
    setTouched(true);
    if (!EMAIL.test(email.trim()) || !password) return;
    m.mutate().catch(() => {});
  };
  const msg = signInMessage(m.error);
  return (
    <AuthLayout>
      <Brand title="Welcome back" subtitle="Sign in to continue to your school account." />
      <InfoCard style={styles.formCard}>
        {msg ? <View style={styles.alert} accessibilityRole="alert" accessibilityLiveRegion="polite"><Text style={[type.body, { color: colors.danger }]}>{msg}</Text></View> : null}
        <AppTextInput
          label="Email"
          value={email}
          onChangeText={setEmail}
          onBlur={() => setTouched(true)}
          error={emailError}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="username"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          placeholder="you@example.com"
        />
        <AppTextInput ref={passwordRef} label="Password" value={password} onChangeText={setPassword} password autoComplete="password" textContentType="password" returnKeyType="go" onSubmitEditing={submit} error={touched && !password ? 'Enter your password' : null} />
        <AppButton title="Sign in" onPress={submit} loading={m.pending} disabled={!email || !password} />
        <TextButton title="Forgot password?" onPress={() => navigation.navigate('ForgotPassword')} style={{ marginTop: spacing.sm }} />
      </InfoCard>
    </AuthLayout>
  );
}

export function ForgotPasswordScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const m = useMutation(() => api.post('/auth/forgot-password', { email: email.trim() }));
  const valid = EMAIL.test(email.trim());
  return (
    <AuthLayout>
      {done ? (
        <>
          <Brand title="Check your email" />
          <InfoCard style={styles.formCard}>
            <View style={{ alignItems: 'center', marginBottom: spacing.md }}><IconTile icon={MailCheck} tone="success" size={56} /></View>
            {/* Same message whether or not the account exists. */}
            <Text style={[type.body, styles.center]}>If an account exists for {email.trim()}, we’ve sent a link to reset the password. The link is valid for one hour.</Text>
            <AppButton title="Back to sign in" variant="secondary" onPress={() => navigation.goBack()} style={{ marginTop: spacing.xl }} />
          </InfoCard>
        </>
      ) : (
        <>
          <Brand title="Reset password" subtitle="Enter the email you sign in with. We’ll send you a reset link." />
          <InfoCard style={styles.formCard}>
            {m.error ? <View style={styles.alert} accessibilityRole="alert"><Text style={[type.body, { color: colors.danger }]}>{m.error.code === 'NETWORK_ERROR' ? 'We couldn’t reach the school server. Try again.' : 'We couldn’t send the link. Please try again.'}</Text></View> : null}
            <AppTextInput label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" error={email && !valid ? 'Enter a valid email address' : null} />
            <AppButton title="Send reset link" loading={m.pending} disabled={!valid} onPress={() => m.mutate().then(() => setDone(true)).catch(() => {})} />
            <TextButton title="Back to sign in" onPress={() => navigation.goBack()} style={{ marginTop: spacing.sm }} />
          </InfoCard>
        </>
      )}
    </AuthLayout>
  );
}

/** Start-up could not reach the server: a recoverable screen instead of an endless splash. */
export function StartupOfflineScreen() {
  const auth = useAuth();
  return (
    <AuthLayout>
      <Brand title="School ERP" />
      <InfoCard style={styles.formCard}>
        <View style={{ alignItems: 'center', marginBottom: spacing.md }}><IconTile icon={WifiOff} tone="warning" size={56} /></View>
        <Text style={[type.cardTitle, styles.center]}>Can’t reach the school server</Text>
        <Text style={[type.bodySmall, styles.center, { marginTop: spacing.xs }]}>Check your internet connection, then try again. You are still signed in.</Text>
        <AppButton title="Try again" onPress={auth.restore} style={{ marginTop: spacing.xl }} />
      </InfoCard>
    </AuthLayout>
  );
}

function ChoiceCard({ icon, title, description, onPress, disabled }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={`${title}. ${description}`} style={({ pressed }) => [styles.choice, pressed && { backgroundColor: colors.primaryLight, borderColor: colors.accent }]}>
      <IconTile icon={icon} size={48} />
      <View style={{ flex: 1 }}>
        <Text style={type.cardTitle}>{title}</Text>
        <Text style={[type.bodySmall, { marginTop: 2 }]}>{description}</Text>
      </View>
      <ChevronRight size={20} color={colors.textMuted} />
    </Pressable>
  );
}

export function SelectSchoolScreen() {
  const auth = useAuth();
  const m = useMutation((id) => auth.selectSchool(id));
  return (
    <AuthLayout>
      <Brand title="Choose a school" subtitle="Your account belongs to more than one school." />
      {m.error ? <View style={styles.alert} accessibilityRole="alert"><Text style={[type.body, { color: colors.danger }]}>{m.error.message}</Text></View> : null}
      {auth.schools.length === 0 ? (
        <InfoCard><Text style={type.body}>Your account is not linked to a school yet. Please contact your school office.</Text></InfoCard>
      ) : (
        auth.schools.map((s) => <ChoiceCard key={s.schoolId} icon={School} title={s.name} description={s.code || 'Tap to continue'} disabled={m.pending} onPress={() => m.mutate(s.schoolId).catch(() => {})} />)
      )}
      <TextButton title="Sign out" onPress={auth.logout} style={{ marginTop: spacing.lg }} />
    </AuthLayout>
  );
}

export const ROLE_INFO = {
  admin: { icon: LayoutDashboard, title: 'Administrator', description: 'Dashboard, fees, attendance, students, staff and payroll' },
  teacher: { icon: BookOpen, title: 'Teacher', description: 'Your classes, attendance, homework and timetable' },
  parent: { icon: Users, title: 'Parent', description: 'Your children’s attendance, fees, results and notices' },
  student: { icon: GraduationCap, title: 'Student', description: 'Your timetable, homework, results and attendance' },
  staff: { icon: Briefcase, title: 'School staff', description: 'Notices and notifications. Office work is on the web app.' },
};

/** Shown only when the server returns more than one role for this school. */
export function SelectRoleScreen() {
  const auth = useAuth();
  return (
    <AuthLayout>
      <Brand title="Continue as" subtitle={auth.tenant?.school?.name} />
      {auth.experiences.map((r) => <ChoiceCard key={r} {...ROLE_INFO[r]} onPress={() => auth.setExperience(r)} />)}
      <Text style={[type.bodySmall, styles.center, { marginTop: spacing.md }]}>You can switch later from your profile.</Text>
      <TextButton title="Sign out" onPress={auth.logout} style={{ marginTop: spacing.md }} />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1, padding: layout.screenPadding, paddingBottom: spacing.huge, justifyContent: 'center' },
  brand: { alignItems: 'center', marginBottom: spacing.xxl, marginTop: spacing.xl },
  logo: { width: 68, height: 68, borderRadius: 20, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
  center: { textAlign: 'center' },
  formCard: { padding: spacing.xl },
  alert: { backgroundColor: colors.dangerBg, borderRadius: radius.input, padding: spacing.md, marginBottom: spacing.lg },
  choice: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, padding: spacing.lg, marginBottom: spacing.md, minHeight: 72 },
});
