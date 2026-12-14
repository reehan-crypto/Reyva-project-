import { useEffect, useState } from 'react';

import { backend } from '@/features/data';

import type { BillingBackend } from './backend';
import { demoBilling } from './demoBilling';
import { allowance, currentPlan, DEFAULT_SETTINGS, planWith, plansWith } from './plans';
import type {
  BillingSettings,
  GatewayInfo,
  LikesTeaser,
  PaidPlanId,
  Payment,
  Subscription,
  Usage,
} from './types';

// Same switch as the rest of the app's data.
export const billing: BillingBackend =
  backend.mode === 'firebase'
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('./firebaseBilling').firebaseBilling
    : demoBilling;

/** BML and MIB take payments on the Reyva website once merchant approval and testing are done. */
export const GATEWAYS: GatewayInfo[] = [
  {
    id: 'bml',
    name: 'Bank of Maldives',
    detail: 'Visa, Mastercard, Amex or BML card',
    currencies: ['MVR', 'USD'],
    live: false,
  },
  {
    id: 'mib',
    name: 'Maldives Islamic Bank',
    detail: 'MIB card or Faisa',
    currencies: ['MVR', 'USD'],
    live: false,
  },
];

/** Subscribes while mounted; re-subscribes when `key` changes. */
function useLive<T>(initial: T, subscribe: (cb: (v: T) => void) => () => void, key: string): T {
  const [state, setState] = useState<{ key: string; value: T }>({ key, value: initial });
  useEffect(() => subscribe((value) => setState({ key, value })), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return state.key === key ? state.value : initial;
}

/** The person's plan (live). Undefined while loading, null on Free. */
export const useSubscription = (uid: string) =>
  useLive<Subscription | null | undefined>(undefined, (cb) => billing.onSubscription(uid, cb), uid);
export const usePayments = (uid: string) =>
  useLive<Payment[]>([], (cb) => billing.onPayments(uid, cb), uid);
export const useSettings = () =>
  useLive<BillingSettings>(DEFAULT_SETTINGS, (cb) => billing.onSettings(cb), 'settings');
export const useUsage = (uid: string) =>
  useLive<Usage | null>(null, (cb) => billing.onUsage(uid, cb), uid);

/** The current time, refreshed every minute (keeps renders pure). */
export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

/** Plans with the team's numbers, and the person's current one. */
export function usePlans(uid: string) {
  const settings = useSettings();
  const sub = useSubscription(uid);
  const now = useNow();
  const mine = currentPlan(sub ?? null, now);
  return {
    settings,
    sub,
    now,
    mine,
    plans: plansWith(settings.limits),
    plan: planWith(mine, settings.limits),
  };
}

/** Swipes and Super Likes left today (live). swipesLeft null = unlimited. */
export function useAllowance(uid: string) {
  const { settings, mine, now } = usePlans(uid);
  const usage = useUsage(uid);
  return { ...allowance(usage, settings.limits[mine], now), plan: mine, now, settings };
}

/** The store's price text per plan ("$9.99"), or the team's USD price when the store can't say. */
export function useStorePrices(settings: BillingSettings) {
  const [prices, setPrices] = useState<Partial<Record<PaidPlanId, string>>>({});
  useEffect(() => {
    let live = true;
    billing
      .storePrices(settings)
      .then((p) => live && setPrices(p))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [settings]);
  return prices;
}

/** Who likes you (blurred) for the top of the upgrade sheet; loads when `open` turns true. */
export function useLikesTeaser(uid: string, open: boolean) {
  const [teaser, setTeaser] = useState<LikesTeaser | null>(null);
  useEffect(() => {
    if (!open) return;
    let live = true;
    billing
      .likesTeaser(uid)
      .then((t) => live && setTeaser(t))
      .catch(() => live && setTeaser({ count: 0, faces: [] }));
    return () => {
      live = false;
    };
  }, [uid, open]);
  return teaser;
}

/** "Free", "Advanced"… for the My profile row. */
export function usePlanLabel(uid: string) {
  const { plan } = usePlans(uid);
  return plan.name;
}
