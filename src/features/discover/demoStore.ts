import type { DiscoverBackend } from './backend';
import { demoActivities, demoParticipants } from './demoActivities';
import { joinState } from './rules';
import type { Activity, Participant, Suggestion } from './types';

// Demo store for the web preview: published activities, who joined, and suggestions, in memory.
let activities: Activity[] = demoActivities();
const people = new Map<string, Participant[]>(activities.map((a) => [a.id, demoParticipants(a)]));
// Sample counts are larger than the sample people list: keep the difference when someone joins.
const extra = new Map(
  activities.map((a) => [a.id, a.participantCount - (people.get(a.id)?.length ?? 0)]),
);
const suggestions: (Suggestion & { uid: string; at: number })[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function watch<T>(read: () => T, cb: (v: T) => void) {
  const update = () => cb(read());
  listeners.add(update);
  update();
  return () => void listeners.delete(update);
}

const setCount = (id: string) => {
  activities = activities.map((a) =>
    a.id === id
      ? { ...a, participantCount: (people.get(id)?.length ?? 0) + (extra.get(id) ?? 0) }
      : a,
  );
};

const MESSAGES = {
  full: 'This activity is full.',
  closed: 'Joining for this activity has closed.',
  ended: 'This activity has already started.',
} as const;

export const demoDiscover: DiscoverBackend = {
  onActivities: (cb) => watch(() => activities, cb),
  onActivity: (id, cb) => watch(() => activities.find((a) => a.id === id), cb),
  onParticipants: (id, _myUid, cb) =>
    watch(() => [...(people.get(id) ?? [])].sort((a, b) => b.joinedAt - a.joinedAt), cb),
  onJoined: (id, uid, cb) => watch(() => !!people.get(id)?.some((p) => p.uid === uid), cb),

  async join(id, me) {
    await wait(400);
    const a = activities.find((x) => x.id === id);
    if (!a) throw new Error('This activity is no longer available.');
    if (!me.photos.length) throw new Error('Add a profile photo to join activities.');
    const list = people.get(id) ?? [];
    if (list.some((p) => p.uid === me.uid)) return;
    const state = joinState(a, false, Date.now());
    if (state.kind !== 'open') throw new Error(MESSAGES[state.kind as keyof typeof MESSAGES]);
    list.push({
      uid: me.uid,
      name: me.name.split(' ')[0],
      age: me.age,
      photo: me.photos[0],
      verified: me.verified,
      joinedAt: Date.now(),
    });
    people.set(id, list);
    setCount(id);
    emit();
  },

  async leave(id, uid) {
    await wait(300);
    people.set(
      id,
      (people.get(id) ?? []).filter((p) => p.uid !== uid),
    );
    setCount(id);
    emit();
  },

  async suggest(uid, s) {
    await wait(500);
    suggestions.push({ ...s, uid, at: Date.now() });
  },
};
