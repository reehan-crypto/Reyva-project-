// Milestone 15: Likes you, Quick Meet and Boost. These need other people's likes and plans,
// which the app can't read, so they run here. The matching rules are a copy of the app's
// (src/features/data/matching.ts and quickMeet.ts); keep the two in step.
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { HttpsError, onCall, type CallableRequest } from 'firebase-functions/v2/https';

import { FEATURES, type Plan } from './billing/plans';
import { tinyFace } from './billing/teaser';

const db = () => getFirestore();
export const BOOST_MS = 30 * 60 * 1000;
const WEEK = 7 * 24 * 60 * 60 * 1000;

type Profile = {
  uid: string;
  name: string;
  age: number;
  gender: string;
  showMe: 'women' | 'men' | 'everyone';
  ageMin: number;
  ageMax: number;
  maxDistanceKm: number;
  nationalities: string[];
  languages: string[];
  nationalityPref: { mode: 'all' } | { mode: 'only'; nationalities: string[] };
  location: { lat: number; lng: number } | null;
  photos: string[];
  setupComplete: boolean;
  verified?: boolean;
  quickMeet?: { plan: string; when: string; until: number; verifiedOnly: boolean } | null;
};

function signedIn(req: CallableRequest) {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
  return req.auth.uid;
}

/** The plan someone is on right now (Free once a paid month and grace period have run out). */
export async function planOf(uid: string, now = Date.now()): Promise<Plan> {
  const d = (await db().doc(`subscriptions/${uid}`).get()).data();
  if (!d || d.status === 'expired') return 'free';
  const until =
    d.accessUntil instanceof Timestamp ? d.accessUntil.toMillis() : Number(d.accessUntil);
  return until > now ? (d.plan as Plan) : 'free';
}

const showMeIncludes = (showMe: string, gender: string) =>
  showMe === 'everyone' || (showMe === 'women' ? gender === 'woman' : gender === 'man');
const natOk = (pref: Profile['nationalityPref'], n: string[]) =>
  pref.mode === 'all' || n.some((x) => pref.nationalities.includes(x));
export function distanceKm(a: Profile['location'], b: Profile['location']) {
  if (!a || !b) return null;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}
/** Same two-way check as Home (gender, ages, nationality preferences, distance). */
export function compatible(me: Profile, o: Profile) {
  if (o.uid === me.uid || !o.setupComplete || !o.photos?.length) return false;
  if (!showMeIncludes(me.showMe, o.gender) || !showMeIncludes(o.showMe, me.gender)) return false;
  if (o.age < me.ageMin || o.age > me.ageMax || me.age < o.ageMin || me.age > o.ageMax)
    return false;
  if (!natOk(me.nationalityPref, o.nationalities) || !natOk(o.nationalityPref, me.nationalities))
    return false;
  const d = distanceKm(me.location, o.location);
  return d === null || (d <= me.maxDistanceKm && d <= o.maxDistanceKm);
}

/** People this person shouldn't see again: swiped, matched, blocked either way, hidden. */
async function excludedFor(uid: string) {
  const [swiped, matched, hidden] = await Promise.all([
    db().collection('swipes').where('from', '==', uid).get(),
    db().collection('matches').where('users', 'array-contains', uid).get(),
    db().collection(`users/${uid}/hidden`).get(),
  ]);
  const out = new Set<string>();
  swiped.forEach((d) => out.add(d.get('to')));
  matched.forEach((d) => (d.get('users') as string[]).forEach((u) => out.add(u)));
  hidden.forEach((d) => out.add(d.id));
  return out;
}

/** Unanswered likes to `uid` (not swiped back, no block either way), newest first. */
async function waitingLikes(uid: string) {
  const likes = await db()
    .collection('swipes')
    .where('to', '==', uid)
    .where('action', 'in', ['like', 'star'])
    .limit(300)
    .get();
  const docs = likes.docs
    .map((d) => d.data())
    .sort((a, b) => (b.at?.toMillis?.() ?? 0) - (a.at?.toMillis?.() ?? 0));
  if (!docs.length) return [];
  const refs = docs.flatMap((l) => [
    db().doc(`swipes/${uid}_${l.from}`),
    db().doc(`blocks/${uid}_${l.from}`),
    db().doc(`blocks/${l.from}_${uid}`),
  ]);
  const seen = await db().getAll(...refs);
  return docs.filter((_, i) => !seen.slice(i * 3, i * 3 + 3).some((d) => d.exists)) as {
    from: string;
    note?: string;
  }[];
}

/**
 * Likes you. Advanced and Professional get the people (with their notes); everyone else gets
 * the count and the notes, with faces only as blurred stand-ins (the app blurs; no photo leaves
 * the server for them).
 */
export const likesYou = onCall(async (req) => {
  const uid = signedIn(req);
  const [waiting, plan] = await Promise.all([waitingLikes(uid), planOf(uid)]);
  const full = FEATURES[plan].likesYou;
  const shown = waiting.slice(0, 60);
  if (!full) {
    // Blurred stand-ins for the first few faces; notes are for everyone.
    const faces = await Promise.all(shown.slice(0, 8).map((l) => tinyFace(l.from)));
    return {
      count: waiting.length,
      full,
      people: shown.map((l, i) => ({ face: faces[i] ?? undefined, note: l.note })),
    };
  }
  const profiles = shown.length
    ? await db().getAll(...shown.map((l) => db().doc(`users/${l.from}`)))
    : [];
  return {
    count: waiting.length,
    full,
    people: shown
      .map((l, i) => ({ profile: profiles[i].data(), note: l.note }))
      .filter((p) => p.profile),
  };
});

/**
 * Quick Meet: everyone with a live plan who fits this person both ways, minus people already
 * swiped, matched, blocked or hidden, and minus verified-only people when this person has no
 * tick. People who like this person come first; only plans that see who likes you are told why.
 */
export const quickMeetPeople = onCall(async (req) => {
  const uid = signedIn(req);
  const now = Date.now();
  const meSnap = await db().doc(`users/${uid}`).get();
  if (!meSnap.exists) throw new HttpsError('failed-precondition', 'Set up your profile first.');
  const me = meSnap.data() as Profile;
  const [live, exclude, waiting, plan] = await Promise.all([
    db().collection('users').where('quickMeet.until', '>', now).limit(400).get(),
    excludedFor(uid),
    waitingLikes(uid),
    planOf(uid, now),
  ]);
  const likers = new Set(waiting.map((l) => l.from));
  const showLikes = FEATURES[plan].likesYou;
  return live.docs
    .map((d) => d.data() as Profile)
    .filter(
      (o) =>
        !exclude.has(o.uid) && compatible(me, o) && (!o.quickMeet?.verifiedOnly || !!me.verified),
    )
    .map((o) => ({
      ...o,
      distanceKm: distanceKm(me.location, o.location),
      sharesLanguage: o.languages.some((l) => me.languages.includes(l)),
      likes: likers.has(o.uid),
    }))
    .sort(
      (a, b) =>
        Number(b.likes) - Number(a.likes) ||
        Number(b.sharesLanguage) - Number(a.sharesLanguage) ||
        (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity) ||
        a.uid.localeCompare(b.uid),
    )
    .map(({ likes, ...o }) => (showLikes && likes ? { ...o, likesYou: true } : o));
});

/** The Boost week starts Sunday 00:00 Maldives time. */
export const boostWeek = (now: number) => Math.floor((now + 5 * 3600_000 + 4 * 86_400_000) / WEEK);

async function status(uid: string, now: number) {
  const [b, plan] = await Promise.all([db().doc(`boosts/${uid}`).get(), planOf(uid, now)]);
  const d = b.data();
  const used = d && d.week === boostWeek(now) ? (d.used as number) : 0;
  const start = (d?.start as number) ?? 0;
  const until = (d?.until as number) ?? 0;
  let seen = 0;
  if (start) {
    const swipes = await db()
      .collection('swipes')
      .where('to', '==', uid)
      .where('at', '>=', Timestamp.fromMillis(start))
      .count()
      .get();
    seen = swipes.data().count;
  }
  return { until, left: Math.max(0, FEATURES[plan].boostsPerWeek - used), seen };
}

/** Boost status: when it ends, Boosts left this week, and how many people swiped on you since. */
export const boostStatus = onCall(async (req) => status(signedIn(req), Date.now()));

/** Starts a Boost (Professional: 1 a week): 30 minutes at the very front of decks nearby. */
export const startBoost = onCall(async (req) => {
  const uid = signedIn(req);
  const now = Date.now();
  const plan = await planOf(uid, now);
  const perWeek = FEATURES[plan].boostsPerWeek;
  const ref = db().doc(`boosts/${uid}`);
  await db().runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data();
    if (d && d.until > now) return; // already running
    const used = d && d.week === boostWeek(now) ? (d.used as number) : 0;
    if (used >= perWeek)
      throw new HttpsError(
        'resource-exhausted',
        perWeek ? 'No Boosts left this week.' : 'Boost comes with Professional.',
      );
    const until = now + BOOST_MS;
    tx.set(ref, { week: boostWeek(now), used: used + 1, start: now, until });
    tx.update(db().doc(`users/${uid}`), { boostUntil: until });
  });
  return status(uid, now);
});

/** Removes a finished Boost from the profile once a day (the deck already ignores it). */
export async function clearEndedBoosts(now = Date.now()) {
  const ended = await db().collection('users').where('boostUntil', '<', now).limit(500).get();
  await Promise.all(ended.docs.map((d) => d.ref.update({ boostUntil: FieldValue.delete() })));
}
