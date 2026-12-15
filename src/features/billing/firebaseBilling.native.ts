import {
  collection,
  doc,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
} from '@react-native-firebase/firestore';
import { getFunctions, httpsCallable } from '@react-native-firebase/functions';
import * as IAP from 'expo-iap';
import { Linking, Platform } from 'react-native';

import { connectEmulatorsIfSet } from '@/features/data/emulator';

import { BillingCancelled, type BillingBackend } from './backend';
import { DEFAULT_SETTINGS, PLAN_IDS } from './plans';
import type { BillingSettings, DailyLimits, PlanId, Subscription } from './types';

connectEmulatorsIfSet();

const db = () => getFirestore();
const call = (name: string) => httpsCallable(getFunctions(), name);
type Ts = { toMillis?: () => number } | null | undefined;
const millis = (t: unknown) => (t as Ts)?.toMillis?.() ?? 0;

function toSettings(d: Record<string, unknown> | undefined): BillingSettings {
  if (!d) return DEFAULT_SETTINGS;
  const limits = (d.limits ?? {}) as Record<
    string,
    { swipesPerDay: number; superLikesPerDay: number; notesPerDay?: number }
  >;
  const stores = (d.stores ?? {}) as Record<string, { enabled?: boolean }>;
  return {
    prices: { ...DEFAULT_SETTINGS.prices, ...(d.prices as object) },
    limits: Object.fromEntries(
      PLAN_IDS.map((id) => {
        const l = limits[id];
        const v: DailyLimits = l
          ? {
              swipesPerDay: l.swipesPerDay < 0 ? null : l.swipesPerDay,
              superLikesPerDay: l.superLikesPerDay,
              notesPerDay: l.notesPerDay ?? DEFAULT_SETTINGS.limits[id].notesPerDay,
            }
          : DEFAULT_SETTINGS.limits[id];
        return [id, v];
      }),
    ) as Record<PlanId, DailyLimits>,
    products: { ...DEFAULT_SETTINGS.products, ...(d.products as object) },
    storesLive: !!(Platform.OS === 'ios' ? stores.appStore?.enabled : stores.googlePlay?.enabled),
  };
}

let connected: Promise<unknown> | null = null;
const connect = () =>
  (connected ??= IAP.initConnection().catch((e) => {
    connected = null;
    throw e;
  }));

/** Tells the server about a store purchase; it checks with the store and starts the plan. */
async function verify(purchase: IAP.Purchase) {
  await call('verifyStorePurchase')(
    Platform.OS === 'ios'
      ? { platform: 'ios', transactionId: purchase.id }
      : { platform: 'android', purchaseToken: purchase.purchaseToken },
  );
  await IAP.finishTransaction({ purchase, isConsumable: false });
}

/** Firebase billing: plans from subscriptions/{uid}, bought in the App Store / Google Play. */
export const firebaseBilling: BillingBackend = {
  onSubscription(uid, cb) {
    return onSnapshot(doc(db(), 'subscriptions', uid), (snap) => {
      const d = snap.data();
      cb(
        d
          ? ({
              plan: d.plan,
              status: d.status,
              source: d.source,
              currency: d.currency,
              amount: d.amount,
              startedAt: millis(d.startedAt),
              periodEnd: millis(d.periodEnd),
              accessUntil: millis(d.accessUntil),
            } as Subscription)
          : null,
      );
    });
  },
  onPayments(uid, cb) {
    const q = query(
      collection(db(), 'subscriptions', uid, 'payments'),
      orderBy('at', 'desc'),
      limit(50),
    );
    return onSnapshot(q, (snap) =>
      cb(
        snap.docs.map((p) => {
          const d = p.data();
          return {
            id: p.id,
            at: millis(d.at),
            plan: d.plan,
            amount: d.amount,
            currency: d.currency,
            source: d.source,
            status: d.status,
            reference: d.reference ?? p.id,
            ...(typeof d.note === 'string' ? { note: d.note } : {}),
          };
        }),
      ),
    );
  },
  onSettings(cb) {
    return onSnapshot(
      doc(db(), 'config', 'billing'),
      (snap) => cb(toSettings(snap.data())),
      () => cb(DEFAULT_SETTINGS),
    );
  },
  onUsage(uid, cb) {
    return onSnapshot(doc(db(), 'usage', uid), (snap) => {
      const d = snap.data();
      cb(d ? { day: d.day, swipes: d.swipes, stars: d.stars } : null);
    });
  },
  async storePrices(settings) {
    if (!settings.storesLive) return {};
    await connect();
    const skus = Object.values(settings.products);
    const products = ((await IAP.fetchProducts({ skus, type: 'subs' })) ?? []) as IAP.Product[];
    const out: Record<string, string> = {};
    for (const [plan, sku] of Object.entries(settings.products)) {
      const p = products.find((x) => x.id === sku);
      if (p) out[plan] = p.displayPrice;
    }
    return out;
  },
  async likesTeaser() {
    const r = await call('likesYouTeaser')({});
    const d = r.data as { count?: number; faces?: string[] };
    return { count: d.count ?? 0, faces: d.faces ?? [] };
  },
  async buy(uid, plan, settings, current) {
    if (!settings.storesLive) throw new Error('Subscriptions are not available yet.');
    await connect();
    const sku = settings.products[plan];
    const products = ((await IAP.fetchProducts({ skus: [sku], type: 'subs' })) ??
      []) as IAP.ProductSubscription[];
    const product = products[0];
    if (!product) throw new Error('This plan is not available in the store yet.');
    const { data } = await call('billingAccountToken')({});
    const token = (data as { token: string }).token;
    const offer = product.subscriptionOffers?.find((o) => o.offerTokenAndroid)?.offerTokenAndroid;
    const old =
      current?.source === 'google_play' && current.plan !== plan
        ? settings.products[current.plan]
        : null;

    await new Promise<void>((resolve, reject) => {
      const done = IAP.purchaseUpdatedListener((purchase) => {
        if (purchase.productId !== sku) return;
        stop();
        verify(purchase).then(resolve, reject);
      });
      const failed = IAP.purchaseErrorListener((e) => {
        stop();
        reject(
          e.code === IAP.ErrorCode.UserCancelled ? new BillingCancelled() : new Error(e.message),
        );
      });
      const stop = () => {
        done.remove();
        failed.remove();
      };
      IAP.requestPurchase({
        type: 'subs',
        request: {
          // Apple moves people between plans of one subscription group by itself.
          apple: { sku, appAccountToken: token },
          google: {
            skus: [sku],
            obfuscatedAccountId: token,
            subscriptionOffers: offer ? [{ sku, offerToken: offer }] : [],
            ...(old
              ? {
                  subscriptionProductReplacementParams: {
                    oldProductId: old,
                    replacementMode: 'charge-prorated-price',
                  },
                }
              : {}),
          },
        },
      }).catch((e: unknown) => {
        stop();
        reject(e instanceof Error ? e : new Error('The store could not start the purchase.'));
      });
    });
  },
  async restore() {
    await connect();
    const purchases = await IAP.getAvailablePurchases();
    for (const p of purchases) await verify(p).catch(() => undefined);
  },
  async cancel() {
    await call('cancelSubscription')({});
  },
  async resume() {
    await call('resumeSubscription')({});
  },
  async manageInStore(source, productId) {
    const url =
      source === 'app_store'
        ? 'https://apps.apple.com/account/subscriptions'
        : `https://play.google.com/store/account/subscriptions${productId ? `?sku=${productId}` : ''}`;
    await Linking.openURL(url);
  },
};
