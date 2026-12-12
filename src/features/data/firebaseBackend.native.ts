import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from '@react-native-firebase/firestore';
import { getDownloadURL, getStorage, putFile, ref } from '@react-native-firebase/storage';

import type { Backend } from './backend';
import { connectEmulatorsIfSet } from './emulator';
import { buildDeck, gendersFor } from './matching';
import type { Match, UserProfile } from './types';

connectEmulatorsIfSet();

const db = () => getFirestore();
/** How many candidates one deck load reads before the matching rules sort them. */
const CANDIDATES = 300;
/** Firestore allows at most 30 combinations of `in` and `array-contains-any` values. */
const MAX_DISJUNCTIONS = 30;

/** Firebase: Firestore for data, Storage for photos; matches are made by the `onSwipe` function. */
export const firebaseBackend: Backend = {
  mode: 'firebase',

  async getProfile(uid) {
    const snap = await getDoc(doc(db(), 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  },

  async saveProfile(profile, birthday) {
    await setDoc(doc(db(), 'users', profile.uid), { ...profile, updatedAt: serverTimestamp() });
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
      where('setupComplete', '==', true),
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
    return buildDeck(
      me,
      people.docs.map((d) => d.data() as UserProfile),
      exclude,
    );
  },

  async swipe(from, to, action) {
    await setDoc(doc(db(), 'swipes', `${from}_${to}`), { from, to, action, at: serverTimestamp() });
  },

  onMatches(uid, cb) {
    const q = query(
      collection(db(), 'matches'),
      where('users', 'array-contains', uid),
      orderBy('createdAt', 'desc'),
    );
    return onSnapshot(q, (snap) =>
      cb(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            users: data.users as [string, string],
            createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
          } satisfies Match;
        }),
      ),
    );
  },

  async block(from, to) {
    await setDoc(doc(db(), 'blocks', `${from}_${to}`), { from, to, at: serverTimestamp() });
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
