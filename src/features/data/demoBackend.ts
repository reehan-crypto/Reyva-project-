import { recordDemoSwipe } from '@/features/billing/demoBilling';
import { DEFAULT_PREFS, type NotificationPrefs } from '@/features/notifications/types';

import type { Backend } from './backend';
import { DEMO_LIKES_YOU, DEMO_PEOPLE } from './demoData';
import { buildDeck, canLike, matchId } from './matching';
import type { ChatMessage, Match, SwipeAction, UserProfile, Verification } from './types';

// In-memory stand-in for Firebase. It follows the same rules as the server: a like back makes a
// match, blocked people disappear both ways. The preview starts fresh on every load.
const profiles = new Map<string, UserProfile>(DEMO_PEOPLE.map((p) => [p.uid, p]));
const swipes = new Map<string, SwipeAction>(); // `${from}_${to}`
const matches = new Map<string, Match>();
const blocks = new Map<string, number>(); // `${from}_${to}` → when
const hidden = new Set<string>(); // `${from}_${to}`: `to` hidden from `from` only
const messages = new Map<string, ChatMessage[]>(); // match id → messages
const matchListeners = new Map<string, Set<(m: Match[]) => void>>();
const notificationPrefs = new Map<string, NotificationPrefs>();
const messageListeners = new Map<string, Set<(m: ChatMessage[]) => void>>();
const verifications = new Map<string, Verification>();
const verificationListeners = new Map<string, Set<(v: Verification | null) => void>>();
/** The preview's pretend review team approves a request after this long. */
const DEMO_REVIEW_MS = 5000;

function setVerification(uid: string, v: Verification) {
  verifications.set(uid, v);
  verificationListeners.get(uid)?.forEach((cb) => cb({ ...v }));
}

/** Sample people answer the first messages, so the preview's chat feels alive. */
const DEMO_REPLIES = [
  'Hey! So nice to match with you 😊',
  'Haha I was hoping you would say that. How is your week going?',
  'I love that! We should grab a coffee in Malé sometime ☕',
];

const wait = (ms = 150) => new Promise((r) => setTimeout(r, ms));

const other = (m: Match, uid: string) => (m.users[0] === uid ? m.users[1] : m.users[0]);

function matchesOf(uid: string) {
  return [...matches.values()]
    .filter((m) => m.users.includes(uid) && !hidden.has(`${uid}_${other(m, uid)}`))
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((m) => ({ ...m, unread: { ...m.unread }, seen: { ...m.seen } }));
}

function notify(uid: string) {
  matchListeners.get(uid)?.forEach((cb) => cb(matchesOf(uid)));
}

function notifyMatch(m: Match) {
  m.users.forEach(notify);
  const list = messages.get(m.id) ?? [];
  messageListeners.get(m.id)?.forEach((cb) => cb([...list]));
}

function endMatch(id: string) {
  const m = matches.get(id);
  if (!m) return;
  matches.delete(id);
  messages.delete(id);
  m.users.forEach(notify);
}

function addMessage(m: Match, from: string, text: string) {
  const at = Date.now();
  const list = messages.get(m.id) ?? [];
  list.push({ id: `${at}-${list.length}`, from, text, at });
  messages.set(m.id, list);
  m.lastMessage = { from, text, at };
  const to = other(m, from);
  m.unread[to] = (m.unread[to] ?? 0) + 1;
  notifyMatch(m);
}

/** A sample person reads the message, then (for the first few) writes back. */
function demoAnswer(m: Match, me: string) {
  const them = other(m, me);
  if (!DEMO_PEOPLE.some((p) => p.uid === them)) return;
  setTimeout(() => {
    if (matches.get(m.id) !== m) return;
    m.seen[them] = Date.now();
    m.unread[them] = 0;
    notifyMatch(m);
    const fromThem = (messages.get(m.id) ?? []).filter((x) => x.from === them).length;
    const reply = DEMO_REPLIES[fromThem];
    if (reply) setTimeout(() => matches.get(m.id) === m && addMessage(m, them, reply), 1800);
  }, 1200);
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
    for (const key of blocks.keys()) {
      const [a, b] = key.split('_');
      if (a === me.uid) exclude.add(b);
      if (b === me.uid) exclude.add(a);
    }
    for (const key of hidden) if (key.startsWith(`${me.uid}_`)) exclude.add(key.split('_')[1]);
    return buildDeck(me, [...profiles.values()], exclude);
  },
  async swipe(from, to, action) {
    // Same as the Firestore rules: a like needs a photo.
    const me = profiles.get(from);
    if (action !== 'pass' && me && !canLike(me)) throw new Error('Add a photo to like people.');
    swipes.set(`${from}_${to}`, action);
    // Today's count, like usage/{uid} on Firebase (Home checks the plan's daily limits).
    recordDemoSwipe(action === 'star');
    if (action !== 'pass' && liked(to, from)) {
      const id = matchId(from, to);
      if (!matches.has(id)) {
        matches.set(id, {
          id,
          users: [from, to].sort() as [string, string],
          createdAt: Date.now(),
          lastMessage: null,
          unread: { [from]: 0, [to]: 0 },
          seen: {},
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
  onMessages(id, cb) {
    const set = messageListeners.get(id) ?? new Set();
    set.add(cb);
    messageListeners.set(id, set);
    cb([...(messages.get(id) ?? [])]);
    return () => set.delete(cb);
  },
  async sendMessage(id, from, text) {
    const m = matches.get(id);
    if (!m || !m.users.includes(from)) throw new Error('This chat has ended.');
    addMessage(m, from, text);
    demoAnswer(m, from);
  },
  async markRead(id, uid) {
    const m = matches.get(id);
    if (!m) return;
    m.unread[uid] = 0;
    m.seen[uid] = Date.now();
    notify(uid);
  },
  async unmatch(id) {
    endMatch(id);
  },
  async hide(from, to) {
    hidden.add(`${from}_${to}`);
    notify(from);
  },
  async block(from, to) {
    blocks.set(`${from}_${to}`, Date.now());
    endMatch(matchId(from, to));
  },
  async unblock(from, to) {
    blocks.delete(`${from}_${to}`);
  },
  async blocked(uid) {
    return [...blocks]
      .filter(([key]) => key.startsWith(`${uid}_`))
      .sort((a, b) => b[1] - a[1])
      .map(([key]) => key.slice(uid.length + 1));
  },
  async report() {
    await wait();
  },
  onVerification(uid, cb) {
    const set = verificationListeners.get(uid) ?? new Set();
    set.add(cb);
    verificationListeners.set(uid, set);
    const v = verifications.get(uid);
    cb(v ? { ...v } : null);
    return () => set.delete(cb);
  },
  async submitVerification(uid, idType) {
    const me = profiles.get(uid);
    if (!me?.photos.length) throw new Error('Add a profile photo first.');
    if (verifications.get(uid)?.status === 'pending') throw new Error('Already in review.');
    await wait(600);
    setVerification(uid, { status: 'pending', idType, submittedAt: Date.now() });
    // In the preview, the review "team" approves after a few seconds; nothing is uploaded.
    setTimeout(() => {
      const p = profiles.get(uid);
      if (verifications.get(uid)?.status !== 'pending' || !p) return;
      profiles.set(uid, { ...p, verified: true });
      setVerification(uid, { ...verifications.get(uid)!, status: 'approved' });
    }, DEMO_REVIEW_MS);
  },
  async getNotificationPrefs(uid) {
    return notificationPrefs.get(uid) ?? DEFAULT_PREFS;
  },
  async saveNotificationPrefs(uid, prefs) {
    notificationPrefs.set(uid, prefs);
  },
  async savePushToken() {},
  async deleteAccountData(uid) {
    notificationPrefs.delete(uid);
    profiles.delete(uid);
    for (const key of [...swipes.keys()]) if (key.includes(uid)) swipes.delete(key);
    for (const [id, m] of [...matches]) if (m.users.includes(uid)) endMatch(id);
    for (const key of [...blocks.keys()]) if (key.includes(uid)) blocks.delete(key);
    for (const key of [...hidden]) if (key.includes(uid)) hidden.delete(key);
  },
  async resetDemo(uid) {
    for (const key of [...swipes.keys()]) if (key.startsWith(`${uid}_`)) swipes.delete(key);
  },
};
