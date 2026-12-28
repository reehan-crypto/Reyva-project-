import type {
  BillingSettings,
  Currency,
  DailyLimits,
  Limits,
  PaidPlanId,
  Plan,
  PlanId,
  Prices,
  Subscription,
  Usage,
} from './types';

/** Default prices; the live ones come from the server (MVR from Reehan, USD set separately). */
export const DEFAULT_PRICES: Prices = {
  standard: { MVR: 150, USD: 9.99 },
  advanced: { MVR: 250, USD: 15.99 },
  professional: { MVR: 500, USD: 32.99 },
};

/** Same defaults as the server (functions/src/billing/plans.ts) until config/billing is set. */
export const DEFAULT_SETTINGS: BillingSettings = {
  prices: DEFAULT_PRICES,
  limits: {
    free: { swipesPerDay: 30, superLikesPerDay: 1, notesPerDay: 0 },
    standard: { swipesPerDay: null, superLikesPerDay: 3, notesPerDay: 1 },
    advanced: { swipesPerDay: null, superLikesPerDay: 5, notesPerDay: 3 },
    professional: { swipesPerDay: null, superLikesPerDay: 10, notesPerDay: 5 },
  },
  products: {
    standard: 'reyva.standard.monthly',
    advanced: 'reyva.advanced.monthly',
    professional: 'reyva.professional.monthly',
  },
  storesLive: false,
};

const BASE: Record<PlanId, Omit<Plan, 'perks' | 'limits'>> = {
  free: { id: 'free', name: 'Free', tagline: 'Meet people, match and chat' },
  standard: { id: 'standard', name: 'Standard', tagline: 'Swipe as much as you like' },
  advanced: { id: 'advanced', name: 'Advanced', tagline: 'See who likes you' },
  professional: { id: 'professional', name: 'Professional', tagline: 'Be seen first' },
};
type Features = Pick<Limits, 'rewind' | 'likesYou' | 'priority' | 'boostsPerWeek' | 'extraPicks'>;
export const FEATURES: Record<PlanId, Features> = {
  free: { rewind: false, likesYou: false, priority: false, boostsPerWeek: 0, extraPicks: 0 },
  standard: { rewind: true, likesYou: false, priority: false, boostsPerWeek: 0, extraPicks: 0 },
  advanced: { rewind: true, likesYou: true, priority: false, boostsPerWeek: 0, extraPicks: 0 },
  professional: { rewind: true, likesYou: true, priority: true, boostsPerWeek: 1, extraPicks: 2 },
};
export const PLAN_IDS: PlanId[] = ['free', 'standard', 'advanced', 'professional'];

const superLikes = (n: number) => (n === 1 ? '1 Super Like a day' : `${n} Super Likes a day`);
const notes = (n: number) =>
  n === 1 ? '1 like with a note a day' : `${n} likes with a note a day`;

/** A plan with its perks, from the daily numbers the team set. */
export function planWith(id: PlanId, limits: Record<PlanId, DailyLimits>): Plan {
  const l = limits[id];
  const swipes = l.swipesPerDay === null ? 'Unlimited swipes' : `${l.swipesPerDay} swipes a day`;
  const perks: Record<PlanId, string[]> = {
    free: [swipes, superLikes(l.superLikesPerDay), 'Matching and chat, always free'],
    standard: [
      swipes,
      superLikes(l.superLikesPerDay),
      notes(l.notesPerDay),
      'Hold ✕ on Home to rewind',
    ],
    advanced: [
      'Everything in Standard',
      'See who likes you',
      superLikes(l.superLikesPerDay),
      notes(l.notesPerDay),
    ],
    professional: [
      'Everything in Advanced',
      'Priority profile: shown earlier on Home',
      '1 Boost a week and 2 extra Daily Picks',
      superLikes(l.superLikesPerDay),
      notes(l.notesPerDay),
    ],
  };
  return { ...BASE[id], perks: perks[id], limits: { ...l, ...FEATURES[id] } };
}

export const plansWith = (limits: Record<PlanId, DailyLimits>) =>
  PLAN_IDS.map((id) => planWith(id, limits));

/** Plans with the default numbers (tests, and before the settings load). */
export const PLANS = plansWith(DEFAULT_SETTINGS.limits);
export const planById = (id: PlanId) => PLANS.find((p) => p.id === id)!;

/** "MVR 150" or "$9.99". */
export function formatPrice(amount: number, currency: Currency | string): string {
  if (currency === 'USD') return `$${amount.toFixed(2)}`;
  if (currency === 'MVR') return `MVR ${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
  return `${currency} ${amount.toFixed(2)}`;
}

/** The plan someone is on right now (Free once a paid month and any grace period have run out). */
export function currentPlan(sub: Subscription | null, now: number): PlanId {
  if (!sub || sub.status === 'expired') return 'free';
  return now < sub.accessUntil ? sub.plan : 'free';
}

const ORDER: PlanId[] = PLAN_IDS;
export const isUpgrade = (from: PlanId, to: PlanId) => ORDER.indexOf(to) > ORDER.indexOf(from);

/** The Maldives day (UTC+5) as a number like 20261213, like the server rules count it. */
export function maldivesDay(ms: number) {
  const d = new Date(ms + 5 * 60 * 60 * 1000);
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}

/** What's left today. swipesLeft null = unlimited. */
export function allowance(
  usage: Usage | null,
  limits: DailyLimits,
  now: number,
): { swipesLeft: number | null; starsLeft: number; notesLeft: number } {
  const today = usage && usage.day === maldivesDay(now) ? usage : { swipes: 0, stars: 0, notes: 0 };
  return {
    swipesLeft:
      limits.swipesPerDay === null ? null : Math.max(0, limits.swipesPerDay - today.swipes),
    starsLeft: Math.max(0, limits.superLikesPerDay - today.stars),
    notesLeft: Math.max(0, limits.notesPerDay - (today.notes ?? 0)),
  };
}

/** Today's usage after one more swipe (what the app writes with the swipe). */
export function nextUsage(usage: Usage | null, star: boolean, now: number, note = false): Usage {
  const day = maldivesDay(now);
  const same = usage?.day === day;
  return {
    day,
    swipes: (same ? usage!.swipes : 0) + 1,
    stars: (same ? usage!.stars : 0) + (star ? 1 : 0),
    notes: (same ? (usage!.notes ?? 0) : 0) + (note ? 1 : 0),
  };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "12 Jan 2027". */
export const longDate = (t: number) => {
  const d = new Date(t);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

/** Time until Maldives midnight, when daily swipes refill: "5 h 12 m". */
export function untilMidnight(now: number): string {
  const offset = 5 * 60 * 60 * 1000;
  const local = now + offset;
  const next = Math.floor(local / 86_400_000 + 1) * 86_400_000;
  const mins = Math.ceil((next - local) / 60000);
  return mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} m` : `${mins} m`;
}

/** What upgrading on the website costs today (mirrors the server's checkoutQuote). */
export function upgradeCharge(sub: Subscription, to: PaidPlanId, prices: Prices, now: number) {
  const full = prices[to][sub.currency as Currency] ?? prices[to].USD;
  const unused = Math.max(0, Math.min(1, (sub.periodEnd - now) / (30 * 86_400_000)));
  return Math.round(Math.max(0, full - Math.min(full, sub.amount * unused)) * 100) / 100;
}
