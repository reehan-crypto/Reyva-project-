import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/features/auth';

import type { Backend } from './backend';
import type { UserProfile } from './types';

type ProfileState = {
  /** The signed-in person's profile; null before profile setup. */
  profile: UserProfile | null;
  loading: boolean;
  /** Saves the profile (and birthday during setup) and updates everyone using it. */
  save: (
    profile: UserProfile,
    birthday?: { year: number; month: number; day: number },
  ) => Promise<void>;
  refresh: () => Promise<void>;
};

const ProfileContext = createContext<ProfileState | null>(null);

export function ProfileProvider({
  backend,
  children,
}: {
  backend: Backend;
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const [state, setState] = useState<{ uid?: string; profile: UserProfile | null }>({
    profile: null,
  });

  const refresh = useCallback(async () => {
    if (!user) return;
    const profile = await backend.getProfile(user.uid).catch(() => null);
    setState({ uid: user.uid, profile });
  }, [backend, user]);

  useEffect(() => {
    if (!user) return;
    let live = true;
    backend
      .getProfile(user.uid)
      .catch(() => null)
      .then((profile) => live && setState({ uid: user.uid, profile }));
    return () => {
      live = false;
    };
  }, [backend, user]);

  const save = useCallback<ProfileState['save']>(
    async (profile, birthday) => {
      await backend.saveProfile(profile, birthday);
      setState({ uid: profile.uid, profile });
    },
    [backend],
  );

  const value = useMemo<ProfileState>(() => {
    const current = user && state.uid === user.uid;
    return {
      profile: current ? state.profile : null,
      loading: !!user && !current,
      save,
      refresh,
    };
  }, [user, state, save, refresh]);
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile must be used inside ProfileProvider');
  return ctx;
}
