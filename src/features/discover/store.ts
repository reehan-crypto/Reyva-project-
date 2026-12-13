import { useEffect, useState } from 'react';

import { backend, type UserProfile } from '@/features/data';

import type { DiscoverBackend } from './backend';
import { demoDiscover } from './demoStore';
import type { Activity, Participant, Suggestion } from './types';

// Same switch as the rest of the app's data.
const discover: DiscoverBackend =
  backend.mode === 'firebase'
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('./firebaseDiscover').firebaseDiscover
    : demoDiscover;

/** Subscribes while mounted; re-subscribes when `key` changes. */
function useLive<T>(initial: T, subscribe: (cb: (v: T) => void) => () => void, key: string): T {
  const [state, setState] = useState<{ key: string; value: T }>({ key, value: initial });
  useEffect(() => subscribe((value) => setState({ key, value })), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return state.key === key ? state.value : initial;
}

/** Published activities (live). Undefined while loading. */
export const useActivities = () =>
  useLive<Activity[] | undefined>(undefined, (cb) => discover.onActivities(cb), 'all');

/** One activity (live). Undefined while loading, null when it's gone. */
export const useActivity = (id: string) =>
  useLive<Activity | null | undefined>(
    undefined,
    (cb) => discover.onActivity(id, (a) => cb(a ?? null)),
    id,
  );

/** People going, newest first (live). */
export const useParticipants = (id: string, myUid: string) =>
  useLive<Participant[]>([], (cb) => discover.onParticipants(id, myUid, cb), `${id}/${myUid}`);

export const useJoined = (id: string, uid: string) =>
  useLive(false, (cb) => discover.onJoined(id, uid, cb), `${id}/${uid}`);

export const joinActivity = (id: string, me: UserProfile) => discover.join(id, me);
export const leaveActivity = (id: string, uid: string) => discover.leave(id, uid);
export const sendSuggestion = (uid: string, s: Suggestion) => discover.suggest(uid, s);

/** The current time, refreshed every minute (keeps renders pure). */
export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  return now;
}
