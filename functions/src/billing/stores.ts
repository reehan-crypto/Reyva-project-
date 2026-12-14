// App Store and Google Play subscriptions. The app buys through the store (Apple 3.1.1 and
// Google Play billing rules); the server asks the store itself what was bought and keeps
// subscriptions/{uid} in step, also when the store sends a renewal, cancel or refund notice.
// Settings in the functions environment (functions/.env, never in the repo):
//   APPLE_ISSUER_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY (In-App Purchase key, .p8 text),
//   APPLE_BUNDLE_ID, APPLE_SANDBOX=1 while testing; ANDROID_PACKAGE (Play service account
//   with "View financial data" + "Manage orders" runs the functions).
import { createHash, createSign } from 'node:crypto';

import { GoogleAuth } from 'google-auth-library';

import type { BillingConfig, Currency, PaidPlan } from './plans';
import { isPaidPlan } from './plans';

export class StoreNotReady extends Error {}

/** What a store says about one subscription. */
export type StoreState = {
  source: 'app_store' | 'google_play';
  /** Stays the same across renewals: links store notices to the person. */
  storeId: string;
  plan: PaidPlan;
  status: 'active' | 'canceling' | 'past_due' | 'expired';
  periodEnd: number;
  accessUntil: number;
  /** The person this purchase was made for (appAccountToken / obfuscated account id). */
  accountToken: string | null;
  /** The latest charge, for payment history. */
  lastCharge: { id: string; at: number; amount: number; currency: Currency | string } | null;
};

/**
 * The account token the app passes to the store with each purchase, so a purchase can only be
 * claimed by the person who made it. Apple wants a UUID; Google takes the same string.
 */
export function accountTokenFor(uid: string) {
  const h = createHash('sha256').update(`reyva:${uid}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const planFor = (productId: string, config: BillingConfig): PaidPlan | null => {
  const hit = Object.entries(config.products).find(([, id]) => id === productId)?.[0];
  return isPaidPlan(hit) ? hit : null;
};

// ---- Apple: App Store Server API -------------------------------------------------------

const b64url = (b: Buffer | string) => Buffer.from(b).toString('base64url');

function appleToken() {
  const {
    APPLE_ISSUER_ID: iss,
    APPLE_KEY_ID: kid,
    APPLE_PRIVATE_KEY: key,
    APPLE_BUNDLE_ID: bid,
  } = process.env;
  if (!iss || !kid || !key || !bid) throw new StoreNotReady('App Store keys are not set.');
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'ES256', kid, typ: 'JWT' }));
  const body = b64url(
    JSON.stringify({ iss, iat: now, exp: now + 15 * 60, aud: 'appstoreconnect-v1', bid }),
  );
  const sig = createSign('SHA256')
    .update(`${head}.${body}`)
    .sign({ key: key.replace(/\\n/g, '\n'), dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${b64url(sig)}`;
}

const appleBase = () =>
  process.env.APPLE_SANDBOX === '1'
    ? 'https://api.storekit-sandbox.itunes.apple.com'
    : 'https://api.storekit.itunes.apple.com';

async function apple<T>(path: string): Promise<T> {
  const res = await fetch(`${appleBase()}${path}`, {
    headers: { authorization: `Bearer ${appleToken()}` },
  });
  if (!res.ok) throw new Error(`App Store API ${res.status}`);
  return (await res.json()) as T;
}

/**
 * The payload of a JWS that came straight from Apple's API over HTTPS. (Payloads that arrive
 * any other way, like notifications, are only used to know what to ask Apple about.)
 */
export const jwsPayload = <T>(jws: string): T =>
  JSON.parse(Buffer.from(jws.split('.')[1] ?? '', 'base64url').toString('utf8')) as T;

type AppleTransaction = {
  transactionId: string;
  originalTransactionId: string;
  productId: string;
  purchaseDate: number;
  expiresDate?: number;
  appAccountToken?: string;
  price?: number; // milli-units
  currency?: string;
  revocationDate?: number;
};
type AppleRenewal = { autoRenewStatus?: number; gracePeriodExpiresDate?: number };

/** Looks up a subscription on the App Store from any of its transaction ids. */
export async function appleState(
  transactionId: string,
  config: BillingConfig,
): Promise<StoreState | null> {
  const { signedTransactionInfo } = await apple<{ signedTransactionInfo: string }>(
    `/inApps/v1/transactions/${encodeURIComponent(transactionId)}`,
  );
  const first = jwsPayload<AppleTransaction>(signedTransactionInfo);
  const all = await apple<{
    data: {
      lastTransactions: {
        originalTransactionId: string;
        status: number;
        signedTransactionInfo: string;
        signedRenewalInfo: string;
      }[];
    }[];
  }>(`/inApps/v1/subscriptions/${encodeURIComponent(first.originalTransactionId)}`);
  const last = all.data
    .flatMap((g) => g.lastTransactions)
    .find((t) => t.originalTransactionId === first.originalTransactionId);
  if (!last) return null;
  const tx = jwsPayload<AppleTransaction>(last.signedTransactionInfo);
  const renewal = jwsPayload<AppleRenewal>(last.signedRenewalInfo);
  const plan = planFor(tx.productId, config);
  if (!plan) return null;
  const periodEnd = tx.expiresDate ?? 0;
  // 1 active, 2 expired, 3 billing retry, 4 billing grace period, 5 revoked
  const status =
    last.status === 1
      ? renewal.autoRenewStatus === 1
        ? 'active'
        : 'canceling'
      : last.status === 4
        ? 'past_due'
        : 'expired';
  return {
    source: 'app_store',
    storeId: tx.originalTransactionId,
    plan,
    status: last.status === 3 ? 'past_due' : status,
    periodEnd,
    accessUntil:
      last.status === 4
        ? (renewal.gracePeriodExpiresDate ?? periodEnd)
        : (tx.revocationDate ?? periodEnd),
    accountToken: tx.appAccountToken ?? first.appAccountToken ?? null,
    lastCharge: {
      id: tx.transactionId,
      at: tx.purchaseDate,
      amount: (tx.price ?? 0) / 1000,
      currency: tx.currency ?? 'USD',
    },
  };
}

/** The original transaction id named in an App Store Server Notification (V2). */
export function appleNoticeTransaction(body: unknown): string | null {
  const signed = (body as { signedPayload?: unknown } | null)?.signedPayload;
  if (typeof signed !== 'string') return null;
  const n = jwsPayload<{ data?: { signedTransactionInfo?: string } }>(signed);
  const info = n.data?.signedTransactionInfo;
  return info ? (jwsPayload<AppleTransaction>(info).originalTransactionId ?? null) : null;
}

// ---- Google Play Developer API -----------------------------------------------------------

const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/androidpublisher'] });

/** Looks up a Play subscription from its purchase token. */
export async function googleState(
  purchaseToken: string,
  config: BillingConfig,
): Promise<StoreState | null> {
  const pkg = process.env.ANDROID_PACKAGE;
  if (!pkg) throw new StoreNotReady('ANDROID_PACKAGE is not set.');
  const client = await auth.getClient();
  const url =
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}` +
    `/purchases/subscriptionsv2/tokens/${encodeURIComponent(purchaseToken)}`;
  const { data } = await client.request<{
    subscriptionState?: string;
    latestOrderId?: string;
    startTime?: string;
    lineItems?: {
      productId: string;
      expiryTime?: string;
      autoRenewingPlan?: {
        autoRenewEnabled?: boolean;
        recurringPrice?: { currencyCode?: string; units?: string; nanos?: number };
      };
    }[];
    externalAccountIdentifiers?: { obfuscatedExternalAccountId?: string };
  }>({ url });
  const item = data.lineItems?.[0];
  const plan = item && planFor(item.productId, config);
  if (!item || !plan || data.subscriptionState === 'SUBSCRIPTION_STATE_PENDING') return null;
  const periodEnd = item.expiryTime ? Date.parse(item.expiryTime) : 0;
  const state = data.subscriptionState;
  const status =
    state === 'SUBSCRIPTION_STATE_ACTIVE'
      ? item.autoRenewingPlan?.autoRenewEnabled === false
        ? 'canceling'
        : 'active'
      : state === 'SUBSCRIPTION_STATE_CANCELED'
        ? 'canceling'
        : state === 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD'
          ? 'past_due'
          : 'expired';
  const price = item.autoRenewingPlan?.recurringPrice;
  return {
    source: 'google_play',
    storeId: purchaseToken,
    plan,
    status,
    periodEnd,
    accessUntil: periodEnd,
    accountToken: data.externalAccountIdentifiers?.obfuscatedExternalAccountId ?? null,
    lastCharge: data.latestOrderId
      ? {
          id: data.latestOrderId,
          at: Date.now(),
          amount: Number(price?.units ?? 0) + (price?.nanos ?? 0) / 1e9,
          currency: price?.currencyCode ?? 'USD',
        }
      : null,
  };
}

/** The purchase token in a Play real-time developer notification (Pub/Sub message). */
export function googleNoticeToken(message: unknown): string | null {
  const token = (message as { subscriptionNotification?: { purchaseToken?: unknown } } | null)
    ?.subscriptionNotification?.purchaseToken;
  return typeof token === 'string' ? token : null;
}
