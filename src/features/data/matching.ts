// Who appears on Home, and in what order. Pure functions: the Firebase and demo backends
// both use them, and they are unit tested (matching.test.ts).
import type { DeckProfile, Gender, NationalityPreference, ShowMe, UserProfile } from './types';

/** No more than this many profiles in a row share a nationality while others are left. */
export const MAX_SAME_NATIONALITY_RUN = 3;

export function showMeIncludes(showMe: ShowMe, gender: Gender) {
  if (showMe === 'everyone') return true;
  return showMe === 'women' ? gender === 'woman' : gender === 'man';
}

/** Genders to ask the database for, given someone's "Show me". */
export function gendersFor(showMe: ShowMe): Gender[] {
  return showMe === 'everyone'
    ? ['woman', 'man', 'nonbinary']
    : [showMe === 'women' ? 'woman' : 'man'];
}

/** True when `pref` allows someone holding any of `nationalities` (dual nationals count for either). */
export function nationalityAllowed(pref: NationalityPreference, nationalities: string[]) {
  if (pref.mode === 'all') return true;
  return nationalities.some((n) => pref.nationalities.includes(n));
}

export function distanceKm(
  a: { lat: number; lng: number } | null,
  b: { lat: number; lng: number } | null,
): number | null {
  if (!a || !b) return null;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Shown to other people on Home: profile basics done and at least one photo (Reehan,
 * 2026-12-13: people may look around before adding a photo, but stay hidden until they do).
 */
export function isVisible(p: Pick<UserProfile, 'setupComplete' | 'photos'>) {
  return p.setupComplete && p.photos.length > 0;
}

/** Likes and super likes need a photo; passes don't. */
export function canLike(me: Pick<UserProfile, 'photos'>) {
  return me.photos.length > 0;
}

/**
 * Both people fit each other: gender and Show me, age ranges, distance and nationality
 * preferences, checked both ways.
 */
export function compatible(me: UserProfile, other: UserProfile) {
  if (other.uid === me.uid || !isVisible(other)) return false;
  if (!showMeIncludes(me.showMe, other.gender) || !showMeIncludes(other.showMe, me.gender))
    return false;
  if (other.age < me.ageMin || other.age > me.ageMax) return false;
  if (me.age < other.ageMin || me.age > other.ageMax) return false;
  if (!nationalityAllowed(me.nationalityPref, other.nationalities)) return false;
  if (!nationalityAllowed(other.nationalityPref, me.nationalities)) return false;
  const d = distanceKm(me.location, other.location);
  if (d !== null && (d > me.maxDistanceKm || d > other.maxDistanceKm)) return false;
  return true;
}

/**
 * Builds the deck: compatible people not already swiped, blocked or matched; people with a Boost
 * running first, then Professional plan profiles (priority), then people who share a language,
 * nearest first within that; then mixed so one nationality doesn't fill the deck.
 */
export function buildDeck(
  me: UserProfile,
  candidates: UserProfile[],
  exclude: ReadonlySet<string> = new Set(),
  now = Date.now(),
): DeckProfile[] {
  const boosted = (p: UserProfile) => Number((p.boostUntil ?? 0) > now);
  const ranked = candidates
    .filter((c) => !exclude.has(c.uid) && compatible(me, c))
    .map<DeckProfile>((c) => ({
      ...c,
      distanceKm: distanceKm(me.location, c.location),
      sharesLanguage: c.languages.some((l) => me.languages.includes(l)),
    }))
    .sort(
      (a, b) =>
        boosted(b) - boosted(a) ||
        Number(!!b.priority) - Number(!!a.priority) ||
        Number(b.sharesLanguage) - Number(a.sharesLanguage) ||
        (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity) ||
        a.uid.localeCompare(b.uid),
    );
  // Boosted people stay at the very front; the rest is mixed by nationality.
  const front = ranked.filter((p) => boosted(p));
  return [...front, ...mixNationalities(ranked.filter((p) => !boosted(p)))];
}

/** People who like you come in every this many cards on Home… */
export const LIKER_EVERY = 3;
/** …for this many of them (the first 12 cards); any others keep their usual place. */
export const LIKERS_MIXED = 4;

/**
 * People who already like you, mixed into Home (Reehan picked "Mixed in", 2026-12-28): after any
 * boosted people, one of them in every 3 cards for the first 12 cards. Nothing on the card shows
 * it. Everyone else keeps the deck's order.
 */
export function mixLikers<T extends { uid: string; boostUntil?: number }>(
  deck: T[],
  likers: ReadonlySet<string>,
  now = Date.now(),
): T[] {
  const front = deck.filter((p) => (p.boostUntil ?? 0) > now);
  const rest = deck.filter((p) => !front.includes(p));
  const mixed = rest.filter((p) => likers.has(p.uid)).slice(0, LIKERS_MIXED);
  const others = rest.filter((p) => !mixed.includes(p));
  const out: T[] = [];
  while (mixed.length || others.length) {
    if (mixed.length && out.length % LIKER_EVERY === 0) out.push(mixed.shift()!);
    else if (others.length) out.push(others.shift()!);
    else out.push(mixed.shift()!);
  }
  return [...front, ...out];
}

/**
 * Keeps the ranked order, except that after MAX_SAME_NATIONALITY_RUN profiles in a row of one
 * nationality, the best-ranked profile of another nationality is moved up.
 * A profile's nationality for mixing is its first one.
 */
export function mixNationalities<T extends { nationalities: string[] }>(ranked: T[]): T[] {
  const rest = [...ranked];
  const out: T[] = [];
  const key = (p: T) => p.nationalities[0] ?? '';
  while (rest.length) {
    let pick = 0;
    const last = out.slice(-MAX_SAME_NATIONALITY_RUN);
    if (last.length === MAX_SAME_NATIONALITY_RUN && last.every((p) => key(p) === key(last[0]))) {
      const other = rest.findIndex((p) => key(p) !== key(last[0]));
      if (other !== -1) pick = other;
    }
    out.push(rest.splice(pick, 1)[0]);
  }
  return out;
}

/** Age in whole years on `today`. */
export function ageOn(birthday: { year: number; month: number; day: number }, today = new Date()) {
  let age = today.getFullYear() - birthday.year;
  const m = today.getMonth() + 1;
  if (m < birthday.month || (m === birthday.month && today.getDate() < birthday.day)) age -= 1;
  return age;
}

/** The id of the match between two people (sorted, so both sides agree). */
export function matchId(a: string, b: string) {
  return [a, b].sort().join('_');
}
