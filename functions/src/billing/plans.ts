// Plans, prices and limits on the server. The team changes prices and daily limits in
// config/billing (admin page); these are the defaults until they do (Reehan, 2026-12-13).
export const PAID_PLANS = ['standard', 'advanced', 'professional'] as const;
export type PaidPlan = (typeof PAID_PLANS)[number];
export type Plan = 'free' | PaidPlan;
export type Currency = 'MVR' | 'USD';
export const CURRENCIES: Currency[] = ['MVR', 'USD'];
export type GatewayId = 'bml' | 'mib' | 'test' | 'transfer';
export type Source = 'app_store' | 'google_play' | 'bml' | 'mib' | 'test' | 'transfer';

/** Daily limits. swipesPerDay -1 means unlimited. Matches and chats are never limited. */
export type DailyLimits = { swipesPerDay: number; superLikesPerDay: number; notesPerDay: number };

export type BillingConfig = {
  prices: Record<PaidPlan, Record<Currency, number>>;
  limits: Record<Plan, DailyLimits>;
  /** Website checkout: each gateway stays off until merchant approval and testing. */
  gateways: { bml: { enabled: boolean; sandbox: boolean }; mib: { enabled: boolean } };
  /**
   * Bank transfer on the website: the member pays into Reyva's account and uploads the slip;
   * the team approves it in the admin page. Bank details are shown on the checkout page.
   */
  bankTransfer: {
    enabled: boolean;
    bank: string;
    accountName: string;
    accountMVR: string;
    accountUSD: string;
  };
  /** In-app purchase (App Store, Google Play): off until the store accounts are set up. */
  stores: { appStore: { enabled: boolean }; googlePlay: { enabled: boolean } };
  /** Store product ids for each plan (the same ids in App Store Connect and Play Console). */
  products: Record<PaidPlan, string>;
  /** Address of the website checkout page, for the gateway's return link. */
  siteUrl: string;
};

export const DEFAULT_CONFIG: BillingConfig = {
  prices: {
    standard: { MVR: 150, USD: 9.99 },
    advanced: { MVR: 250, USD: 15.99 },
    professional: { MVR: 500, USD: 32.99 },
  },
  limits: {
    free: { swipesPerDay: 30, superLikesPerDay: 1, notesPerDay: 0 },
    standard: { swipesPerDay: -1, superLikesPerDay: 3, notesPerDay: 1 },
    advanced: { swipesPerDay: -1, superLikesPerDay: 5, notesPerDay: 3 },
    professional: { swipesPerDay: -1, superLikesPerDay: 10, notesPerDay: 5 },
  },
  gateways: { bml: { enabled: false, sandbox: true }, mib: { enabled: false } },
  bankTransfer: { enabled: false, bank: '', accountName: '', accountMVR: '', accountUSD: '' },
  stores: { appStore: { enabled: false }, googlePlay: { enabled: false } },
  products: {
    standard: 'reyva.standard.monthly',
    advanced: 'reyva.advanced.monthly',
    professional: 'reyva.professional.monthly',
  },
  siteUrl: '',
};

/** Features that come with a plan (fixed; the daily numbers are in the config). */
export const FEATURES: Record<
  Plan,
  { rewind: boolean; likesYou: boolean; priority: boolean; boostsPerWeek: number }
> = {
  free: { rewind: false, likesYou: false, priority: false, boostsPerWeek: 0 },
  standard: { rewind: true, likesYou: false, priority: false, boostsPerWeek: 0 },
  advanced: { rewind: true, likesYou: true, priority: false, boostsPerWeek: 0 },
  professional: { rewind: true, likesYou: true, priority: true, boostsPerWeek: 1 },
};

const ORDER: Plan[] = ['free', 'standard', 'advanced', 'professional'];
export const rank = (p: Plan) => ORDER.indexOf(p);
export const isPaidPlan = (p: unknown): p is PaidPlan =>
  typeof p === 'string' && (PAID_PLANS as readonly string[]).includes(p);
export const isCurrency = (c: unknown): c is Currency => c === 'MVR' || c === 'USD';

export const DAY = 24 * 60 * 60 * 1000;
/** One paid period for website payments. */
export const PERIOD = 30 * DAY;
/** A renewal that fails keeps the plan this long before it drops to Free. */
export const GRACE = 3 * DAY;

/** Fills anything missing in a stored config with the defaults. */
export function withDefaults(stored: Partial<BillingConfig> | undefined): BillingConfig {
  const s = stored ?? {};
  return {
    prices: Object.fromEntries(
      PAID_PLANS.map((p) => [p, { ...DEFAULT_CONFIG.prices[p], ...s.prices?.[p] }]),
    ) as BillingConfig['prices'],
    limits: Object.fromEntries(
      ORDER.map((p) => [p, { ...DEFAULT_CONFIG.limits[p], ...s.limits?.[p] }]),
    ) as BillingConfig['limits'],
    gateways: {
      bml: { ...DEFAULT_CONFIG.gateways.bml, ...s.gateways?.bml },
      mib: { ...DEFAULT_CONFIG.gateways.mib, ...s.gateways?.mib },
    },
    bankTransfer: { ...DEFAULT_CONFIG.bankTransfer, ...s.bankTransfer },
    stores: {
      appStore: { ...DEFAULT_CONFIG.stores.appStore, ...s.stores?.appStore },
      googlePlay: { ...DEFAULT_CONFIG.stores.googlePlay, ...s.stores?.googlePlay },
    },
    products: { ...DEFAULT_CONFIG.products, ...s.products },
    siteUrl: s.siteUrl ?? DEFAULT_CONFIG.siteUrl,
  };
}

/** Rounds to what the currency can charge: whole laari / cents. */
export const roundMoney = (n: number) => Math.round(n * 100) / 100;
/** Amount in the smallest unit (laari, cents), as gateways want it. */
export const minorUnits = (n: number) => Math.round(n * 100);

export type CurrentSub = {
  plan: PaidPlan;
  status: string;
  currency: Currency;
  amount: number;
  periodEnd: number;
  accessUntil: number;
  source: Source;
};

/**
 * What a website checkout costs now. A new plan costs its full price. An upgrade starts a new
 * month now and takes off the unused part of what was paid for the current month (in the same
 * currency; paid in the other currency, the credit is worked out from today's price list).
 */
export function checkoutQuote(
  current: CurrentSub | null,
  plan: PaidPlan,
  currency: Currency,
  config: BillingConfig,
  now: number,
): { kind: 'new' | 'renew' | 'upgrade'; price: number; credit: number; due: number } {
  const price = config.prices[plan][currency];
  const live = current && current.accessUntil > now && current.status !== 'expired';
  if (!live || !current) return { kind: 'new', price, credit: 0, due: price };
  if (current.plan === plan) return { kind: 'renew', price, credit: 0, due: price };
  if (rank(plan) < rank(current.plan)) throw new Error('downgrade');
  const paid =
    current.currency === currency ? current.amount : config.prices[current.plan][currency];
  const unused = Math.max(0, Math.min(1, (current.periodEnd - now) / PERIOD));
  const credit = roundMoney(Math.min(price, paid * unused));
  return { kind: 'upgrade', price, credit, due: roundMoney(price - credit) };
}

/** The Maldives day (UTC+5) as a number like 20261213: daily limits reset at local midnight. */
export function maldivesDay(ms: number) {
  const d = new Date(ms + 5 * 60 * 60 * 1000);
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}

/**
 * What happens to a website subscription when its month is over: cancelled ones end, unpaid ones
 * get a short grace period, then end.
 */
export function afterPeriod(
  sub: { status: string; periodEnd: number },
  now: number,
): { status: 'past_due' | 'expired'; accessUntil: number } | null {
  if (now < sub.periodEnd || sub.status === 'expired') return null;
  if (sub.status === 'active') return { status: 'past_due', accessUntil: sub.periodEnd + GRACE };
  if (sub.status === 'canceling') return { status: 'expired', accessUntil: sub.periodEnd };
  if (sub.status === 'past_due' && now >= sub.periodEnd + GRACE)
    return { status: 'expired', accessUntil: sub.periodEnd + GRACE };
  return null;
}
