import type { Backend } from './backend';
import { DEMO_LIKES_YOU, DEMO_PEOPLE } from './demoData';
import { buildDeck, matchId } from './matching';
import type { Match, SwipeAction, UserProfile } from './types';

// In-memory stand-in for Firebase. It follows the same rules as the server: a like back makes a
// match, blocked people disappear both ways. The preview starts fresh on every load.
const profiles = new Map<string, UserProfile>(DEMO_PEOPLE.map((p) => [p.uid, p]));
const swipes = new Map<string, SwipeAction>(); // `${from}_${to}`
const matches = new Map<string, Match>();
const blocks = new Set<string>(); // `${from}_${to}`
const matchListeners = new Map<string, Set<(m: Match[]) => void>>();

const wait = (ms = 150) => new Promise((r) => setTimeout(r, ms));

function matchesOf(uid: string) {
  return [...matches.values()]
    .filter((m) => m.users.includes(uid))
    .sort((a, b) => b.createdAt - a.createdAt);
}

function notify(uid: string) {
  matchListeners.get(uid)?.forEach((cb) => cb(matchesOf(uid)));
}

function liked(from: string, to: string) {
  // Some sample people have already liked every demo user.
  if (DEMO_LIKES_YOU.has(from) && to.startsWith('demo')) return true;
  const a = swipes.get(`${from}_${to}`);
  return a === 'like' || a === 'star';
}

export const demoBackend: Backend = {
  mode: 'demo',
  async getProfile(uid) {
    // Demo users start without a profile, so the preview always goes through profile setup.
    return profiles.get(uid) ?? null;
  },
  async saveProfile(profile) {
    await wait();
    profiles.set(profile.uid, profile);
  },
  async uploadPhoto(_uid, localUri) {
    await wait(300);
    return localUri;
  },
  async loadDeck(me) {
    await wait();
    const exclude = new Set<string>();
    for (const key of swipes.keys())
      if (key.startsWith(`${me.uid}_`)) exclude.add(key.slice(me.uid.length + 1));
    for (const m of matchesOf(me.uid)) m.users.forEach((u) => exclude.add(u));
    for (const key of blocks) {
      const [a, b] = key.split('_');
      if (a === me.uid) exclude.add(b);
      if (b === me.uid) exclude.add(a);
    }
    return buildDeck(me, [...profiles.values()], exclude);
  },
  async swipe(from, to, action) {
    swipes.set(`${from}_${to}`, action);
    if (action !== 'pass' && liked(to, from)) {
      const id = matchId(from, to);
      if (!matches.has(id)) {
        matches.set(id, {
          id,
          users: [from, to].sort() as [string, string],
          createdAt: Date.now(),
        });
        notify(from);
        notify(to);
      }
    }
  },
  onMatches(uid, cb) {
    const set = matchListeners.get(uid) ?? new Set();
    set.add(cb);
    matchListeners.set(uid, set);
    cb(matchesOf(uid));
    return () => set.delete(cb);
  },
  async block(from, to) {
    blocks.add(`${from}_${to}`);
    const id = matchId(from, to);
    if (matches.delete(id)) {
      notify(from);
      notify(to);
    }
  },
  async report() {
    await wait();
  },
  async deleteAccountData(uid) {
    profiles.delete(uid);
    for (const key of [...swipes.keys()]) if (key.includes(uid)) swipes.delete(key);
    for (const [id, m] of [...matches]) if (m.users.includes(uid)) matches.delete(id);
    for (const key of [...blocks]) if (key.includes(uid)) blocks.delete(key);
  },
  async resetDemo(uid) {
    for (const key of [...swipes.keys()]) if (key.startsWith(`${uid}_`)) swipes.delete(key);
  },
};
