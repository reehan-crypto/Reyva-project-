// Billing against the Firebase Emulator Suite: daily swipe limits in the rules, who can read and
// write plans and prices, and website checkout with the emulator-only test gateway.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';

import {
  afterPeriod,
  checkoutQuote,
  DEFAULT_CONFIG,
  maldivesDay,
  PERIOD,
} from '../src/billing/plans';
import { accountTokenFor } from '../src/billing/stores';

const root = resolve(__dirname, '../..');
const PROJECT = 'demo-reyva';
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const FUNCTIONS = `http://127.0.0.1:5001/${PROJECT}/us-central1`;
const DAY = 24 * 60 * 60 * 1000;
let env: RulesTestEnvironment;

const db = (uid: string, claims?: Record<string, unknown>) =>
  env.authenticatedContext(uid, claims).firestore();
const asServer = (fn: (f: firebase.firestore.Firestore) => Promise<unknown>) =>
  env.withSecurityRulesDisabled((ctx) => fn(ctx.firestore()).then(() => undefined));
const at = (ms: number) => firebase.firestore.Timestamp.fromMillis(ms);
const read = async (path: string) => {
  let data: Record<string, unknown> | undefined;
  await asServer(async (f) => {
    data = (await f.doc(path).get()).data();
  });
  return data;
};

function profile(uid: string) {
  return {
    uid,
    name: uid,
    age: 25,
    gender: 'woman',
    showMe: 'men',
    nationalities: ['MV'],
    languages: ['en'],
    photos: ['https://example.com/1.jpg'],
    bio: '',
    interests: [],
    ageMin: 18,
    ageMax: 40,
    maxDistanceKm: 50,
    nationalityPref: { mode: 'all' },
    setupComplete: true,
    visible: true,
  };
}

/** Swipes like the app: the swipe and today's count in one transaction. */
const swipe = (uid: string, to: string, action = 'pass') => {
  const f = db(uid);
  return f.runTransaction(async (tx) => {
    const u = f.doc(`usage/${uid}`);
    const cur = (await tx.get(u)).data();
    const day = maldivesDay(Date.now());
    const same = cur?.day === day;
    tx.set(u, {
      day,
      swipes: (same ? cur!.swipes : 0) + 1,
      stars: (same ? cur!.stars : 0) + (action === 'star' ? 1 : 0),
    });
    tx.set(f.doc(`swipes/${uid}_${to}`), { from: uid, to, action });
  });
};

const subscription = (plan: string, extra: Record<string, unknown> = {}) => ({
  plan,
  status: 'active',
  source: 'bml',
  currency: 'MVR',
  amount: DEFAULT_CONFIG.prices[plan as 'standard'].MVR,
  startedAt: at(Date.now() - DAY),
  periodEnd: at(Date.now() + 29 * DAY),
  accessUntil: at(Date.now() + 29 * DAY),
  ...extra,
});

async function account() {
  const email = `u${Math.random().toString(36).slice(2)}@example.com`;
  const r = await fetch(`${AUTH}/accounts:signUp?key=fake`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'secret123', returnSecureToken: true }),
  }).then((x) => x.json() as Promise<{ localId: string; idToken: string }>);
  return { uid: r.localId, token: r.idToken };
}

async function call(name: string, token: string, data: unknown) {
  const res = await fetch(`${FUNCTIONS}/${name}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({ data }),
  });
  const body = (await res.json()) as {
    result?: Record<string, unknown>;
    error?: { status: string; message: string };
  };
  return body.error ? { error: body.error.status, message: body.error.message } : body.result!;
}

async function waitFor<T>(get: () => Promise<T | undefined>, ms = 15000): Promise<T> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await get();
    if (v !== undefined) return v;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('timed out');
}

before(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: {
      rules: readFileSync(resolve(root, 'firebase/firestore.rules'), 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });
});
after(() => env.cleanup());
beforeEach(() => env.clearFirestore());

describe('plan maths', () => {
  const now = Date.UTC(2026, 11, 13, 12);
  it('an upgrade starts a new month and takes off the unused part of this one', () => {
    const cur = {
      plan: 'standard' as const,
      status: 'active',
      currency: 'MVR' as const,
      amount: 150,
      periodEnd: now + 15 * DAY,
      accessUntil: now + 15 * DAY,
      source: 'bml' as const,
    };
    assert.deepEqual(checkoutQuote(cur, 'advanced', 'MVR', DEFAULT_CONFIG, now), {
      kind: 'upgrade',
      price: 250,
      credit: 75,
      due: 175,
    });
    // Paid in MVR, upgrading in USD: the credit comes from the USD price list.
    assert.equal(checkoutQuote(cur, 'advanced', 'USD', DEFAULT_CONFIG, now).credit, 5);
    assert.equal(checkoutQuote(cur, 'standard', 'MVR', DEFAULT_CONFIG, now).kind, 'renew');
    assert.throws(() =>
      checkoutQuote({ ...cur, plan: 'professional' }, 'standard', 'MVR', DEFAULT_CONFIG, now),
    );
    assert.equal(checkoutQuote(null, 'professional', 'USD', DEFAULT_CONFIG, now).due, 32.99);
  });
  it('months end: cancelled plans stop, unpaid ones get 3 days, then stop', () => {
    const end = now - 1;
    assert.equal(afterPeriod({ status: 'canceling', periodEnd: end }, now)?.status, 'expired');
    assert.equal(afterPeriod({ status: 'active', periodEnd: end }, now)?.status, 'past_due');
    assert.equal(afterPeriod({ status: 'past_due', periodEnd: end }, now), null);
    assert.equal(
      afterPeriod({ status: 'past_due', periodEnd: end }, now + 3 * DAY)?.status,
      'expired',
    );
    assert.equal(afterPeriod({ status: 'active', periodEnd: now + DAY }, now), null);
  });
  it('the day turns at Maldives midnight (UTC+5)', () => {
    assert.equal(maldivesDay(Date.UTC(2026, 11, 13, 18, 59)), 20261213);
    assert.equal(maldivesDay(Date.UTC(2026, 11, 13, 19, 0)), 20261214);
  });
  it('store purchases carry a fixed per-person token', () => {
    assert.match(
      accountTokenFor('abc'),
      /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    assert.equal(accountTokenFor('abc'), accountTokenFor('abc'));
    assert.notEqual(accountTokenFor('abc'), accountTokenFor('abd'));
  });
});

describe('daily limits', () => {
  it('Free: 30 swipes a day, then no more; matches and chats are not counted', async () => {
    await asServer((f) => f.doc('users/fay').set(profile('fay')));
    for (let i = 0; i < 30; i++) await assertSucceeds(swipe('fay', `p${i}`));
    await assertFails(swipe('fay', 'p30'));
    assert.equal((await read('usage/fay'))?.swipes, 30);
  });

  it('a swipe without its count, or a count going down, is refused', async () => {
    await asServer((f) => f.doc('users/fay').set(profile('fay')));
    await assertFails(
      db('fay').doc('swipes/fay_bob').set({ from: 'fay', to: 'bob', action: 'pass' }),
    );
    await assertSucceeds(swipe('fay', 'p1'));
    await assertSucceeds(swipe('fay', 'p2'));
    const day = maldivesDay(Date.now());
    await assertFails(db('fay').doc('usage/fay').set({ day, swipes: 0, stars: 0 }));
    await assertFails(db('fay').doc('usage/fay').set({ day, swipes: 9, stars: 0 }));
    await assertFails(
      db('fay')
        .doc('usage/fay')
        .set({ day: day - 1, swipes: 0, stars: 0 }),
    );
    await assertFails(db('gus').doc('usage/fay').get());
  });

  it('Free: 1 Super Like a day; Standard: 3, with unlimited swipes', async () => {
    await asServer(async (f) => {
      await f.doc('users/fay').set(profile('fay'));
      await f.doc('users/sam').set(profile('sam'));
      await f.doc('subscriptions/sam').set(subscription('standard'));
    });
    await assertSucceeds(swipe('fay', 'a', 'star'));
    await assertFails(swipe('fay', 'b', 'star'));
    await assertSucceeds(swipe('fay', 'b', 'like'));
    for (let i = 0; i < 3; i++) await assertSucceeds(swipe('sam', `s${i}`, 'star'));
    await assertFails(swipe('sam', 's3', 'star'));
    for (let i = 0; i < 35; i++) await assertSucceeds(swipe('sam', `p${i}`));
  });

  it('an ended plan is back to Free limits; the team can change limits in config', async () => {
    await asServer(async (f) => {
      await f.doc('users/old').set(profile('old'));
      await f
        .doc('subscriptions/old')
        .set(subscription('advanced', { status: 'expired', accessUntil: at(Date.now() - DAY) }));
      await f.doc('config/billing').set({
        ...DEFAULT_CONFIG,
        limits: { ...DEFAULT_CONFIG.limits, free: { swipesPerDay: 2, superLikesPerDay: 0 } },
      });
    });
    await assertFails(swipe('old', 'a', 'star'));
    await assertSucceeds(swipe('old', 'a'));
    await assertSucceeds(swipe('old', 'b'));
    await assertFails(swipe('old', 'c'));
  });
});

describe('who reads and writes billing', () => {
  it('plans, payments and orders: owner reads, nobody writes from the app', async () => {
    await asServer(async (f) => {
      await f.doc('subscriptions/ann').set(subscription('standard'));
      await f.doc('subscriptions/ann/payments/p1').set({ amount: 150 });
      await f.doc('orders/o1').set({ uid: 'ann', status: 'pending' });
    });
    await assertSucceeds(db('ann').doc('subscriptions/ann').get());
    await assertSucceeds(db('ann').doc('subscriptions/ann/payments/p1').get());
    await assertSucceeds(db('ann').doc('orders/o1').get());
    await assertFails(db('bo').doc('subscriptions/ann').get());
    await assertFails(db('bo').doc('orders/o1').get());
    await assertFails(db('ann').doc('subscriptions/ann').set(subscription('professional')));
    await assertFails(db('ann').doc('subscriptions/ann/payments/p2').set({ amount: 0 }));
    await assertFails(db('ann').doc('orders/o2').set({ uid: 'ann', status: 'paid' }));
  });

  it('prices: anyone reads; only admins change them, with valid numbers', async () => {
    await asServer((f) => f.doc('config/billing').set(DEFAULT_CONFIG));
    await assertSucceeds(env.unauthenticatedContext().firestore().doc('config/billing').get());
    const usd = {
      ...DEFAULT_CONFIG,
      prices: { ...DEFAULT_CONFIG.prices, standard: { MVR: 150, USD: 10.99 } },
    };
    await assertFails(db('ann').doc('config/billing').set(usd));
    await assertSucceeds(db('ada', { admin: true }).doc('config/billing').set(usd));
    await assertFails(
      db('ada', { admin: true })
        .doc('config/billing')
        .set({ ...usd, prices: { ...usd.prices, advanced: { MVR: -1, USD: 1 } } }),
    );
  });

  it('nobody gives themselves a priority profile', async () => {
    await assertFails(
      db('ann')
        .doc('users/ann')
        .set({ ...profile('ann'), priority: true }),
    );
    await assertSucceeds(db('ann').doc('users/ann').set(profile('ann')));
  });
});

describe('website checkout (test gateway)', () => {
  it('refuses unknown plans and gateways that are switched off', async () => {
    const me = await account();
    assert.equal(
      (await call('startCheckout', me.token, { plan: 'gold', currency: 'MVR', gateway: 'test' }))
        .error,
      'INVALID_ARGUMENT',
    );
    assert.equal(
      (await call('startCheckout', me.token, { plan: 'standard', currency: 'MVR', gateway: 'bml' }))
        .error,
      'FAILED_PRECONDITION',
    );
    assert.equal(
      (await call('startCheckout', me.token, { plan: 'standard', currency: 'MVR', gateway: 'mib' }))
        .error,
      'FAILED_PRECONDITION',
    );
  });

  it('pays, starts the plan with a month, records the payment; priority for Professional', async () => {
    const me = await account();
    await asServer((f) => f.doc(`users/${me.uid}`).set(profile(me.uid)));
    const start = await call('startCheckout', me.token, {
      plan: 'professional',
      currency: 'USD',
      gateway: 'test',
    });
    assert.equal(start.due, 32.99);
    assert.match(String(start.url), /\/checkout\/\?order=\w+&emulator=1&test=1$/);
    const someone = await account();
    assert.equal(
      (await call('confirmCheckout', someone.token, { orderId: start.orderId })).error,
      'NOT_FOUND',
    );
    assert.deepEqual(await call('confirmCheckout', me.token, { orderId: start.orderId }), {
      status: 'paid',
    });
    assert.deepEqual(await call('confirmCheckout', me.token, { orderId: start.orderId }), {
      status: 'paid',
    });
    const sub = (await read(`subscriptions/${me.uid}`))!;
    assert.equal(sub.plan, 'professional');
    assert.equal(sub.status, 'active');
    assert.equal(sub.currency, 'USD');
    const end = (sub.periodEnd as firebase.firestore.Timestamp).toMillis();
    assert.ok(Math.abs(end - (Date.now() + PERIOD)) < 60_000);
    const pay = (await read(`subscriptions/${me.uid}/payments/${start.orderId}`))!;
    assert.equal(pay.status, 'paid');
    assert.equal(pay.amount, 32.99);
    await waitFor(async () =>
      (await read(`users/${me.uid}`))?.priority === true ? true : undefined,
    );
  });

  it('upgrade charges the difference; no downgrade mid-month; failed payments change nothing', async () => {
    const me = await account();
    const first = await call('startCheckout', me.token, {
      plan: 'standard',
      currency: 'MVR',
      gateway: 'test',
    });
    await call('confirmCheckout', me.token, { orderId: first.orderId });
    const up = await call('startCheckout', me.token, {
      plan: 'advanced',
      currency: 'MVR',
      gateway: 'test',
    });
    assert.equal(up.kind, 'upgrade');
    assert.ok(Number(up.credit) > 149 && Number(up.due) < 101, JSON.stringify(up));
    await asServer((f) => f.doc(`testGateway/${up.orderId}`).set({ state: 'failed' }));
    assert.deepEqual(await call('confirmCheckout', me.token, { orderId: up.orderId }), {
      status: 'failed',
    });
    assert.equal((await read(`subscriptions/${me.uid}`))?.plan, 'standard');
    assert.equal((await read(`subscriptions/${me.uid}/payments/${up.orderId}`))?.status, 'failed');
    const up2 = await call('startCheckout', me.token, {
      plan: 'professional',
      currency: 'MVR',
      gateway: 'test',
    });
    await call('confirmCheckout', me.token, { orderId: up2.orderId });
    const lower = await call('startCheckout', me.token, {
      plan: 'advanced',
      currency: 'MVR',
      gateway: 'test',
    });
    assert.equal(lower.error, 'FAILED_PRECONDITION');
  });

  it('cancel keeps the plan to the end of the month; keep my plan undoes it', async () => {
    const me = await account();
    assert.equal((await call('cancelSubscription', me.token, {})).error, 'FAILED_PRECONDITION');
    const o = await call('startCheckout', me.token, {
      plan: 'advanced',
      currency: 'MVR',
      gateway: 'test',
    });
    await call('confirmCheckout', me.token, { orderId: o.orderId });
    assert.deepEqual(await call('cancelSubscription', me.token, {}), { status: 'canceling' });
    assert.equal((await read(`subscriptions/${me.uid}`))?.status, 'canceling');
    assert.deepEqual(await call('resumeSubscription', me.token, {}), { status: 'active' });
    assert.equal((await read(`subscriptions/${me.uid}`))?.status, 'active');
  });

  it('App Store / Google Play plans are changed in the store, not here', async () => {
    const me = await account();
    await asServer((f) =>
      f.doc(`subscriptions/${me.uid}`).set(subscription('standard', { source: 'app_store' })),
    );
    assert.equal((await call('cancelSubscription', me.token, {})).error, 'FAILED_PRECONDITION');
    assert.equal(
      (
        await call('startCheckout', me.token, {
          plan: 'advanced',
          currency: 'MVR',
          gateway: 'test',
        })
      ).error,
      'FAILED_PRECONDITION',
    );
    assert.equal(
      (await call('verifyStorePurchase', me.token, { platform: 'ios', transactionId: '1' })).error,
      'FAILED_PRECONDITION',
    );
  });

  it('the hourly check ends finished months', async () => {
    const admin = await import('firebase-admin/app');
    if (!admin.getApps().length) admin.initializeApp({ projectId: PROJECT });
    const { endFinishedMonths } = await import('../src/billing');
    const past = Date.now() - DAY;
    await asServer(async (f) => {
      await f
        .doc('subscriptions/c1')
        .set(
          subscription('standard', {
            status: 'canceling',
            periodEnd: at(past),
            accessUntil: at(past),
          }),
        );
      await f
        .doc('subscriptions/c2')
        .set(subscription('standard', { periodEnd: at(past), accessUntil: at(past) }));
      await f.doc('subscriptions/c3').set(subscription('standard'));
    });
    assert.equal(await endFinishedMonths(), 2);
    assert.equal((await read('subscriptions/c1'))?.status, 'expired');
    assert.equal((await read('subscriptions/c2'))?.status, 'past_due');
    assert.equal((await read('subscriptions/c3'))?.status, 'active');
  });
});
