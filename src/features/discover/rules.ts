import type { Activity, CategoryId } from './types';

export type JoinState =
  | { kind: 'open' }
  | { kind: 'joined' }
  | { kind: 'full' }
  | { kind: 'closed' } // past the registration deadline
  | { kind: 'ended' };

/** What the Join button should do for this person right now. */
export function joinState(a: Activity, joined: boolean, now: number): JoinState {
  if (now >= a.endsAt) return { kind: 'ended' };
  if (joined) return { kind: 'joined' };
  if (now > a.joinBy) return { kind: 'closed' };
  if (a.capacity !== null && a.participantCount >= a.capacity) return { kind: 'full' };
  return { kind: 'open' };
}

/** Spots left, or null when there's no limit. Never below 0. */
export const spotsLeft = (a: Activity) =>
  a.capacity === null ? null : Math.max(0, a.capacity - a.participantCount);

/** Activities still to come (or happening now), soonest first. */
export function upcoming(list: Activity[], now: number, category?: CategoryId): Activity[] {
  return list
    .filter((a) => a.endsAt > now && (!category || a.category === category))
    .sort((x, y) => x.startsAt - y.startsAt);
}

/** Search by title, place or organiser (case-insensitive). */
export function matchesSearch(a: Activity, q: string): boolean {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return [a.title, a.location.name, a.location.address ?? '', a.organiser.name].some((t) =>
    t.toLowerCase().includes(s),
  );
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "5:30 PM". */
export function clock(d: Date) {
  const h = d.getHours();
  const m = d.getMinutes();
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/** "Sat, 21 Dec | 5:30 to 6:45 PM" style line, as in the design's event cards. */
export function whenLine(startsAt: number, endsAt: number): string {
  const s = new Date(startsAt);
  const e = new Date(endsAt);
  const day = `${DAYS[s.getDay()]}, ${s.getDate()} ${MONTHS[s.getMonth()]}`;
  const sameHalf = s.getHours() < 12 === e.getHours() < 12;
  const start = sameHalf ? clock(s).replace(/ (AM|PM)$/, '') : clock(s);
  return `${day} | ${start} to ${clock(e)}`;
}

/** "Sat 21 Dec" (short date for the stat chip). */
export function shortDate(t: number): string {
  const d = new Date(t);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** "Join by Fri, 20 Dec, 9:00 PM". */
export function joinByLine(t: number): string {
  const d = new Date(t);
  return `Join by ${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}, ${clock(d)}`;
}

/** Suggestions need a title of 3+ characters and a few words of description. */
export function suggestionProblem(title: string, description: string): string | null {
  if (title.trim().length < 3) return 'Give your idea a short title.';
  if (description.trim().length < 10) return 'Tell us a little more about it.';
  return null;
}
