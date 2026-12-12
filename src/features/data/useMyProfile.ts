import { useEffect, useState } from 'react';

import { useAuth } from '@/features/auth';

import type { Backend } from './backend';
import type { UserProfile } from './types';

/** The signed-in person's profile (null before profile setup), reloaded when the user changes. */
export function useMyProfile(backend: Backend) {
  const { user } = useAuth();
  const [state, setState] = useState<{
    uid?: string;
    profile: UserProfile | null;
    loading: boolean;
  }>({
    profile: null,
    loading: true,
  });
  useEffect(() => {
    if (!user) return;
    let live = true;
    backend
      .getProfile(user.uid)
      .then((profile) => live && setState({ uid: user.uid, profile, loading: false }))
      .catch(() => live && setState({ uid: user.uid, profile: null, loading: false }));
    return () => {
      live = false;
    };
  }, [backend, user]);
  if (!user) return { profile: null, loading: false };
  if (state.uid !== user.uid) return { profile: null, loading: true };
  return { profile: state.profile, loading: state.loading };
}
