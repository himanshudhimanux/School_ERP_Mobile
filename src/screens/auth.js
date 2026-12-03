import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { api } from '../api/client';
import { useMutation } from '../hooks';
import { Button, Card, Field, H1, Muted, Row, Screen, styles as ui } from '../components/ui';
import { colors, space } from '../theme';

function Brand({ subtitle }) {
  return (
    <View style={{ alignItems: 'center', marginTop: space.xl, marginBottom: space.xl }}>
      <View style={{ width: 56, height: 56, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: space.md }}>
        <Text style={{ color: '#fff', fontSize: 26, fontWeight: '800' }}>S</Text>
      </View>
      <H1>School ERP</H1>
      <Muted style={{ textAlign: 'center' }}>{subtitle}</Muted>
    </View>
  );
}

export function LoginScreen({ navigation }) {
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const m = useMutation(() => auth.login(email.trim(), password));
  const msg = m.error && (m.error.code === 'INVALID_CREDENTIALS' ? 'Incorrect email or password.' : m.error.code === 'ACCOUNT_LOCKED' ? 'Too many attempts. Try again in 15 minutes.' : m.error.message);
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <Brand subtitle="Fees, attendance and results for parents, students and teachers" />
        <Card>
          {msg ? <Text style={[ui.error, { fontSize: 14, marginBottom: space.md }]} accessibilityLiveRegion="polite">{msg}</Text> : null}
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="username" />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" textContentType="password" onSubmitEditing={() => m.mutate().catch(() => {})} />
          <Button title="Sign in" onPress={() => m.mutate().catch(() => {})} loading={m.pending} disabled={!email || !password} />
          <Pressable onPress={() => navigation.navigate('ForgotPassword')} style={{ marginTop: space.lg, alignItems: 'center' }} accessibilityRole="link">
            <Text style={{ color: colors.primary, fontWeight: '600' }}>Forgot password?</Text>
          </Pressable>
        </Card>
      </Screen>
    </KeyboardAvoidingView>
  );
}

export function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const m = useMutation(() => api.post('/auth/forgot-password', { email: email.trim() }));
  return (
    <Screen>
      <Brand subtitle="We’ll email you a link to choose a new password" />
      <Card>
        {done ? (
          <Text style={ui.body}>If an account exists for {email}, a reset link has been sent. Open it on this phone or a computer. The link is valid for one hour.</Text>
        ) : (
          <>
            {m.error ? <Text style={ui.error}>{m.error.message}</Text> : null}
            <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
            <Button title="Send reset link" loading={m.pending} disabled={!email} onPress={() => m.mutate().then(() => setDone(true)).catch(() => {})} />
          </>
        )}
      </Card>
    </Screen>
  );
}

export function SelectSchoolScreen() {
  const auth = useAuth();
  const m = useMutation((id) => auth.selectSchool(id));
  return (
    <Screen>
      <Brand subtitle="Your account belongs to more than one school" />
      <Card title="Choose a school">
        {m.error ? <Text style={ui.error}>{m.error.message}</Text> : null}
        {auth.schools.length === 0 ? <Muted>Your account is not linked to a school yet. Please contact your school.</Muted> : null}
        {auth.schools.map((s) => <Row key={s.schoolId} title={s.name} subtitle={s.roles.join(', ')} onPress={() => m.mutate(s.schoolId).catch(() => {})} right={<Text style={{ color: colors.primary }}>Open</Text>} />)}
      </Card>
      <Button title="Sign out" variant="ghost" onPress={auth.logout} />
    </Screen>
  );
}
