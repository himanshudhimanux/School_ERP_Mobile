import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { KeyRound, LogOut, Repeat, School, Bell, Info, Mail } from 'lucide-react-native';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../api/client';
import { useMutation } from '../../hooks';
import { AppButton, AppScreen, AppTextInput, IconTile, InfoCard, ListRow, ProfileAvatar, SectionHeader, confirmAction } from '../../components/common';
import { colors, spacing, type } from '../../theme';
import { ROLE_INFO } from '../auth/AuthScreens';
import { titleCase } from '../../utils/format';
import pkg from '../../../package.json';

/**
 * Profile and settings, shared by every role. `links` adds role-specific shortcuts
 * ([{ label, icon, route }]) for destinations that are not bottom tabs.
 */
export function ProfileScreen({ navigation, links = [] }) {
  const auth = useAuth();
  const otherSchools = auth.schools.filter((s) => s.schoolId !== auth.tenant?.schoolId);
  const switchSchool = useMutation((id) => auth.selectSchool(id));
  const role = ROLE_INFO[auth.experience];
  const signOut = () => confirmAction({ title: 'Sign out?', message: 'You will need to sign in again on this phone.', confirmLabel: 'Sign out', destructive: true, onConfirm: auth.logout });
  return (
    <AppScreen>
      <InfoCard style={styles.hero}>
        <ProfileAvatar name={auth.user?.name} size={64} />
        <View style={{ flex: 1 }}>
          <Text style={type.sectionTitle} numberOfLines={2}>{auth.user?.name}</Text>
          <Text style={type.bodySmall}>{role?.title || titleCase(auth.roles[0])} · {auth.tenant?.school?.name}</Text>
        </View>
      </InfoCard>

      {links.length > 0 && (
        <>
          <SectionHeader title="More" />
          <InfoCard padded={false} style={styles.list}>
            {links.map((l, i) => <ListRow key={l.route} title={l.label} leading={<IconTile icon={l.icon} />} onPress={() => navigation.navigate(l.route)} last={i === links.length - 1} />)}
          </InfoCard>
        </>
      )}

      <SectionHeader title="Account" />
      <InfoCard padded={false} style={styles.list}>
        <ListRow title="Email" subtitle={auth.user?.email} leading={<IconTile icon={Mail} tone="neutral" />} />
        <ListRow title="Notifications" leading={<IconTile icon={Bell} />} onPress={() => navigation.navigate('Notifications')} />
        <ListRow title="Change password" leading={<IconTile icon={KeyRound} />} onPress={() => navigation.navigate('ChangePassword')} last={auth.experiences.length < 2 && !otherSchools.length} />
        {auth.experiences.length > 1 && (
          <ListRow title="Switch role" subtitle={`Now: ${role?.title}`} leading={<IconTile icon={Repeat} />} onPress={() => auth.setExperience(null)} last={!otherSchools.length} />
        )}
        {otherSchools.map((s, i) => (
          <ListRow key={s.schoolId} title={`Switch to ${s.name}`} leading={<IconTile icon={School} />} onPress={() => switchSchool.mutate(s.schoolId).catch((e) => Alert.alert('Could not switch school', e.message))} last={i === otherSchools.length - 1} />
        ))}
      </InfoCard>

      <SectionHeader title="About" />
      <InfoCard padded={false} style={styles.list}>
        <ListRow title="App version" leading={<IconTile icon={Info} tone="neutral" />} trailing={<Text style={type.bodySmall}>{pkg.version}</Text>} last />
      </InfoCard>

      <AppButton title="Sign out" variant="secondary" icon={LogOut} onPress={signOut} style={{ marginTop: spacing.lg, borderColor: colors.danger }} />
    </AppScreen>
  );
}

export function ChangePasswordScreen({ navigation }) {
  const [f, setF] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const m = useMutation(() => api.post('/auth/change-password', { currentPassword: f.currentPassword, newPassword: f.newPassword }));
  const fe = m.error?.fieldErrors?.() || {};
  const mismatch = f.confirm && f.confirm !== f.newPassword ? 'Passwords do not match' : null;
  const weak = f.newPassword && !(f.newPassword.length >= 8 && /[A-Za-z]/.test(f.newPassword) && /\d/.test(f.newPassword)) ? 'At least 8 characters with a letter and a number' : null;
  const general = m.error && !Object.keys(fe).length ? (m.error.code === 'INVALID_CURRENT_PASSWORD' ? 'Your current password is incorrect.' : m.error.message) : null;
  return (
    <AppScreen>
      <InfoCard>
        {general ? <Text style={[type.body, { color: colors.danger, marginBottom: spacing.md }]} accessibilityRole="alert">{general}</Text> : null}
        <AppTextInput label="Current password" password value={f.currentPassword} onChangeText={(v) => setF({ ...f, currentPassword: v })} error={fe.currentPassword} autoComplete="password" />
        <AppTextInput label="New password" password value={f.newPassword} onChangeText={(v) => setF({ ...f, newPassword: v })} error={fe.newPassword || weak} helper="At least 8 characters with a letter and a number" autoComplete="password-new" />
        <AppTextInput label="Confirm new password" password value={f.confirm} onChangeText={(v) => setF({ ...f, confirm: v })} error={mismatch} autoComplete="password-new" />
        <AppButton
          title="Change password"
          loading={m.pending}
          disabled={!f.currentPassword || !f.newPassword || Boolean(mismatch) || Boolean(weak) || f.confirm !== f.newPassword}
          onPress={() => m.mutate().then(() => Alert.alert('Password changed', 'Your other devices have been signed out.', [{ text: 'OK', onPress: () => navigation.goBack() }])).catch(() => {})}
        />
      </InfoCard>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  list: { paddingHorizontal: spacing.lg },
});
