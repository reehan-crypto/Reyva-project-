// Quick Meet helpers shared by the app, the demo backend and (copied) the server.
import { compatible, distanceKm } from './matching';
import type {
  QuickMeet,
  QuickMeetPerson,
  QuickMeetPlan,
  QuickMeetWhen,
  UserProfile,
} from './types';

export const QUICK_MEET_PLANS: QuickMeetPlan[] = ['quick', 'casual', 'coffee', 'dinner'];
export const QUICK_MEET_WHEN: QuickMeetWhen[] = ['today', 'tonight', 'weekend'];

export const PLAN_INFO: Record<
  QuickMeetPlan,
  { name: string; short: string; line: string; color: string; up: string }
> = {
  quick: {
    name: 'Quick Meet',
    short: 'Quick Meet',
    line: 'Next few hours',
    color: '#22D39A',
    up: 'free now',
  },
  casual: {
    name: 'Casual',
    short: 'Casual',
    line: 'No pressure',
    color: '#A86BFF',
    up: 'up for casual',
  },
  coffee: {
    name: 'Coffee date',
    short: 'Coffee',
    line: 'A coffee and a chat',
    color: '#E8A866',
    up: 'up for coffee',
  },
  dinner: {
    name: 'Dinner date',
    short: 'Dinner',
    line: 'Dinner together',
    color: '#FF4FA8',
    up: 'free for dinner',
  },
};
export const WHEN_LABEL: Record<QuickMeetWhen, string> = {
  today: 'Today',
  tonight: 'Tonight',
  weekend: 'Weekend',
};

const H = 60 * 60 * 1000;
const OFFSET = 5 * H; // Maldives time (UTC+5)

/**
 * When a plan ends: today and tonight at 11:59 pm Maldives time, the weekend on Saturday at
 * 11:59 pm (the Maldives weekend is Friday and Saturday). Started late on the last day, it still
 * runs to that day's end.
 */
export function untilFor(when: QuickMeetWhen, now: number): number {
  const local = now + OFFSET;
  const dayStart = Math.floor(local / (24 * H)) * 24 * H;
  let end = dayStart + 24 * H - 60 * 1000;
  if (when === 'weekend') {
    const weekday = new Date(dayStart).getUTCDay(); // 0 Sunday … 6 Saturday
    end += ((6 - weekday + 7) % 7) * 24 * H;
  }
  return end - OFFSET;
}

export const isLive = (q: QuickMeet | null | undefined, now: number): q is QuickMeet =>
  !!q && q.until > now;

/** "until 11 pm", "until Sat 11:59 pm" for the list rows. */
export function endsLabel(q: QuickMeet, now: number) {
  const d = new Date(q.until + OFFSET);
  const sameDay =
    Math.floor((q.until + OFFSET) / (24 * H)) === Math.floor((now + OFFSET) / (24 * H));
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()];
  return sameDay ? 'until 11:59 pm' : `until ${day} 11:59 pm`;
}

/**
 * Who `me` sees in Quick Meet: people with a live plan who fit both ways (same rules as Home),
 * minus anyone excluded (blocked, hidden, matched, already swiped), minus verified-only people
 * when `me` isn't verified. People who like `me` come first, then shared language, then nearest.
 */
export function quickMeetPeople(
  me: UserProfile,
  candidates: UserProfile[],
  exclude: ReadonlySet<string>,
  likers: ReadonlySet<string>,
  showLikes: boolean,
  now: number,
): QuickMeetPerson[] {
  return candidates
    .filter(
      (c) =>
        isLive(c.quickMeet, now) &&
        !exclude.has(c.uid) &&
        compatible(me, c) &&
        (!c.quickMeet.verifiedOnly || !!me.verified),
    )
    .map((c) => ({
      ...c,
      quickMeet: c.quickMeet as QuickMeet,
      distanceKm: distanceKm(me.location, c.location),
      sharesLanguage: c.languages.some((l) => me.languages.includes(l)),
      likes: likers.has(c.uid),
    }))
    .sort(
      (a, b) =>
        Number(b.likes) - Number(a.likes) ||
        Number(b.sharesLanguage) - Number(a.sharesLanguage) ||
        (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity) ||
        a.uid.localeCompare(b.uid),
    )
    .map(({ likes, ...p }) => (showLikes && likes ? { ...p, likesYou: true } : p));
}

/** People per plan for the Live faces button and the landing tiles. */
export function byPlan(people: QuickMeetPerson[]) {
  const out = Object.fromEntries(QUICK_MEET_PLANS.map((p) => [p, [] as QuickMeetPerson[]]));
  for (const p of people) out[p.quickMeet.plan].push(p);
  return out as Record<QuickMeetPlan, QuickMeetPerson[]>;
}
