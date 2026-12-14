// Billing: website checkout (BML / MIB, off until approved), App Store / Google Play
// subscriptions, cancel and resume, and the hourly check that ends finished months.
// Only these functions write subscriptions/{uid}, its payments and orders; the app and the
// website only read them, so nobody can give themselves a plan.
import { FieldValue, getFirestore, Timestamp, type Transaction } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { HttpsError, onCall, onRequest, type CallableRequest } from 'firebase-functions/v2/https';
import { onMessagePublished } from 'firebase-functions/v2/pubsub';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';

import { GatewayNotReady, gatewayFor, inEmulator } from './gateways';
import {
  afterPeriod,
  checkoutQuote,
  FEATURES,
  GRACE,
  isCurrency,
  isPaidPlan,
  PERIOD,
  withDefaults,
  type BillingConfig,
  type CurrentSub,
  type GatewayId,
  type Source,
} from './plans';
import {
  accountTokenFor,
  appleNoticeTransaction,
  appleState,
  googleNoticeToken,
  googleState,
  StoreNotReady,
  type StoreState,
} from './stores';

const db = () => getFirestore();
const subRef = (uid: string) => db().doc(`subscriptions/${uid}`);
const GATEWAY_SOURCES: Source[] = ['bml', 'mib', 'test', 'transfer'];
const ts = (ms: number) => Timestamp.fromMillis(ms);
const ms = (t: unknown) => (t instanceof Timestamp ? t.toMillis() : typeof t === 'number' ? t : 0);

export async function loadConfig(): Promise<BillingConfig> {
  const snap = await db().doc('config/billing').get();
  return withDefaults(snap.data() as Partial<BillingConfig> | undefined);
}

function toCurrent(data: FirebaseFirestore.DocumentData | undefined): CurrentSub | null {
  if (!data) return null;
  return {
    plan: data.plan,
    status: data.status,
    currency: data.currency,
    amount: data.amount,
    periodEnd: ms(data.periodEnd),
    accessUntil: ms(data.accessUntil),
    source: data.source,
  };
}

function signedIn(req: CallableRequest): string {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
  return req.auth.uid;
}

const STORE_MANAGED =
  'This plan was bought in the App Store or Google Play. Change or cancel it there.';

/** Where the gateway sends people back after paying: the website checkout page. */
function returnUrl(config: BillingConfig, orderId: string) {
  const site =
    config.siteUrl ||
    (inEmulator() ? 'http://127.0.0.1:5000' : `https://${process.env.GCLOUD_PROJECT}.web.app`);
  const back = `${site.replace(/\/$/, '')}/checkout/?order=${encodeURIComponent(orderId)}`;
  return inEmulator() ? `${back}&emulator=1` : back;
}

/** Website checkout: makes an order for the price the server works out, then the payment page. */
export const startCheckout = onCall(async (req) => {
  const uid = signedIn(req);
  const { plan, currency, gateway } = (req.data ?? {}) as Record<string, unknown>;
  if (!isPaidPlan(plan) || !isCurrency(currency))
    throw new HttpsError('invalid-argument', 'Pick a plan and a currency.');
  if (gateway !== 'bml' && gateway !== 'mib' && gateway !== 'test' && gateway !== 'transfer')
    throw new HttpsError('invalid-argument', 'Pick a way to pay.');
  const config = await loadConfig();
  const transfer = gateway === 'transfer';
  const bank = config.bankTransfer;
  const account = currency === 'MVR' ? bank.accountMVR : bank.accountUSD;
  const gw = transfer ? null : gatewayFor(gateway, config);
  if (transfer ? !bank.enabled || !account : !gw)
    throw new HttpsError('failed-precondition', 'This way to pay is not available yet.');
  if (gw && !gw.currencies.includes(currency))
    throw new HttpsError('failed-precondition', `This way to pay doesn't take ${currency}.`);

  const now = Date.now();
  const current = toCurrent((await subRef(uid).get()).data());
  if (current && current.accessUntil > now && !GATEWAY_SOURCES.includes(current.source))
    throw new HttpsError('failed-precondition', STORE_MANAGED);
  let quote;
  try {
    quote = checkoutQuote(current, plan, currency, config, now);
  } catch {
    throw new HttpsError(
      'failed-precondition',
      'You can move to a lower plan when your current month ends.',
    );
  }
  // A new checkout replaces any bank transfer still waiting for its slip.
  const waiting = await db()
    .collection('orders')
    .where('uid', '==', uid)
    .where('status', '==', 'awaiting_slip')
    .get();
  await Promise.all(waiting.docs.map((d) => d.ref.update({ status: 'cancelled' })));
  const order = db().collection('orders').doc();
  await order.set({
    uid,
    plan,
    currency,
    kind: quote.kind,
    price: quote.price,
    credit: quote.credit,
    amount: quote.due,
    gateway,
    status: transfer ? 'awaiting_slip' : 'pending',
    createdAt: FieldValue.serverTimestamp(),
  });
  if (transfer || !gw) {
    // The member pays into Reyva's account, quoting this reference, then uploads the slip.
    return {
      orderId: order.id,
      ...quote,
      transfer: {
        bank: bank.bank,
        accountName: bank.accountName,
        account,
        reference: transferReference(order.id),
      },
    };
  }
  try {
    const payment = await gw.createPayment({
      orderId: order.id,
      amount: quote.due,
      currency,
      returnUrl: returnUrl(config, order.id),
    });
    await order.update({ ref: payment.ref });
    return { orderId: order.id, url: payment.url, ...quote };
  } catch (e) {
    await order.update({ status: 'error' });
    if (e instanceof GatewayNotReady)
      throw new HttpsError('failed-precondition', 'This way to pay is not available yet.');
    throw new HttpsError('unavailable', 'The bank could not start the payment. Try again.');
  }
});

/**
 * Checks an order with its gateway and, once paid, starts or extends the plan. Safe to run more
 * than once (return page, bank callback and retries all land here).
 */
export async function settleOrder(orderId: string): Promise<string> {
  const ref = db().doc(`orders/${orderId}`);
  const first = (await ref.get()).data();
  if (!first) return 'not-found';
  if (first.status !== 'pending') return first.status as string;
  const config = await loadConfig();
  const gw = gatewayFor(first.gateway as GatewayId, config);
  if (!gw || !first.ref) return 'pending';
  const state = await gw.status(first.ref as string);
  if (state === 'pending') return 'pending';
  return completeOrder(orderId, state, ['pending']);
}

/** The short code a member writes on a bank transfer so the team can match it: "RV-AB12CD34". */
export const transferReference = (orderId: string) => `RV-${orderId.slice(0, 8).toUpperCase()}`;

/**
 * Records how an order ended (paid or failed) and, when paid, starts or extends the plan.
 * Runs once per order: `from` lists the statuses the order may still be in.
 */
export async function completeOrder(
  orderId: string,
  state: 'paid' | 'failed',
  from: string[],
  note?: string,
): Promise<string> {
  const ref = db().doc(`orders/${orderId}`);
  return db().runTransaction(async (tx) => {
    const order = (await tx.get(ref)).data();
    if (!order) return 'not-found';
    if (!from.includes(order.status)) return order.status as string;
    const uid = order.uid as string;
    const sRef = subRef(uid);
    const prevData = (await tx.get(sRef)).data();
    const current = toCurrent(prevData);
    const payment = sRef.collection('payments').doc(orderId);
    const record = {
      at: FieldValue.serverTimestamp(),
      plan: order.plan,
      amount: order.amount,
      currency: order.currency,
      source: order.gateway,
      reference: order.ref ?? transferReference(orderId),
    };
    if (state === 'failed') {
      tx.update(ref, { status: 'failed', ...(note ? { note } : {}) });
      tx.set(payment, { ...record, status: 'failed', ...(note ? { note } : {}) });
      return 'failed';
    }
    const now = Date.now();
    const live = current && current.accessUntil > now && current.status !== 'expired';
    const periodEnd =
      order.kind === 'renew' && live ? Math.max(now, current.periodEnd) + PERIOD : now + PERIOD;
    const prev = live ? prevData : undefined;
    tx.set(sRef, {
      plan: order.plan,
      status: 'active',
      source: order.gateway,
      currency: order.currency,
      amount: order.price,
      startedAt: prev?.startedAt ?? FieldValue.serverTimestamp(),
      periodEnd: ts(periodEnd),
      accessUntil: ts(periodEnd),
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.update(ref, { status: 'paid', paidAt: FieldValue.serverTimestamp() });
    tx.set(payment, { ...record, status: 'paid' });
    return 'paid';
  });
}

// ---- Bank transfer with a payment slip (website) ----------------------------------------

const SLIP_TYPES = /^(image\/(jpeg|png|webp|heic)|application\/pdf)$/;

/**
 * The member uploaded the slip (Storage slips/{uid}/{orderId}/…) and taps Submit: the order
 * waits for the team, who get an email (Firestore `mail` collection, sent by the Trigger Email
 * extension) and see it in the admin page → Payments.
 */
export const submitSlip = onCall(async (req) => {
  const uid = signedIn(req);
  const { orderId, path, note } = (req.data ?? {}) as Record<string, unknown>;
  if (typeof orderId !== 'string' || !/^[A-Za-z0-9]{1,40}$/.test(orderId))
    throw new HttpsError('invalid-argument', 'Unknown order.');
  if (
    typeof path !== 'string' ||
    !path.startsWith(`slips/${uid}/${orderId}/`) ||
    path.includes('..')
  )
    throw new HttpsError('invalid-argument', 'Upload the payment slip first.');
  const ref = db().doc(`orders/${orderId}`);
  const order = (await ref.get()).data();
  if (!order || order.uid !== uid) throw new HttpsError('not-found', 'Unknown order.');
  if (order.status !== 'awaiting_slip')
    throw new HttpsError('failed-precondition', 'This payment was already sent for checking.');
  const file = getStorage().bucket().file(path);
  const [exists] = await file.exists();
  if (!exists) throw new HttpsError('invalid-argument', 'Upload the payment slip first.');
  const [meta] = await file.getMetadata();
  if (!SLIP_TYPES.test(String(meta.contentType)) || Number(meta.size) > 10 * 1024 * 1024)
    throw new HttpsError('invalid-argument', 'The slip must be a photo or PDF under 10 MB.');
  const payerNote = typeof note === 'string' ? note.slice(0, 200) : '';
  const reference = transferReference(orderId);

  await db().runTransaction(async (tx) => {
    const fresh = (await tx.get(ref)).data();
    if (fresh?.status !== 'awaiting_slip')
      throw new HttpsError('failed-precondition', 'This payment was already sent for checking.');
    tx.update(ref, {
      status: 'review',
      slipPath: path,
      payerNote,
      submittedAt: FieldValue.serverTimestamp(),
    });
    tx.set(subRef(uid).collection('payments').doc(orderId), {
      at: FieldValue.serverTimestamp(),
      plan: order.plan,
      amount: order.amount,
      currency: order.currency,
      source: 'transfer',
      reference,
      status: 'pending',
    });
  });

  // Email the team (addresses kept private in config/billingPrivate).
  const to = ((await db().doc('config/billingPrivate').get()).data()?.notifyEmails ??
    []) as string[];
  if (to.length) {
    const profile = (await db().doc(`users/${uid}`).get()).data();
    let attachments: { filename: string; path: string }[] = [];
    try {
      const [url] = await file.getSignedUrl({
        action: 'read',
        expires: Date.now() + 7 * 86_400_000,
      });
      attachments = [{ filename: path.split('/').pop() ?? 'slip', path: url }];
    } catch {
      // Emulator, or the functions account can't sign URLs: the slip is still in the admin page.
    }
    const lines = [
      `${profile?.name ?? 'A member'} sent a bank transfer slip.`,
      `Plan: ${order.plan}, ${order.currency} ${order.amount}`,
      `Reference: ${reference}`,
      payerNote ? `Note: ${payerNote}` : '',
      'Approve or reject it in the Reyva admin page → Payments.',
    ].filter(Boolean);
    await db()
      .collection('mail')
      .add({
        to,
        message: {
          subject: `Reyva payment slip ${reference} (${order.currency} ${order.amount})`,
          text: lines.join('\n'),
        },
        ...(attachments.length ? { attachments } : {}),
        orderId,
      });
  }
  return { status: 'review', reference };
});

/** Admin page → Payments: approve (the plan starts now) or reject (with a reason) a slip. */
export const reviewSlip = onCall(async (req) => {
  signedIn(req);
  if (req.auth?.token.admin !== true) throw new HttpsError('permission-denied', 'Admins only.');
  const { orderId, approve, reason } = (req.data ?? {}) as Record<string, unknown>;
  if (typeof orderId !== 'string' || !/^[A-Za-z0-9]{1,40}$/.test(orderId))
    throw new HttpsError('invalid-argument', 'Unknown order.');
  const note =
    typeof reason === 'string' && reason.trim() ? reason.trim().slice(0, 200) : undefined;
  if (approve !== true && !note)
    throw new HttpsError('invalid-argument', 'Say why the slip was not accepted.');
  const before = (await db().doc(`orders/${orderId}`).get()).data();
  if (!before) throw new HttpsError('not-found', 'Unknown order.');
  if (before.status !== 'review')
    throw new HttpsError('failed-precondition', 'This slip was already reviewed.');
  const status = await completeOrder(
    orderId,
    approve === true ? 'paid' : 'failed',
    ['review'],
    note,
  );
  if (status !== (approve === true ? 'paid' : 'failed'))
    throw new HttpsError('failed-precondition', 'This slip was already reviewed.');
  await db().doc(`orders/${orderId}`).update({
    reviewedBy: req.auth!.uid,
    reviewedAt: FieldValue.serverTimestamp(),
  });
  return { status };
});

/** The website checkout page calls this when the person comes back from the bank. */
export const confirmCheckout = onCall(async (req) => {
  const uid = signedIn(req);
  const orderId = (req.data as { orderId?: unknown } | null)?.orderId;
  if (typeof orderId !== 'string' || !/^[A-Za-z0-9]{1,40}$/.test(orderId))
    throw new HttpsError('invalid-argument', 'Unknown order.');
  const order = (await db().doc(`orders/${orderId}`).get()).data();
  if (!order || order.uid !== uid) throw new HttpsError('not-found', 'Unknown order.');
  return { status: await settleOrder(orderId) };
});

/**
 * The bank's callback (BML webhook / MIB notify URL): /paymentCallback?order=<id>. It carries no
 * trust: the order is checked with the gateway itself before anything changes.
 */
export const paymentCallback = onRequest(async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const id = String(req.query.order ?? body.localId ?? body.order ?? '');
  if (!/^[A-Za-z0-9]{1,40}$/.test(id)) {
    res.status(400).send('bad order');
    return;
  }
  const status = await settleOrder(id).catch(() => 'error');
  res.status(status === 'error' ? 500 : 200).send(status);
});

/** Cancel: keeps the plan until the end of the paid month (website plans only). */
export const cancelSubscription = onCall(async (req) => {
  const uid = signedIn(req);
  return db().runTransaction(async (tx) => {
    const sub = toCurrent((await tx.get(subRef(uid))).data());
    if (!sub || sub.status === 'expired' || sub.accessUntil <= Date.now())
      throw new HttpsError('failed-precondition', 'You have no plan to cancel.');
    if (!GATEWAY_SOURCES.includes(sub.source))
      throw new HttpsError('failed-precondition', STORE_MANAGED);
    if (sub.status === 'canceling') return { status: 'canceling' };
    tx.update(subRef(uid), {
      status: 'canceling',
      accessUntil: ts(sub.periodEnd),
      canceledAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { status: 'canceling' };
  });
});

/** Keep my plan: undoes a cancel before the month ends. */
export const resumeSubscription = onCall(async (req) => {
  const uid = signedIn(req);
  return db().runTransaction(async (tx) => {
    const sub = toCurrent((await tx.get(subRef(uid))).data());
    if (!sub || sub.status !== 'canceling' || sub.periodEnd <= Date.now())
      throw new HttpsError('failed-precondition', 'There is no cancelled plan to keep.');
    if (!GATEWAY_SOURCES.includes(sub.source))
      throw new HttpsError('failed-precondition', STORE_MANAGED);
    tx.update(subRef(uid), {
      status: 'active',
      canceledAt: FieldValue.delete(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { status: 'active' };
  });
});

// ---- App Store / Google Play ------------------------------------------------------------

const linkRef = (source: string, storeId: string) =>
  db().doc(`storeLinks/${source}_${storeId.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 900)}`);

/** Writes what the store says into subscriptions/{uid} and its payment history. */
export async function applyStoreState(uid: string, s: StoreState, tx?: Transaction) {
  const run = async (t: Transaction) => {
    const sRef = subRef(uid);
    const prev = (await t.get(sRef)).data();
    const pay = s.lastCharge
      ? sRef.collection('payments').doc(`${s.source}_${s.lastCharge.id}`)
      : null;
    const known = pay ? (await t.get(pay)).exists : true;
    t.set(sRef, {
      plan: s.plan,
      status: s.status,
      source: s.source,
      storeId: s.storeId,
      currency: s.lastCharge?.currency ?? prev?.currency ?? 'USD',
      amount: s.lastCharge?.amount ?? prev?.amount ?? 0,
      startedAt: prev?.startedAt ?? FieldValue.serverTimestamp(),
      periodEnd: ts(s.periodEnd),
      accessUntil: ts(s.accessUntil),
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (pay && !known && s.lastCharge) {
      t.set(pay, {
        at: ts(s.lastCharge.at),
        plan: s.plan,
        amount: s.lastCharge.amount,
        currency: s.lastCharge.currency,
        source: s.source,
        status: 'paid',
        reference: s.lastCharge.id,
      });
    }
  };
  return tx ? run(tx) : db().runTransaction(run);
}

/** The token the app passes to the store with a purchase (so only this person can claim it). */
export const billingAccountToken = onCall(async (req) => ({
  token: accountTokenFor(signedIn(req)),
}));

/** The app calls this after a store purchase (and on restore) so the plan starts right away. */
export const verifyStorePurchase = onCall(async (req) => {
  const uid = signedIn(req);
  const { platform, transactionId, purchaseToken } = (req.data ?? {}) as Record<string, unknown>;
  const config = await loadConfig();
  let state: StoreState | null;
  try {
    if (platform === 'ios' && typeof transactionId === 'string' && config.stores.appStore.enabled)
      state = await appleState(transactionId, config);
    else if (
      platform === 'android' &&
      typeof purchaseToken === 'string' &&
      config.stores.googlePlay.enabled
    )
      state = await googleState(purchaseToken, config);
    else throw new HttpsError('failed-precondition', 'Store purchases are not switched on yet.');
  } catch (e) {
    if (e instanceof HttpsError) throw e;
    if (e instanceof StoreNotReady)
      throw new HttpsError('failed-precondition', 'Store purchases are not set up yet.');
    throw new HttpsError('unavailable', 'Could not reach the store. Try again.');
  }
  if (!state) throw new HttpsError('not-found', 'No Reyva subscription in this purchase.');
  if (state.accountToken !== accountTokenFor(uid))
    throw new HttpsError('permission-denied', 'This purchase belongs to another account.');
  const s = state;
  await db().runTransaction(async (tx) => {
    const link = linkRef(s.source, s.storeId);
    const owner = (await tx.get(link)).data()?.uid;
    if (owner && owner !== uid)
      throw new HttpsError('permission-denied', 'This purchase belongs to another account.');
    // A store plan replaces a website plan; the website month is simply not renewed.
    if (!owner) tx.set(link, { uid, source: s.source });
    await applyStoreState(uid, s, tx);
  });
  return { plan: s.plan, status: s.status };
});

async function refreshFromStore(source: string, storeId: string) {
  const link = (await linkRef(source, storeId).get()).data();
  if (!link) return;
  const config = await loadConfig();
  const state =
    source === 'app_store' ? await appleState(storeId, config) : await googleState(storeId, config);
  if (state && state.accountToken === accountTokenFor(link.uid))
    await applyStoreState(link.uid, state);
}

/** App Store Server Notifications V2 (renewals, cancels, refunds): set its URL in App Store Connect. */
export const appStoreNotifications = onRequest(async (req, res) => {
  const original = appleNoticeTransaction(req.body);
  if (!original) {
    res.status(400).send('bad notice');
    return;
  }
  try {
    await refreshFromStore('app_store', original);
    res.status(200).send('ok');
  } catch {
    res.status(500).send('retry');
  }
});

/** Google Play real-time developer notifications, through the Pub/Sub topic "play-billing". */
export const playNotifications = onMessagePublished('play-billing', async (event) => {
  const token = googleNoticeToken(event.data.message.json);
  if (token) await refreshFromStore('google_play', token);
});

// ---- Ending months, priority profiles ---------------------------------------------------

/** Moves finished months on: cancelled plans end, unpaid ones get the grace period, then end. */
export async function endFinishedMonths(now = Date.now()) {
  const due = await db()
    .collection('subscriptions')
    .where('status', 'in', ['active', 'canceling', 'past_due'])
    .where('periodEnd', '<=', ts(now))
    .get();
  for (const doc of due.docs) {
    const sub = toCurrent(doc.data())!;
    if (GATEWAY_SOURCES.includes(sub.source)) {
      const next = afterPeriod(sub, now);
      if (next)
        await doc.ref.update({
          status: next.status,
          accessUntil: ts(next.accessUntil),
          updatedAt: FieldValue.serverTimestamp(),
        });
      continue;
    }
    // Store plans: ask the store; if it can't be reached, end the plan after the grace period.
    const storeId = doc.data().storeId as string | undefined;
    const refreshed = storeId
      ? await refreshFromStore(sub.source, storeId).then(
          () => true,
          () => false,
        )
      : false;
    if (!refreshed && now >= sub.accessUntil + GRACE)
      await doc.ref.update({ status: 'expired', updatedAt: FieldValue.serverTimestamp() });
  }
  return due.size;
}

export const expireSubscriptions = onSchedule('every 1 hours', async () => {
  await endFinishedMonths();
});

/** Professional profiles are shown earlier on Home: keeps users/{uid}.priority in step. */
export const onSubscriptionWritten = onDocumentWritten('subscriptions/{uid}', async (event) => {
  const uid = event.params.uid;
  const sub = toCurrent(event.data?.after?.data());
  const priority =
    !!sub &&
    sub.status !== 'expired' &&
    sub.accessUntil > Date.now() &&
    FEATURES[sub.plan].priority;
  const user = db().doc(`users/${uid}`);
  const snap = await user.get();
  if (snap.exists && !!snap.data()?.priority !== priority) await user.update({ priority });
});
