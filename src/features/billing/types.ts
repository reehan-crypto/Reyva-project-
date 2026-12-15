/** Reyva plans (Reehan, 2026-12-13). Matching and messaging stay free on every plan. */
export type PlanId = 'free' | 'standard' | 'advanced' | 'professional';
export type PaidPlanId = Exclude<PlanId, 'free'>;
export type Currency = 'MVR' | 'USD';

/** What a plan unlocks. Enforced on the server; the app only shows it. */
export type Limits = {
  /** Likes + passes a day, or null for unlimited. */
  swipesPerDay: number | null;
  superLikesPerDay: number;
  /** Likes with a note a day (0 = none on this plan). */
  notesPerDay: number;
  rewind: boolean;
  likesYou: boolean;
  priority: boolean;
  /** Boosts a week (30 minutes at the front of decks nearby). */
  boostsPerWeek: number;
  /** Daily Picks on top of the 5 everyone gets. */
  extraPicks: number;
};

export type Plan = { id: PlanId; name: string; tagline: string; perks: string[]; limits: Limits };

/** Monthly prices, set by the team on the server (MVR and USD separately). */
export type Prices = Record<PaidPlanId, Record<Currency, number>>;

/** Where a subscription was bought. Gateways switch on once merchant approval and tests are done. */
export type PaymentSource = 'app_store' | 'google_play' | 'bml' | 'mib' | 'transfer' | 'test';
export const STORE_SOURCES: PaymentSource[] = ['app_store', 'google_play'];

export type SubscriptionStatus =
  | 'active' // renews on renewsAt
  | 'canceling' // cancelled: keeps the plan until endsAt, then Free
  | 'past_due' // renewal payment failed: still on the plan for a short grace period
  | 'expired'; // back on Free

export type Subscription = {
  plan: PaidPlanId;
  status: SubscriptionStatus;
  source: PaymentSource;
  currency: Currency;
  amount: number;
  startedAt: number;
  /** End of the current paid month: the next billing date, or the end date when canceling. */
  periodEnd: number;
  /** The plan applies until then (the end of the month, or a short grace period after it). */
  accessUntil: number;
};

/** Top of the upgrade sheet: people who like you that you haven't answered, faces blurred. */
export type LikesTeaser = {
  count: number;
  /** Up to 4 photos, tiny (8 px from the server) and shown blurred. */
  faces: (string | number)[];
};

export type Payment = {
  id: string;
  at: number;
  plan: PaidPlanId;
  amount: number;
  /** MVR or USD; a store may charge in another currency. */
  currency: Currency | string;
  source: PaymentSource;
  /** pending: a bank transfer slip the Reyva team is still checking (website). */
  status: 'paid' | 'pending' | 'failed' | 'refunded';
  /** Gateway reference, shown for support. */
  reference: string;
  /** Why a bank transfer slip was not accepted. */
  note?: string;
};

/** A payment option at checkout and whether it can take payments yet. */
export type GatewayInfo = {
  id: PaymentSource;
  name: string;
  detail: string;
  currencies: Currency[];
  live: boolean;
};

/** Daily numbers of a plan, set by the team in config/billing. null = unlimited swipes. */
export type DailyLimits = {
  swipesPerDay: number | null;
  superLikesPerDay: number;
  notesPerDay: number;
};

/** What the team set on the server: prices, daily limits, store product ids. */
export type BillingSettings = {
  prices: Prices;
  limits: Record<PlanId, DailyLimits>;
  products: Record<PaidPlanId, string>;
  /** In-app purchase switched on (store accounts set up). */
  storesLive: boolean;
};

/** Today's swipes (day like 20261213, Maldives time). */
export type Usage = { day: number; swipes: number; stars: number; notes?: number };
