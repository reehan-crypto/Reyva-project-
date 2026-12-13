import {
  collection,
  doc,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  where,
} from '@react-native-firebase/firestore';
import { getFunctions, httpsCallable } from '@react-native-firebase/functions';

import { connectEmulatorsIfSet } from '@/features/data/emulator';

import type { DiscoverBackend } from './backend';
import type { Activity, Participant } from './types';

connectEmulatorsIfSet();

const db = () => getFirestore();
const call = (name: string) => httpsCallable(getFunctions(), name);

function toActivity(id: string, d: Record<string, unknown>): Activity {
  const images = (d.images ?? []) as { full: string; thumb: string }[];
  return {
    id,
    title: d.title as string,
    description: (d.description as string) ?? '',
    category: d.category as Activity['category'],
    location: d.location as Activity['location'],
    startsAt: d.startsAt as number,
    endsAt: d.endsAt as number,
    joinBy: d.joinBy as number,
    capacity: (d.capacity as number | null) ?? null,
    organiser: d.organiser as Activity['organiser'],
    images: images.map((i) => ({ full: i.full, thumb: i.thumb })),
    featured: d.featured === true,
    participantCount: (d.participantCount as number) ?? 0,
  };
}

/** The server's message ("This activity is full.") when there is one. */
async function run(name: string, data: unknown) {
  try {
    await call(name)(data);
  } catch (e) {
    const message = (e as { message?: string }).message;
    const code = (e as { code?: string }).code ?? '';
    throw new Error(
      message && !/internal|unavailable|deadline/.test(code)
        ? message
        : "Couldn't reach Reyva. Check your connection and try again.",
    );
  }
}

/** Firebase: activities in Firestore; joining, leaving and suggestions through functions. */
export const firebaseDiscover: DiscoverBackend = {
  onActivities(cb) {
    const q = query(
      collection(db(), 'activities'),
      where('status', '==', 'published'),
      where('endsAt', '>', Date.now()),
    );
    return onSnapshot(q, (snap) => cb(snap.docs.map((d) => toActivity(d.id, d.data()))));
  },

  onActivity(id, cb) {
    return onSnapshot(
      doc(db(), 'activities', id),
      (snap) => cb(snap.exists() ? toActivity(snap.id, snap.data()!) : undefined),
      // Unpublished (members can't read drafts) or removed.
      () => cb(undefined),
    );
  },

  onParticipants(id, myUid, cb) {
    let people: Participant[] = [];
    let hidden = new Set<string>();
    const emit = () => cb(people.filter((p) => !hidden.has(p.uid)));
    const stopPeople = onSnapshot(
      query(collection(db(), 'activities', id, 'participants'), orderBy('joinedAt', 'desc')),
      (snap) => {
        people = snap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<Participant, 'uid'>) }));
        emit();
      },
      () => cb([]),
    );
    // People I hid or blocked, and people who blocked me, stay out of the list.
    const stopHidden = onSnapshot(collection(db(), 'users', myUid, 'hidden'), (snap) => {
      hidden = new Set(snap.docs.map((d) => d.id));
      emit();
    });
    return () => {
      stopPeople();
      stopHidden();
    };
  },

  onJoined(id, uid, cb) {
    return onSnapshot(
      doc(db(), 'activities', id, 'participants', uid),
      (snap) => cb(snap.exists()),
      () => cb(false),
    );
  },

  join: (id) => run('joinActivity', { id }),
  leave: (id) => run('leaveActivity', { id }),
  suggest: (_uid, s) => run('suggestActivity', s),
};
