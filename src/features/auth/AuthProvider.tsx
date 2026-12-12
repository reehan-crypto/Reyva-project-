import { createContext, useContext, useEffect, useMemo, useState } from 'react';

import { auth } from './service';
import type { AuthUser } from './types';

type AuthState = {
  user: AuthUser | null;
  /** True until the saved session has loaded. */
  loading: boolean;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(
    () =>
      auth.onUserChanged((u) => {
        setUser(u);
        setLoaded(true);
      }),
    [],
  );

  const value = useMemo(() => ({ user, loading: !loaded }), [user, loaded]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
