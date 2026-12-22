import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Check, ChevronDown, UserX } from 'lucide-react-native';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../api/client';
import { useQuery } from '../../hooks';
import { BottomSheet, EmptyState, ErrorState, InfoCard, ProfileAvatar, SkeletonLoader } from '../../components/common';
import { colors, layout, radius, spacing, type } from '../../theme';

const FamilyContext = createContext(null);
const CHILD_KEY = 'school-erp:child';

/**
 * Children of the signed-in parent, or the student themself, and the selected child.
 * `sid` is the studentId to send to /portal/* — only parents pass one; for a student the
 * server resolves the student from the session. The parent's last choice is remembered on the
 * device, but only ever used if the server still lists that child.
 */
export function FamilyProvider({ children }) {
  const auth = useAuth();
  const kids = useQuery(
    () => (auth.isParent ? api.get('/portal/children').then((d) => d.children.map((c) => ({ ...c, session: d.session }))) : api.get('/portal/student').then((d) => [{ ...d.student, session: d.session }])),
    [auth.tenant?.schoolId, auth.experience],
  );
  const key = auth.user && auth.tenant ? `${CHILD_KEY}:${auth.user.id}:${auth.tenant.schoolId}` : null;
  const [selected, setSelected] = useState(null);
  const [stored, setStored] = useState(undefined); // undefined = not read yet

  useEffect(() => {
    if (!key || !auth.isParent) return setStored(null);
    AsyncStorage.getItem(key).then((v) => setStored(v), () => setStored(null));
  }, [key, auth.isParent]);

  useEffect(() => {
    const list = kids.data;
    if (!list?.length || stored === undefined || list.some((k) => String(k.studentId) === String(selected))) return;
    const remembered = list.find((k) => String(k.studentId) === stored);
    setSelected((remembered || list[0]).studentId);
  }, [kids.data, selected, stored]);

  const choose = useCallback(
    (id) => {
      setSelected(id);
      if (key && auth.isParent) AsyncStorage.setItem(key, String(id)).catch(() => {});
    },
    [key, auth.isParent],
  );

  const value = useMemo(
    () => ({ kids, studentId: selected, setStudentId: choose, child: kids.data?.find((k) => String(k.studentId) === String(selected)), sid: auth.isParent ? selected : undefined }),
    [kids, selected, choose, auth.isParent],
  );
  return <FamilyContext.Provider value={value}>{children}</FamilyContext.Provider>;
}

export const useFamily = () => useContext(FamilyContext);

const classOf = (k) => k.currentEnrollment?.displayName || 'Not enrolled this session';

/** Bottom sheet listing every linked child; the active one is ticked. */
function ChildSheet({ visible, onClose }) {
  const f = useFamily();
  return (
    <BottomSheet visible={visible} title="Choose a child" onClose={onClose}>
      {(f.kids.data || []).map((k) => {
        const on = String(k.studentId) === String(f.studentId);
        return (
          <Pressable
            key={String(k.studentId)}
            onPress={() => {
              f.setStudentId(k.studentId);
              onClose();
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${k.name}, ${classOf(k)}`}
            style={({ pressed }) => [styles.option, on && styles.optionOn, pressed && { backgroundColor: colors.background }]}
          >
            <ProfileAvatar name={k.name} uri={k.photoUrl} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={type.cardTitle}>{k.name}</Text>
              <Text style={type.bodySmall}>{classOf(k)}</Text>
            </View>
            {on ? <Check size={20} color={colors.accent} /> : null}
          </Pressable>
        );
      })}
    </BottomSheet>
  );
}

/**
 * Child switcher. `card` is the large home-screen version (avatar, class, roll number);
 * otherwise a compact bar at the top of child-specific screens. With one child the bar is
 * hidden and the card has no switch action.
 */
export function ChildSwitcher({ card, style }) {
  const f = useFamily();
  const [open, setOpen] = useState(false);
  const list = f.kids.data || [];
  const k = f.child;
  if (!k) return null;
  const many = list.length > 1;
  if (!card) {
    if (!many) return null;
    return (
      <>
        <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`Showing ${k.name}. Change child`} style={({ pressed }) => [styles.bar, pressed && { backgroundColor: colors.background }, style]}>
          <ProfileAvatar name={k.name} uri={k.photoUrl} size={28} />
          <Text style={[type.cardTitle, { flex: 1 }]} numberOfLines={1}>{k.name}<Text style={type.bodySmall}>  {k.currentEnrollment?.displayName || ''}</Text></Text>
          <ChevronDown size={18} color={colors.textSecondary} />
        </Pressable>
        <ChildSheet visible={open} onClose={() => setOpen(false)} />
      </>
    );
  }
  const enr = k.currentEnrollment;
  return (
    <>
      <InfoCard style={[styles.card, style]} onPress={many ? () => setOpen(true) : undefined} accessibilityLabel={`${k.name}, ${classOf(k)}${many ? '. Change child' : ''}`}>
        <View style={styles.cardRow}>
          <ProfileAvatar name={k.name} uri={k.photoUrl} size={56} />
          <View style={{ flex: 1 }}>
            <Text style={type.sectionTitle} numberOfLines={1}>{k.name}</Text>
            <Text style={type.bodySmall}>{classOf(k)}</Text>
          </View>
          {many ? (
            <View style={styles.switch}>
              <Text style={[type.button, { color: colors.accent }]}>Switch</Text>
              <ChevronDown size={16} color={colors.accent} />
            </View>
          ) : null}
        </View>
        <View style={styles.facts}>
          <Fact label="Roll no." value={enr?.rollNo ?? '—'} />
          <Fact label="Admission no." value={k.admissionNo || '—'} />
          <Fact label="Academic year" value={k.session?.name || '—'} />
        </View>
        {enr?.classTeacher ? <Text style={[type.caption, { marginTop: spacing.md }]}>Class teacher: {enr.classTeacher.name}</Text> : null}
      </InfoCard>
      <ChildSheet visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

function Fact({ label, value }) {
  return (
    <View style={{ flex: 1 }} accessible accessibilityLabel={`${label} ${value}`}>
      <Text style={type.caption}>{label}</Text>
      <Text style={[type.cardTitle, type.numeric]} numberOfLines={1}>{String(value)}</Text>
    </View>
  );
}

/**
 * Waits for the child list and handles "no student linked". Renders children only once a
 * child is selected, so screens can rely on `useFamily().studentId`.
 */
export function FamilyGate({ children }) {
  const f = useFamily();
  if (f.kids.loading && !f.kids.data) return <SkeletonLoader lines={4} />;
  if (f.kids.error && !f.kids.data) return <ErrorState error={f.kids.error} onRetry={f.kids.reload} />;
  if (!f.kids.data?.length) return <EmptyState icon={UserX} title="No student linked to your account" message="If this is wrong, please contact the school office to link your child." />;
  if (!f.studentId) return null;
  return children;
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: layout.touch, paddingHorizontal: spacing.md, marginBottom: spacing.md, backgroundColor: colors.surface, borderRadius: radius.input, borderWidth: 1, borderColor: colors.border },
  card: { shadowColor: colors.primaryDark, shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  switch: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: layout.touch },
  facts: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  option: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 64, paddingHorizontal: spacing.md, borderRadius: radius.input, marginBottom: spacing.sm, borderWidth: 1, borderColor: colors.border },
  optionOn: { borderColor: colors.accent, backgroundColor: colors.primaryLight },
});
