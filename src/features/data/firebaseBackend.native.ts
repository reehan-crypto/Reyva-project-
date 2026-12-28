import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from '@react-native-firebase/firestore';
import { getFunctions, httpsCallable } from '@react-native-firebase/functions';
import { getDownloadURL, getStorage, putFile, ref } from '@react-native-firebase/storage';

import { nextUsage } from '@/features/billing/plans';
import type { Usage } from '@/features/billing/types';
import { DEFAULT_PREFS, type NotificationPrefs } from '@/features/notifications/types';

import type { Backend } from './backend';
import { connectEmulatorsIfSet } from './emulator';
import { buildDeck, gendersFor, isVisible } from './matching';
import type {
  BoostStatus,
  ChatMessage,
  LikesYou,
  Match,
  QuickMeetPerson,
  UserProfile,
  Verification,
} from './types';

connectEmulatorsIfSet();

const db = () => getFirestore();
const call = async <T>(name: string, data: object = {}) =>
  (await httpsCallable(getFunctions(), name)(data)).data as T;
/** How many candidates one deck load reads before the matching rules sort them. */
const CANDIDATES = 300;
/** Firestore allows at most 30 combinations of `in` and `array-contains-any` values. */
const MAX_DISJUNCTIONS = 30;
/** How many recent messages a chat loads. */
const MESSAGES = 300;

type Timestamp = { toMillis?: () => number } | null | undefined;
const millis = (t: Timestamp) => t?.toMillis?.() ?? Date.now();

function toMatch(id: string, data: Record<string, unknown>): Match {
  const last = data.lastMessage as { from: string; text: string; at: Timestamp } | undefined;
  const seen = (data.seen ?? {}) as Record<string, Timestamp>;
  return {
    id,
    users: data.users as [string, string],
    createdAt: millis(data.createdAt as Timestamp),
    lastMessage: last ? { from: last.from, text: last.text, at: millis(last.at) } : null,
    unread: (data.unread ?? {}) as Record<string, number>,
    seen: Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, millis(v)])),
    ...(typeof data.quickMeet === 'string'
      ? { quickMeet: data.quickMeet as Match['quickMeet'] }
      : null),
  };
}

/** Firebase: Firestore for data, Storage for photos; matches are made by the `onSwipe` function. */
export const firebaseBackend: Backend = {
  mode: 'firebase',

  async getProfile(uid) {
    const snap = await getDoc(doc(db(), 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  },

  async saveProfile(profile, birthday) {
    // `visible` (basics done and a photo) is what Home's query asks for; the rules check it.
    // Merged, so `priority` and `boostUntil` (set by the server) stay as they are. Quick Meet is
    // saved on its own (setQuickMeet), so an older copy here never brings an ended plan back.
    const { priority: _priority, boostUntil: _boost, quickMeet: _qm, ...mine } = profile;
    await setDoc(
      doc(db(), 'users', profile.uid),
      {
        ...mine,
        visible: isVisible(profile),
        // The server sets the tick; the rules only let it stay or be dropped (new first name).
        verified: !!profile.verified,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
    if (birthday) await setDoc(doc(db(), 'users', profile.uid, 'private', 'info'), { birthday });
  },

  async uploadPhoto(uid, localUri) {
    const file = ref(getStorage(), `users/${uid}/photos/${Date.now()}.jpg`);
    await putFile(file, localUri, { contentType: 'image/jpeg' });
    return getDownloadURL(file);
  },

  async loadDeck(me) {
    const genders = gendersFor(me.showMe);
    const filters = [
      where('visible', '==', true),
      where('gender', 'in', genders),
      where('age', '>=', me.ageMin),
      where('age', '<=', me.ageMax),
    ];
    // The nationality preference runs in the query when Firestore allows it; buildDeck checks it
    // again (and checks the other person's preference) either way.
    const pref = me.nationalityPref;
    if (pref.mode === 'only' && pref.nationalities.length * genders.length <= MAX_DISJUNCTIONS) {
      filters.push(where('nationalities', 'array-contains-any', pref.nationalities));
    }
    const [people, swiped, matched, hidden] = await Promise.all([
      getDocs(query(collection(db(), 'users'), ...filters, limit(CANDIDATES))),
      getDocs(query(collection(db(), 'swipes'), where('from', '==', me.uid))),
      getDocs(query(collection(db(), 'matches'), where('users', 'array-contains', me.uid))),
      getDocs(collection(db(), 'users', me.uid, 'hidden')),
    ]);
    const exclude = new Set<string>();
    swiped.forEach((d) => exclude.add(d.data().to as string));
    matched.forEach((d) => (d.data().users as string[]).forEach((u) => exclude.add(u)));
    hidden.forEach((d) => exclude.add(d.id));
    const deck = buildDeck(
      me,
      people.docs.map((d) => d.data() as UserProfile),
      exclude,
    );
    // People who like this person are mixed in on the server (milestone 16), which sends the
    // same people back in the new order without saying who they are. Offline: the usual order.
    const now = Date.now();
    try {
      const { uids } = await call<{ uids: string[] }>('orderDeck', {
        uids: deck.map((p) => p.uid),
        boosted: deck.filter((p) => (p.boostUntil ?? 0) > now).map((p) => p.uid),
      });
      const byUid = new Map(deck.map((p) => [p.uid, p]));
      const ordered = uids.flatMap((u) => byUid.get(u) ?? []);
      return ordered.length === deck.length ? ordered : deck;
    } catch {
      return deck;
    }
  },

  async rewind(_from, to) {
    await call('rewindSwipe', { to });
  },

  async swipe(from, to, action, extras) {
    // The swipe and today's count go together; the rules refuse swipes past the plan's
    // daily limits (billing, milestone 14), notes included (milestone 15).
    const usage = doc(db(), 'usage', from);
    const note = action !== 'pass' ? extras?.note?.trim() : undefined;
    await runTransaction(db(), async (tx) => {
      const current = (await tx.get(usage)).data() as Usage | undefined;
      tx.set(usage, nextUsage(current ?? null, action === 'star', Date.now(), !!note));
      tx.set(doc(db(), 'swipes', `${from}_${to}`), {
        from,
        to,
        action,
        at: serverTimestamp(),
        ...(note ? { note } : null),
        ...(extras?.quickMeet && action !== 'pass' ? { quickMeet: extras.quickMeet } : null),
      });
    });
  },

  // Who likes you, Quick Meet and Boost run on the server: they need other people's likes,
  // which the app can't read (functions/src/features.ts).
  likesYou: () => call<LikesYou>('likesYou'),
  quickMeet: () => call<QuickMeetPerson[]>('quickMeetPeople'),
  async setQuickMeet(me, quickMeet) {
    await setDoc(doc(db(), 'users', me.uid), { quickMeet }, { merge: true });
  },
  startBoost: () => call<BoostStatus>('startBoost'),
  boostStatus: () => call<BoostStatus>('boostStatus'),

  onMatches(uid, cb) {
    // Matches, minus people this person hid or blocked (kept in users/{uid}/hidden).
    let matches: Match[] = [];
    let hidden = new Set<string>();
    let ready = { matches: false, hidden: false };
    const emit = () =>
      ready.matches &&
      ready.hidden &&
      cb(matches.filter((m) => !m.users.some((u) => u !== uid && hidden.has(u))));
    const q = query(
      collection(db(), 'matches'),
      where('users', 'array-contains', uid),
      orderBy('createdAt', 'desc'),
    );
    const stopMatches = onSnapshot(q, (snap) => {
      matches = snap.docs.map((d) => toMatch(d.id, d.data()));
      ready = { ...ready, matches: true };
      emit();
    });
    const stopHidden = onSnapshot(collection(db(), 'users', uid, 'hidden'), (snap) => {
      hidden = new Set(snap.docs.map((d) => d.id));
      ready = { ...ready, hidden: true };
      emit();
    });
    return () => {
      stopMatches();
      stopHidden();
    };
  },

  onMessages(matchId, cb) {
    const q = query(
      collection(db(), 'matches', matchId, 'messages'),
      orderBy('at', 'desc'),
      limit(MESSAGES),
    );
    return onSnapshot(q, (snap) =>
      cb(
        snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              from: data.from as string,
              text: data.text as string,
              at: millis(data.at as Timestamp),
            } satisfies ChatMessage;
          })
          .reverse(),
      ),
    );
  },

  async sendMessage(matchId, from, text) {
    await addDoc(collection(db(), 'matches', matchId, 'messages'), {
      from,
      text,
      at: serverTimestamp(),
    });
  },

  async markRead(matchId, uid) {
    await updateDoc(doc(db(), 'matches', matchId), {
      [`unread.${uid}`]: 0,
      [`seen.${uid}`]: serverTimestamp(),
    });
  },

  async unmatch(matchId) {
    // The onMatchDeleted function removes the messages.
    await deleteDoc(doc(db(), 'matches', matchId));
  },

  async hide(from, to) {
    await setDoc(doc(db(), 'users', from, 'hidden', to), { by: 'hide', at: serverTimestamp() });
  },

  async block(from, to) {
    await setDoc(doc(db(), 'blocks', `${from}_${to}`), { from, to, at: serverTimestamp() });
  },

  async unblock(from, to) {
    // The onUnblock function shows both people to each other again.
    await deleteDoc(doc(db(), 'blocks', `${from}_${to}`));
  },

  async blocked(uid) {
    const snap = await getDocs(
      query(collection(db(), 'blocks'), where('from', '==', uid), orderBy('at', 'desc')),
    );
    return snap.docs.map((d) => d.data().to as string);
  },

  async getNotificationPrefs(uid) {
    const snap = await getDoc(doc(db(), 'users', uid, 'private', 'push'));
    const data = snap.exists() ? snap.data() : {};
    return { ...DEFAULT_PREFS, ...(data?.prefs as Partial<NotificationPrefs> | undefined) };
  },

  async saveNotificationPrefs(uid, prefs) {
    await setDoc(doc(db(), 'users', uid, 'private', 'push'), { prefs }, { merge: true });
  },

  async savePushToken(uid, token) {
    await setDoc(
      doc(db(), 'users', uid, 'private', 'push'),
      { tokens: arrayUnion(token) },
      { merge: true },
    );
  },

  onVerification(uid, cb) {
    return onSnapshot(
      doc(db(), 'verifications', uid),
      (snap) => {
        const data = snap.data();
        cb(
          data
            ? ({
                status: data.status,
                idType: data.idType,
                reason: data.reason ?? undefined,
                submittedAt: millis(data.submittedAt as Timestamp),
              } as Verification)
            : null,
        );
      },
      () => cb(null),
    );
  },

  async submitVerification(uid, idType, localUris) {
    // Private folder: only Reyva reviewers can read it, and the server deletes it after review.
    const files: string[] = [];
    for (const [i, uri] of localUris.entries()) {
      const file = ref(
        getStorage(),
        `verification/${uid}/${Date.now()}-${i ? 'back' : 'front'}.jpg`,
      );
      await putFile(file, uri, { contentType: 'image/jpeg' });
      files.push(file.fullPath);
    }
    await setDoc(doc(db(), 'verifications', uid), {
      uid,
      status: 'pending',
      idType,
      files,
      submittedAt: serverTimestamp(),
    });
  },

  async report(from, to, reason, details) {
    await addDoc(collection(db(), 'reports'), {
      from,
      to,
      reason,
      details: details ?? '',
      at: serverTimestamp(),
    });
  },
};
