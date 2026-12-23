import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, clearTokens, refreshSession, saveRefreshToken, setAccessToken, setSessionLostHandler } from '../api/client';
import { unregisterPush } from '../services/push';

const AuthContext = createContext(null);
const ADMIN = ['school_owner', 'school_admin', 'principal'];
const OFFICE = ['accountant', 'staff'];
const ROLE_KEY = 'school-erp:role';

/**
 * The app experiences a membership can open, from the server's roles. Owners, admins and
 * principals get the administrator app; a teacher who is also a parent gets both; other office
 * roles without teaching get the short staff summary.
 */
export function experiencesFor(tenant) {
  const roles = tenant?.roles || [];
  const list = [];
  const admin = roles.some((r) => ADMIN.includes(r));
  if (admin) list.push('admin');
  if (roles.includes('teacher')) list.push('teacher');
  else if (!admin && (roles.some((r) => OFFICE.includes(r)) || (tenant?.customRoles?.length ?? 0) > 0)) list.push('staff');
  if (roles.includes('parent')) list.push('parent');
  if (roles.includes('student')) list.push('student');
  return list;
}

/**
 * Session state. Roles and permissions come from the authenticated API and only shape the UI;
 * the API enforces every rule. The chosen experience is remembered per user and school as a
 * convenience and re-checked against the server's roles every time.
 */
export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null, schools: [], tenant: null });
  const [experience, setExperienceState] = useState({ key: null, value: null, ready: false });

  const apply = useCallback((d) => setState({ status: 'authenticated', user: d.user, schools: d.schools || [], tenant: d.tenant || null }), []);
  const clear = useCallback(() => setState({ status: 'anonymous', user: null, schools: [], tenant: null }), []);

  const restore = useCallback(() => {
    setState((s) => ({ ...s, status: 'loading' }));
    refreshSession()
      .then(apply)
      // Offline at start-up: offer a retry instead of throwing the person back to sign-in.
      .catch((e) => (e.code === 'NETWORK_ERROR' ? setState((s) => ({ ...s, status: 'offline' })) : clear()));
  }, [apply, clear]);

  useEffect(() => {
    setSessionLostHandler(() => clearTokens().finally(clear));
    restore();
  }, [restore, clear]);

  const prefKey = state.user && state.tenant ? `${ROLE_KEY}:${state.user.id}:${state.tenant.schoolId}` : null;
  const available = useMemo(() => experiencesFor(state.tenant), [state.tenant]);

  useEffect(() => {
    if (!prefKey) return setExperienceState({ key: null, value: null, ready: true });
    if (available.length <= 1) return setExperienceState({ key: prefKey, value: available[0] || null, ready: true });
    let live = true;
    setExperienceState({ key: prefKey, value: null, ready: false });
    AsyncStorage.getItem(prefKey)
      .catch(() => null)
      .then((saved) => live && setExperienceState({ key: prefKey, value: available.includes(saved) ? saved : null, ready: true }));
    return () => {
      live = false;
    };
  }, [prefKey, available]);

  const setExperience = useCallback(
    (value) => {
      if (value && !available.includes(value)) return;
      setExperienceState({ key: prefKey, value, ready: true });
      if (prefKey) (value ? AsyncStorage.setItem(prefKey, value) : AsyncStorage.removeItem(prefKey)).catch(() => {});
    },
    [available, prefKey],
  );

  const login = useCallback(
    async (email, password) => {
      const d = await api.post('/auth/login', { email, password, client: 'mobile' });
      setAccessToken(d.accessToken);
      await saveRefreshToken(d.refreshToken);
      apply(d);
      return d;
    },
    [apply],
  );

  const logout = useCallback(async () => {
    // While still signed in: stop push to this phone for this user.
    await unregisterPush().catch(() => {});
    try {
      await api.post('/auth/logout');
    } catch {
      /* already signed out on the server */
    }
    await clearTokens();
    clear();
  }, [clear]);

  const selectSchool = useCallback(async (schoolId) => {
    const d = await api.post('/auth/select-school', { schoolId });
    setAccessToken(d.accessToken);
    setState((s) => ({ ...s, tenant: d.tenant }));
  }, []);

  const value = useMemo(() => {
    const perms = new Set(state.tenant?.permissions || []);
    const roles = state.tenant?.roles || [];
    const exp = experience.key === prefKey ? experience.value : null;
    return {
      ...state,
      login,
      logout,
      restore,
      selectSchool,
      roles,
      experiences: available,
      experience: exp,
      experienceReady: experience.ready && experience.key === prefKey,
      setExperience,
      isParent: exp === 'parent',
      isStudent: exp === 'student',
      isTeacher: exp === 'teacher',
      isStaff: exp === 'teacher' || exp === 'staff',
      can: (...p) => p.every((x) => perms.has(x)),
      canAny: (...p) => p.some((x) => perms.has(x)),
      currency: state.tenant?.school?.currency || 'INR',
    };
  }, [state, login, logout, restore, selectSchool, available, experience, prefKey, setExperience]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
