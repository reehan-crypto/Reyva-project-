import type { UserProfile } from '@/features/data';

import type { Activity, Participant, Suggestion } from './types';

/**
 * Discover data. Two implementations, like the rest of the app: Firebase on phones built with
 * the Firebase config, and an in-memory demo for the web preview.
 */
export interface DiscoverBackend {
  /** Published activities that haven't ended (live). */
  onActivities(cb: (list: Activity[]) => void): () => void;
  /** One activity (live), or undefined once it is removed or unpublished. */
  onActivity(id: string, cb: (a: Activity | undefined) => void): () => void;
  /** People going, newest first, minus people `myUid` hid or blocked (live). */
  onParticipants(id: string, myUid: string, cb: (list: Participant[]) => void): () => void;
  onJoined(id: string, uid: string, cb: (joined: boolean) => void): () => void;
  /** Throws an Error with a message for the person (full, closed, …). */
  join(id: string, me: UserProfile): Promise<void>;
  leave(id: string, uid: string): Promise<void>;
  suggest(uid: string, s: Suggestion): Promise<void>;
}
