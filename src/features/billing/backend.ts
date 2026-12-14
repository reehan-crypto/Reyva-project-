import type {
  BillingSettings,
  LikesTeaser,
  PaidPlanId,
  Payment,
  Subscription,
  Usage,
} from './types';

/**
 * Billing data. Firebase on phones built with the Firebase config (plans come from the App
 * Store / Google Play, checked by the server); an in-memory demo for the web preview.
 * The app never marks itself as paid: only the billing functions write plans and payments.
 */
export interface BillingBackend {
  onSubscription(uid: string, cb: (s: Subscription | null) => void): () => void;
  /** Payment history, newest first. */
  onPayments(uid: string, cb: (p: Payment[]) => void): () => void;
  onSettings(cb: (s: BillingSettings) => void): () => void;
  onUsage(uid: string, cb: (u: Usage | null) => void): () => void;
  /** The store's own price text for each plan ("$9.99"), when the store is reachable. */
  storePrices(settings: BillingSettings): Promise<Partial<Record<PaidPlanId, string>>>;
  /** Buys or switches plan in the App Store / Google Play. Throws BillingCancelled if backed out. */
  buy(
    uid: string,
    plan: PaidPlanId,
    settings: BillingSettings,
    current: Subscription | null,
  ): Promise<void>;
  /** Restores store purchases on this phone (new phone, reinstall). */
  restore(uid: string): Promise<void>;
  /** Website plans (BML / MIB): cancel at the end of the month, or keep after all. */
  cancel(): Promise<void>;
  resume(): Promise<void>;
  /** Store plans are changed and cancelled in the store's own subscription settings. */
  manageInStore(source: 'app_store' | 'google_play', productId?: string): Promise<void>;
  /** How many people like you (unanswered) and a few blurred faces, for the upgrade sheet. */
  likesTeaser(uid: string): Promise<LikesTeaser>;
}

export class BillingCancelled extends Error {}
