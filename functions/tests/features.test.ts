// Milestone 15 against the Firebase Emulator Suite: notes a day in the rules, Quick Meet on the
// profile, Likes you, Quick Meet people and Boost (functions), and Quick Meet like notifications.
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
import 'firebase/compat/storage';

import { DEFAULT_CONFIG, maldivesDay } from '../src/billing/plans';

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

function profile(uid: string, extra: Record<string, unknown> = {}) {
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
    location: { lat: 4.17, lng: 73.5, place: 'Malé' },
    ...extra,
  };
}

/** Swipes like the app: the swipe and today's count (notes too) in one transaction. */
const swipe = (uid: string, to: string, action = 'pass', extra: Record<string, unknown> = {}) => {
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
      notes: (same ? (cur!.notes ?? 0) : 0) + ('note' in extra ? 1 : 0),
    });
    tx.set(f.doc(`swipes/${uid}_${to}`), {
      from: uid,
      to,
      action,
      at: firebase.firestore.FieldValue.serverTimestamp(),
      ...extra,
    });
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

async function account(claims?: Record<string, unknown>) {
  const email = `u${Math.random().toString(36).slice(2)}@example.com`;
  const signIn = (path: string) =>
    fetch(`${AUTH}/${path}?key=fake`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: 'secret123', returnSecureToken: true }),
    }).then((x) => x.json() as Promise<{ localId: string; idToken: string }>);
  const r = await signIn('accounts:signUp');
  if (!claims) return { uid: r.localId, token: r.idToken };
  await fetch(`${AUTH}/projects/${PROJECT}/accounts:update`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer owner' },
    body: JSON.stringify({ localId: r.localId, customAttributes: JSON.stringify(claims) }),
  });
  const again = await signIn('accounts:signInWithPassword');
  return { uid: again.localId, token: again.idToken };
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
    storage: {
      rules: readFileSync(resolve(root, 'firebase/storage.rules'), 'utf8'),
      host: '127.0.0.1',
      port: 9199,
    },
  });
});
after(() => env.cleanup());
beforeEach(() => env.clearFirestore());

const HOUR = 60 * 60 * 1000;
const qm = (plan = 'coffee', extra: Record<string, unknown> = {}) => ({
  plan,
  when: 'tonight',
  until: Date.now() + 3 * HOUR,
  verifiedOnly: false,
  ...extra,
});

describe('likes with a note', () => {
  it('Free has no notes; Standard 1 a day, Advanced 3; notes only go with likes', async () => {
    await asServer(async (f) => {
      for (const u of ['fay', 'sam', 'ada']) await f.doc(`users/${u}`).set(profile(u));
      await f.doc('subscriptions/sam').set(subscription('standard'));
      await f.doc('subscriptions/ada').set(subscription('advanced'));
    });
    await assertFails(swipe('fay', 'a', 'like', { note: 'Hi!' }));
    await assertSucceeds(swipe('fay', 'a', 'like'));
    await assertSucceeds(swipe('sam', 'a', 'like', { note: 'Coffee?' }));
    await assertFails(swipe('sam', 'b', 'like', { note: 'Again?' }));
    await assertSucceeds(swipe('sam', 'b', 'like'));
    await assertFails(swipe('ada', 'p', 'pass', { note: 'Bye' }));
    for (let i = 0; i < 3; i++)
      await assertSucceeds(swipe('ada', `n${i}`, 'like', { note: `#${i}` }));
    await assertFails(swipe('ada', 'n3', 'like', { note: 'one more' }));
    await assertFails(swipe('ada', 'long', 'like', { note: 'x'.repeat(141) }));
    await assertFails(swipe('ada', 'odd', 'like', { boost: true }));
  });
});

describe('Quick Meet on the profile', () => {
  it('owner sets a valid plan with a photo, or leaves; nobody sets their own Boost', async () => {
    await asServer((f) => f.doc('users/ann').set(profile('ann')));
    const ann = db('ann').doc('users/ann');
    await assertSucceeds(ann.set(profile('ann', { quickMeet: qm() })));
    await assertSucceeds(ann.set(profile('ann', { quickMeet: null })));
    await assertFails(ann.set(profile('ann', { quickMeet: qm('picnic') })));
    await assertFails(
      ann.set(profile('ann', { quickMeet: qm('coffee', { until: Date.now() + 9 * 24 * HOUR }) })),
    );
    await assertFails(ann.set(profile('ann', { quickMeet: { ...qm(), extra: 1 } })));
    await assertFails(ann.set(profile('ann', { photos: [], visible: false, quickMeet: qm() })));
    await assertFails(ann.set(profile('ann', { boostUntil: Date.now() + HOUR })));
    await assertFails(db('bo').doc('boosts/ann').get());
  });
});

describe('Likes you, Quick Meet people and Boost (functions)', () => {
  it('Likes you: Free gets the count and notes only; Advanced gets the people', async () => {
    const me = await account();
    const a = await account();
    const b = await account();
    await asServer(async (f) => {
      await f.doc(`users/${me.uid}`).set(profile(me.uid, { gender: 'man', showMe: 'women' }));
      for (const x of [a, b]) await f.doc(`users/${x.uid}`).set(profile(x.uid));
      await f
        .doc(`swipes/${a.uid}_${me.uid}`)
        .set({ from: a.uid, to: me.uid, action: 'like', note: 'Coffee?' });
      await f.doc(`swipes/${b.uid}_${me.uid}`).set({ from: b.uid, to: me.uid, action: 'star' });
    });
    const free = (await call('likesYou', me.token, {})) as {
      count: number;
      full: boolean;
      people: Record<string, unknown>[];
    };
    assert.equal(free.count, 2);
    assert.equal(free.full, false);
    assert.ok(free.people.every((p) => !('profile' in p)));
    assert.ok(free.people.some((p) => p.note === 'Coffee?'));
    await asServer((f) => f.doc(`subscriptions/${me.uid}`).set(subscription('advanced')));
    const paid = (await call('likesYou', me.token, {})) as {
      full: boolean;
      people: { profile: { uid: string }; note?: string }[];
    };
    assert.equal(paid.full, true);
    assert.deepEqual(paid.people.map((p) => p.profile.uid).sort(), [a.uid, b.uid].sort());
    // Answered: gone from the list.
    await asServer((f) =>
      f.doc(`swipes/${me.uid}_${b.uid}`).set({ from: me.uid, to: b.uid, action: 'pass' }),
    );
    assert.equal(((await call('likesYou', me.token, {})) as { count: number }).count, 1);
  });

  it('Quick Meet: live plans that fit both ways; likers first; verified-only respected', async () => {
    const me = await account();
    const [a, b, c, d, e] = [
      await account(),
      await account(),
      await account(),
      await account(),
      await account(),
    ];
    await asServer(async (f) => {
      await f.doc(`users/${me.uid}`).set(profile(me.uid, { gender: 'man', showMe: 'women' }));
      await f.doc(`users/${a.uid}`).set(profile(a.uid, { quickMeet: qm('coffee') }));
      await f.doc(`users/${b.uid}`).set(profile(b.uid, { quickMeet: qm('dinner') }));
      // Ended plan, wrong Show me, verified only: not shown.
      await f
        .doc(`users/${c.uid}`)
        .set(profile(c.uid, { quickMeet: qm('coffee', { until: Date.now() - HOUR }) }));
      await f
        .doc(`users/${d.uid}`)
        .set(profile(d.uid, { showMe: 'women', quickMeet: qm('casual') }));
      await f
        .doc(`users/${e.uid}`)
        .set(profile(e.uid, { quickMeet: qm('quick', { verifiedOnly: true }) }));
      await f.doc(`swipes/${b.uid}_${me.uid}`).set({ from: b.uid, to: me.uid, action: 'like' });
    });
    const list = (await call('quickMeetPeople', me.token, {})) as {
      uid: string;
      likesYou?: boolean;
    }[];
    assert.deepEqual(
      list.map((p) => p.uid),
      [b.uid, a.uid],
    );
    // Free: liked first, but not told why.
    assert.equal(list[0].likesYou, undefined);
    await asServer(async (f) => {
      await f.doc(`subscriptions/${me.uid}`).set(subscription('advanced'));
      await f.doc(`users/${me.uid}`).update({ verified: true });
    });
    const again = (await call('quickMeetPeople', me.token, {})) as {
      uid: string;
      likesYou?: boolean;
    }[];
    assert.equal(again[0].likesYou, true);
    assert.ok(again.some((p) => p.uid === e.uid));
  });

  it('a like from Quick Meet tells the other person; a like back makes a Quick Meet match', async () => {
    const [ibr, leena] = [await account(), await account()];
    await asServer(async (f) => {
      await f
        .doc(`users/${ibr.uid}`)
        .set(profile(ibr.uid, { gender: 'man', showMe: 'women', name: 'Ibrahim' }));
      await f.doc(`users/${leena.uid}`).set(profile(leena.uid, { quickMeet: qm('coffee') }));
    });
    await assertSucceeds(swipe(ibr.uid, leena.uid, 'like', { quickMeet: 'coffee' }));
    const push = await waitFor(async () => {
      let found: Record<string, unknown> | undefined;
      await asServer(async (f) => {
        const s = await f.collection('debugPushes').where('uid', '==', leena.uid).get();
        found = s.docs[0]?.data();
      });
      return found;
    });
    assert.equal(push.body, 'Someone in Coffee date likes you');
    await assertSucceeds(swipe(leena.uid, ibr.uid, 'like'));
    const ids = [ibr.uid, leena.uid].sort().join('_');
    const match = await waitFor(() => read(`matches/${ids}`));
    assert.equal(match.quickMeet, 'coffee');
  });

  it('Boost: Professional only, 1 a week, 30 minutes at the front', async () => {
    const pro = await account();
    const free = await account();
    await asServer(async (f) => {
      for (const x of [pro, free]) await f.doc(`users/${x.uid}`).set(profile(x.uid));
      await f.doc(`subscriptions/${pro.uid}`).set(subscription('professional'));
    });
    const no = (await call('startBoost', free.token, {})) as { error?: string };
    assert.equal(no.error, 'RESOURCE_EXHAUSTED');
    const before = (await call('boostStatus', pro.token, {})) as { left: number; until: number };
    assert.equal(before.left, 1);
    const started = (await call('startBoost', pro.token, {})) as { left: number; until: number };
    assert.equal(started.left, 0);
    assert.ok(started.until > Date.now() + 25 * 60 * 1000);
    const user = await read(`users/${pro.uid}`);
    assert.equal(user?.boostUntil, started.until);
    // Starting again while it runs changes nothing.
    const again = (await call('startBoost', pro.token, {})) as { until: number };
    assert.equal(again.until, started.until);
  });
});

// Milestone 16: likers mixed into Home, and Rewind.
describe('Home order and Rewind', () => {
  it('orderDeck mixes people who like you in, one in every 3, and only reorders', async () => {
    const me = await account();
    const likers = ['l1', 'l2'];
    await asServer(async (f) => {
      await f.doc(`users/${me.uid}`).set(profile(me.uid));
      for (const l of likers)
        await f
          .doc(`swipes/${l}_${me.uid}`)
          .set({ from: l, to: me.uid, action: 'like', at: at(Date.now()) });
    });
    const res = (await call('orderDeck', me.token, {
      uids: ['a', 'b', 'c', 'l1', 'd', 'l2', 'e'],
      boosted: ['e'],
    })) as { uids: string[] };
    assert.deepEqual(res.uids, ['e', 'l1', 'a', 'b', 'l2', 'c', 'd']);
    const bad = (await call('orderDeck', me.token, { uids: 'nope' })) as { error?: string };
    assert.equal(bad.error, 'INVALID_ARGUMENT');
  });

  it('Rewind: Standard and above, the last swipe only, never after a match', async () => {
    const std = await account();
    const free = await account();
    await asServer(async (f) => {
      for (const x of [std, free]) await f.doc(`users/${x.uid}`).set(profile(x.uid));
      await f.doc(`subscriptions/${std.uid}`).set(subscription('standard'));
      await f
        .doc(`swipes/${std.uid}_a`)
        .set({ from: std.uid, to: 'a', action: 'pass', at: at(1000) });
      await f
        .doc(`swipes/${std.uid}_b`)
        .set({ from: std.uid, to: 'b', action: 'like', at: at(2000), note: 'hi' });
      await f
        .doc(`swipes/${free.uid}_a`)
        .set({ from: free.uid, to: 'a', action: 'pass', at: at(1000) });
    });
    const onFree = (await call('rewindSwipe', free.token, { to: 'a' })) as { error?: string };
    assert.equal(onFree.error, 'PERMISSION_DENIED');
    const older = (await call('rewindSwipe', std.token, { to: 'a' })) as { error?: string };
    assert.equal(older.error, 'FAILED_PRECONDITION');
    const ok = (await call('rewindSwipe', std.token, { to: 'b' })) as { ok?: boolean };
    assert.equal(ok.ok, true);
    // The like goes with its note.
    assert.equal(await read(`swipes/${std.uid}_b`), undefined);

    // A swipe that made a match stays.
    await asServer(async (f) => {
      await f
        .doc(`swipes/${std.uid}_c`)
        .set({ from: std.uid, to: 'c', action: 'like', at: at(3000) });
      await f.doc(`matches/${[std.uid, 'c'].sort().join('_')}`).set({ users: [std.uid, 'c'] });
    });
    const matched = (await call('rewindSwipe', std.token, { to: 'c' })) as { error?: string };
    assert.equal(matched.error, 'FAILED_PRECONDITION');
    assert.ok(await read(`swipes/${std.uid}_c`));
  });
});
