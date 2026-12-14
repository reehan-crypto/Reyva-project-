import { DEMO_LIKES_YOU, DEMO_PEOPLE } from '@/features/data/demoData';

import type { BillingBackend } from './backend';
import { currentPlan, DEFAULT_SETTINGS, formatPrice, nextUsage } from './plans';
import type { BillingSettings, PaidPlanId, Payment, Subscription, Usage } from './types';

// Demo billing for the web preview: one subscription, its payments and today's swipes, in
// memory. Purchases pretend the store said yes.
const DAY = 24 * 60 * 60 * 1000;
let sub: Subscription | null = null;
let payments: Payment[] = [];
let usage: Usage | null = null;
const settings: BillingSettings = { ...DEFAULT_SETTINGS, storesLive: true };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const watch = <T>(read: () => T, cb: (v: T) => void) => {
  const l = () => cb(read());
  listeners.add(l);
  l();
  return () => void listeners.delete(l);
};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ref = () => `RV-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

/** The demo person's plan right now (the demo backend's Likes you, Boost and Quick Meet). */
export const demoPlan = () => currentPlan(sub, Date.now());

/** Demo Home: counts a swipe like the server rules do (the rules refuse past the limit). */
export function recordDemoSwipe(star: boolean, note = false) {
  usage = nextUsage(usage, star, Date.now(), note);
  emit();
}

export const demoBilling: BillingBackend = {
  onSubscription: (_uid, cb) => watch(() => sub, cb),
  onPayments: (_uid, cb) => watch(() => payments, cb),
  onSettings: (cb) => watch(() => settings, cb),
  onUsage: (_uid, cb) => watch(() => usage, cb),
  async likesTeaser() {
    const likers = DEMO_PEOPLE.filter((p) => DEMO_LIKES_YOU.has(p.uid));
    return { count: likers.length, faces: likers.slice(0, 4).map((p) => p.photos[0]) };
  },
  async storePrices(s) {
    // Apple's Maldives storefront charges in USD.
    return {
      standard: formatPrice(s.prices.standard.USD, 'USD'),
      advanced: formatPrice(s.prices.advanced.USD, 'USD'),
      professional: formatPrice(s.prices.professional.USD, 'USD'),
    };
  },
  async buy(_uid, plan: PaidPlanId) {
    await wait(900);
    const now = Date.now();
    sub = {
      plan,
      status: 'active',
      source: 'app_store',
      currency: 'USD',
      amount: settings.prices[plan].USD,
      startedAt: sub && now < sub.accessUntil ? sub.startedAt : now,
      periodEnd: now + 30 * DAY,
      accessUntil: now + 30 * DAY,
    };
    payments = [
      {
        id: ref(),
        at: now,
        plan,
        amount: settings.prices[plan].USD,
        currency: 'USD',
        source: 'app_store',
        status: 'paid',
        reference: `${Math.floor(Math.random() * 1e15)}`,
      },
      ...payments,
    ];
    emit();
  },
  async restore() {
    await wait(600);
  },
  async cancel() {
    await wait(600);
    if (sub) sub = { ...sub, status: 'canceling', accessUntil: sub.periodEnd };
    emit();
  },
  async resume() {
    await wait(600);
    if (sub) sub = { ...sub, status: 'active' };
    emit();
  },
  async manageInStore() {
    // Preview: pretend the person turned auto-renew off or back on in the store.
    await wait(600);
    if (sub) sub = { ...sub, status: sub.status === 'canceling' ? 'active' : 'canceling' };
    emit();
  },
};

/** Preview only: start from a sample state. */
export function setDemoBilling(kind: 'free' | 'advanced' | 'canceling' | 'out-of-swipes') {
  const now = Date.now();
  if (kind === 'out-of-swipes') {
    sub = null;
    payments = [];
    usage = { ...nextUsage(null, false, now), swipes: settings.limits.free.swipesPerDay ?? 0 };
  } else if (kind === 'free') {
    sub = null;
    payments = [];
    usage = null;
  } else {
    const end = now + 15 * DAY;
    sub = {
      plan: 'advanced',
      status: kind === 'canceling' ? 'canceling' : 'active',
      source: 'bml',
      currency: 'MVR',
      amount: 250,
      startedAt: now - 75 * DAY,
      periodEnd: end,
      accessUntil: end,
    };
    const pay = (id: string, days: number, amount: number, extra: Partial<Payment> = {}) => ({
      id,
      at: now - days * DAY,
      plan: 'advanced' as const,
      amount,
      currency: 'MVR',
      source: 'bml' as const,
      status: 'paid' as const,
      reference: `RV-${id.toUpperCase()}8K2D`,
      ...extra,
    });
    payments = [
      pay('p3', 15, 250),
      pay('p2', 45, 175),
      pay('p1', 46, 175, { status: 'failed', source: 'mib' }),
      pay('p0', 75, 150, { plan: 'standard' }),
    ];
  }
  emit();
}
