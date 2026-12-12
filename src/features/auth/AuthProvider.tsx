import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { auth } from './service';
import type { AuthUser } from './types';

const TERMS_KEY = 'reyva.termsAccepted';

type AuthState = {
  user: AuthUser | null;
  /** True until the saved session and Terms choice have loaded. */
  loading: boolean;
  termsAccepted: boolean;
  acceptTerms: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [userLoaded, setUserLoaded] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [termsLoaded, setTermsLoaded] = useState(false);

  useEffect(
    () =>
      auth.onUserChanged((u) => {
        setUser(u);
        setUserLoaded(true);
      }),
    [],
  );
  useEffect(() => {
    AsyncStorage.getItem(TERMS_KEY)
      .then((v) => setTermsAccepted(v === 'yes'))
      .catch(() => undefined)
      .finally(() => setTermsLoaded(true));
  }, []);

  const acceptTerms = useCallback(async () => {
    setTermsAccepted(true);
    await AsyncStorage.setItem(TERMS_KEY, 'yes').catch(() => undefined);
  }, []);

  const value = useMemo(
    () => ({ user, loading: !userLoaded || !termsLoaded, termsAccepted, acceptTerms }),
    [user, userLoaded, termsLoaded, termsAccepted, acceptTerms],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
