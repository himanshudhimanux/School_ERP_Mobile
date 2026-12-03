import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, clearTokens, refreshSession, saveRefreshToken, setAccessToken, setSessionLostHandler } from '../api/client';

const AuthContext = createContext(null);
const STAFF = ['school_owner', 'school_admin', 'principal', 'accountant', 'teacher', 'staff'];

/** Session state; permissions only shape the UI, the API enforces them. */
export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null, schools: [], tenant: null });

  const apply = useCallback((d) => setState({ status: 'authenticated', user: d.user, schools: d.schools || [], tenant: d.tenant || null }), []);
  const clear = useCallback(() => setState({ status: 'anonymous', user: null, schools: [], tenant: null }), []);

  useEffect(() => {
    setSessionLostHandler(() => clearTokens().finally(clear));
    refreshSession().then(apply).catch(clear);
  }, [apply, clear]);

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
    return {
      ...state,
      login,
      logout,
      selectSchool,
      roles,
      isParent: roles.includes('parent'),
      isStudent: roles.includes('student'),
      isTeacher: roles.includes('teacher'),
      isStaff: roles.some((r) => STAFF.includes(r)) || (state.tenant?.customRoles?.length ?? 0) > 0,
      can: (...p) => p.every((x) => perms.has(x)),
      canAny: (...p) => p.some((x) => perms.has(x)),
      currency: state.tenant?.school?.currency || 'INR',
    };
  }, [state, login, logout, selectSchool]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
