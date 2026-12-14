// Firestore and Storage rules plus the onSwipe / onBlock functions, against the Firebase
// Emulator Suite. Run from functions/: `npm test` (starts the emulators, runs, stops them).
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

const now = () => firebase.firestore.FieldValue.serverTimestamp();

const root = resolve(__dirname, '../..');
let env: RulesTestEnvironment;

function profile(uid: string, extra: Record<string, unknown> = {}) {
  return {
    uid,
    name: uid,
    age: 25,
    gender: 'woman',
    nationalities: ['MV'],
    languages: ['en'],
    photos: ['https://example.com/1.jpg'],
    bio: '',
    bioTags: [],
    interests: [],
    aboutMe: [],
    lookingFor: [],
    location: { lat: 4.17, lng: 73.5, place: 'Malé' },
    showMe: 'men',
    ageMin: 18,
    ageMax: 40,
    maxDistanceKm: 50,
    nationalityPref: { mode: 'all' },
    setupComplete: true,
    visible: true,
    ...extra,
  };
}

/** Profiles written as the server would, so likes (which need a photo) are allowed. */
const seed = (...uids: string[]) =>
  env.withSecurityRulesDisabled(async (ctx) => {
    for (const uid of uids) await ctx.firestore().doc(`users/${uid}`).set(profile(uid));
  });

const db = (uid?: string) =>
  (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();

/** Today in the Maldives as the rules count it (UTC+5), like 20261213. */
const maldivesDay = (ms = Date.now()) => {
  const d = new Date(ms + 5 * 60 * 60 * 1000);
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
};

/** Swipes like the app does: the swipe and today's count in usage/{uid}, in one transaction. */
const swipe = (uid: string, to: string, action: string, from = uid) => {
  const f = db(uid);
  return f.runTransaction(async (tx) => {
    const u = f.doc(`usage/${uid}`);
    const cur = (await tx.get(u)).data();
    const day = maldivesDay();
    const same = cur?.day === day;
    tx.set(u, {
      day,
      swipes: (same ? cur!.swipes : 0) + 1,
      stars: (same ? cur!.stars : 0) + (action === 'star' ? 1 : 0),
    });
    tx.set(f.doc(`swipes/${from}_${to}`), { from, to, action });
  });
};

async function waitFor<T>(read: () => Promise<T | undefined>, ms = 15000): Promise<T> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await read();
    if (v !== undefined) return v;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('timed out');
}

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-reyva',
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

describe('profiles', () => {
  it('owner writes a valid profile; others read but cannot write', async () => {
    await assertSucceeds(db('alice').doc('users/alice').set(profile('alice')));
    await assertSucceeds(db('bob').doc('users/alice').get());
    await assertFails(db('bob').doc('users/alice').set(profile('alice')));
    await assertFails(db().doc('users/alice').get());
  });
  it('rejects under-18s', async () => {
    await assertFails(
      db('alice')
        .doc('users/alice')
        .set(profile('alice', { age: 17 })),
    );
  });
  it('allows the basics only: no photo, nationality or language yet, and hidden from Home', async () => {
    const basics = { photos: [], nationalities: [], languages: [], location: null };
    await assertSucceeds(
      db('alice')
        .doc('users/alice')
        .set(profile('alice', { ...basics, visible: false })),
    );
    // Without a photo nobody can make themselves visible; with one, visible must be set.
    await assertFails(
      db('alice')
        .doc('users/alice')
        .set(profile('alice', { ...basics, visible: true })),
    );
    await assertFails(
      db('alice')
        .doc('users/alice')
        .set(profile('alice', { visible: false })),
    );
  });
  it('keeps the birthday private', async () => {
    await assertSucceeds(
      db('alice')
        .doc('users/alice/private/info')
        .set({ birthday: { year: 2000, month: 1, day: 1 } }),
    );
    await assertFails(db('bob').doc('users/alice/private/info').get());
  });
});

describe('deck query', () => {
  it('filters by gender, age and nationality preference in one query', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const f = ctx.firestore();
      await f.doc('users/mv').set(profile('mv', { nationalities: ['MV'] }));
      await f.doc('users/np').set(profile('np', { nationalities: ['NP', 'IN'] }));
      await f.doc('users/bd').set(profile('bd', { nationalities: ['BD'] }));
      await f.doc('users/old').set(profile('old', { nationalities: ['NP'], age: 45 }));
      await f.doc('users/man').set(profile('man', { nationalities: ['NP'], gender: 'man' }));
      await f
        .doc('users/nophoto')
        .set(profile('nophoto', { nationalities: ['NP'], photos: [], visible: false }));
    });
    const snap = await db('me')
      .collection('users')
      .where('visible', '==', true)
      .where('gender', 'in', ['woman'])
      .where('age', '>=', 21)
      .where('age', '<=', 35)
      .where('nationalities', 'array-contains-any', ['NP', 'MV'])
      .limit(300)
      .get();
    assert.deepEqual(snap.docs.map((d) => d.id).sort(), ['mv', 'np']);
  });
});

describe('swipes and matches', () => {
  it('only the swiper can write or read a swipe', async () => {
    await assertSucceeds(swipe('alice', 'bob', 'pass', 'alice'));
    await assertFails(swipe('alice', 'alice', 'like', 'bob'));
    await assertFails(db('bob').doc('swipes/alice_bob').get());
    await assertSucceeds(db('alice').doc('swipes/alice_bob').get());
  });
  it('liking needs a photo of your own; passing does not', async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      ctx
        .firestore()
        .doc('users/nia')
        .set(profile('nia', { photos: [], visible: false })),
    );
    await assertFails(swipe('nia', 'bob', 'like', 'nia'));
    await assertFails(swipe('nia', 'bob', 'star', 'nia'));
    await assertSucceeds(swipe('nia', 'bob', 'pass', 'nia'));
    await seed('nia');
    await assertSucceeds(swipe('nia', 'bob', 'like', 'nia'));
  });
  it('nobody can create a match directly', async () => {
    await assertFails(
      db('alice')
        .doc('matches/alice_bob')
        .set({ users: ['alice', 'bob'] }),
    );
  });
  it('a like back makes a match that both can read, and a third person cannot', async () => {
    await seed('alice', 'bob');
    await swipe('alice', 'bob', 'like', 'alice');
    await swipe('bob', 'alice', 'star', 'bob');
    const match = await waitFor(async () => {
      const s = await db('alice')
        .doc('matches/alice_bob')
        .get()
        .catch(() => undefined);
      return s?.exists ? s.data() : undefined;
    });
    assert.deepEqual(match?.users, ['alice', 'bob']);
    await assertSucceeds(db('bob').doc('matches/alice_bob').get());
    await assertFails(db('carol').doc('matches/alice_bob').get());
  });
  it('a pass never makes a match', async () => {
    await seed('alice', 'bob');
    await swipe('alice', 'bob', 'like', 'alice');
    await swipe('bob', 'alice', 'pass', 'bob');
    await new Promise((r) => setTimeout(r, 3000));
    await env.withSecurityRulesDisabled(async (ctx) => {
      assert.equal((await ctx.firestore().doc('matches/alice_bob').get()).exists, false);
    });
  });
});

describe('chat messages', () => {
  const asServer = (fn: (f: firebase.firestore.Firestore) => Promise<unknown>) =>
    env.withSecurityRulesDisabled((ctx) => fn(ctx.firestore()).then(() => undefined));
  // Each test uses its own pair, so a trigger left over from an earlier test can't touch it.
  const newMatch = (a = 'alice', b = 'bob') =>
    asServer((f) =>
      f.doc(`matches/${a}_${b}`).set({
        users: [a, b],
        lastMessage: null,
        unread: { [a]: 0, [b]: 0 },
        seen: {},
      }),
    );
  const serverRead = async (path: string) => {
    let data: firebase.firestore.DocumentData | undefined;
    await env.withSecurityRulesDisabled(async (ctx) => {
      data = (await ctx.firestore().doc(path).get()).data();
    });
    return data;
  };

  it('only the two matched people, text up to 1,000 characters', async () => {
    await newMatch();
    const msg = (from: string, text: string) => ({ from, text, at: now() });
    const messages = (uid: string) => db(uid).collection('matches/alice_bob/messages');
    await assertSucceeds(messages('alice').add(msg('alice', 'Hi!')));
    await assertFails(messages('carol').add(msg('carol', 'Hi!')));
    await assertFails(messages('alice').add(msg('bob', 'Hi!')));
    await assertFails(messages('alice').add(msg('alice', 'x'.repeat(1001))));
    await assertFails(messages('alice').add({ from: 'alice', text: 'no time' }));
    await assertFails(messages('carol').get());
    await assertSucceeds(messages('bob').get());
  });

  it("a message updates the last message and the other person's unread count", async () => {
    await newMatch('amy', 'dan');
    const messages = db('amy').collection('matches/amy_dan/messages');
    await messages.add({ from: 'amy', text: 'Hey', at: now() });
    await messages.add({ from: 'amy', text: 'You there?', at: now() });
    const match = await waitFor(async () => {
      const m = await serverRead('matches/amy_dan');
      return m?.unread?.dan === 2 ? m : undefined;
    });
    assert.equal(match.lastMessage.text, 'You there?');
    assert.equal(match.lastMessage.from, 'amy');
    assert.equal(match.unread.amy, 0);
  });

  it('each person can clear only their own unread count and mark the chat seen', async () => {
    await newMatch();
    await asServer((f) =>
      f.doc('matches/alice_bob').update({ 'unread.bob': 3, 'unread.alice': 1 }),
    );
    const bob = db('bob').doc('matches/alice_bob');
    await assertSucceeds(bob.update({ 'unread.bob': 0, 'seen.bob': now() }));
    await assertFails(bob.update({ 'unread.alice': 0 }));
    await assertFails(bob.update({ 'unread.bob': 5 }));
    await assertFails(bob.update({ users: ['bob', 'carol'] }));
    await assertFails(db('carol').doc('matches/alice_bob').update({ 'unread.carol': 0 }));
  });

  it('unmatch deletes the match and its chat for both people', async () => {
    await newMatch();
    await asServer((f) => f.doc('matches/alice_bob/messages/m1').set({ from: 'bob', text: 'hi' }));
    await assertFails(db('carol').doc('matches/alice_bob').delete());
    await assertSucceeds(db('alice').doc('matches/alice_bob').delete());
    await waitFor(async () =>
      (await serverRead('matches/alice_bob/messages/m1')) === undefined ? true : undefined,
    );
  });
});

describe('hide', () => {
  it('a person can hide someone from themselves only', async () => {
    const hide = { by: 'hide', at: now() };
    await assertSucceeds(db('alice').doc('users/alice/hidden/bob').set(hide));
    await assertFails(db('alice').doc('users/bob/hidden/alice').set(hide));
    await assertFails(db('alice').doc('users/alice/hidden/carol').set({ by: 'block', at: now() }));
    await assertFails(db('alice').doc('users/alice/hidden/bob').delete());
  });
});

describe('blocks and reports', () => {
  it('a block hides both people and ends the match', async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      ctx
        .firestore()
        .doc('matches/alice_bob')
        .set({ users: ['alice', 'bob'] }),
    );
    await assertSucceeds(db('alice').doc('blocks/alice_bob').set({ from: 'alice', to: 'bob' }));
    await waitFor(async () =>
      (await db('bob').doc('users/bob/hidden/alice').get()).exists ? true : undefined,
    );
    await waitFor(async () => {
      let gone = false;
      await env.withSecurityRulesDisabled(async (ctx) => {
        gone = !(await ctx.firestore().doc('matches/alice_bob').get()).exists;
      });
      return gone ? true : undefined;
    });
    await assertFails(db('alice').doc('users/bob/hidden/alice').get());
  });
  it('unblock shows both people again, unless the other person blocked too', async () => {
    const hiddenFor = async (uid: string, other: string) => {
      let exists = false;
      await env.withSecurityRulesDisabled(async (ctx) => {
        exists = (await ctx.firestore().doc(`users/${uid}/hidden/${other}`).get()).exists;
      });
      return exists;
    };
    await db('alice').doc('blocks/alice_bob').set({ from: 'alice', to: 'bob', at: now() });
    await waitFor(async () => ((await hiddenFor('bob', 'alice')) ? true : undefined));
    assert.deepEqual(
      (await db('alice').collection('blocks').where('from', '==', 'alice').get()).docs.map(
        (d) => d.data().to,
      ),
      ['bob'],
    );
    await assertFails(db('bob').doc('blocks/alice_bob').delete());
    await assertSucceeds(db('alice').doc('blocks/alice_bob').delete());
    await waitFor(async () =>
      !(await hiddenFor('bob', 'alice')) && !(await hiddenFor('alice', 'bob')) ? true : undefined,
    );

    await db('alice').doc('blocks/alice_bob').set({ from: 'alice', to: 'bob', at: now() });
    await db('bob').doc('blocks/bob_alice').set({ from: 'bob', to: 'alice', at: now() });
    await waitFor(async () => ((await hiddenFor('alice', 'bob')) ? true : undefined));
    await db('alice').doc('blocks/alice_bob').delete();
    await new Promise((r) => setTimeout(r, 2500));
    assert.equal(await hiddenFor('alice', 'bob'), true);
  });
  it('reports can be filed but not read', async () => {
    await assertSucceeds(
      db('alice')
        .collection('reports')
        .add({ from: 'alice', to: 'bob', reason: 'fake', details: '' }),
    );
    await assertFails(
      db('alice')
        .collection('reports')
        .add({ from: 'alice', to: 'bob', reason: 'nope', details: '' }),
    );
    await assertFails(db('alice').collection('reports').get());
  });
});

describe('delete account', () => {
  it('removes the profile, swipes, matches and messages when the account is deleted', async () => {
    const authUrl = 'http://127.0.0.1:9099';
    const res = await fetch(
      `${authUrl}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ returnSecureToken: true }),
      },
    );
    const { localId: uid, idToken } = (await res.json()) as { localId: string; idToken: string };
    await env.withSecurityRulesDisabled(async (ctx) => {
      const f = ctx.firestore();
      await f.doc(`users/${uid}`).set(profile(uid));
      await f.doc(`users/${uid}/private/info`).set({ birthday: { year: 2000, month: 1, day: 1 } });
      await f.doc(`swipes/${uid}_bob`).set({ from: uid, to: 'bob', action: 'like' });
      await f.doc(`swipes/bob_${uid}`).set({ from: 'bob', to: uid, action: 'like' });
      await f.doc(`matches/bob_${uid}`).set({ users: ['bob', uid] });
      await f.doc(`matches/bob_${uid}/messages/m1`).set({ from: 'bob', text: 'hi' });
    });
    await fetch(`${authUrl}/identitytoolkit.googleapis.com/v1/accounts:delete?key=fake`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    await waitFor(async () => {
      let gone = false;
      await env.withSecurityRulesDisabled(async (ctx) => {
        const f = ctx.firestore();
        const left = await Promise.all([
          f.doc(`users/${uid}`).get(),
          f.doc(`users/${uid}/private/info`).get(),
          f.doc(`swipes/${uid}_bob`).get(),
          f.doc(`swipes/bob_${uid}`).get(),
          f.doc(`matches/bob_${uid}`).get(),
          f.doc(`matches/bob_${uid}/messages/m1`).get(),
        ]);
        gone = left.every((d) => !d.exists);
      });
      return gone ? true : undefined;
    }, 20000);
  });
});

describe('push notifications', () => {
  const pushesFor = async (uid: string) => {
    let notes: firebase.firestore.DocumentData[] = [];
    await env.withSecurityRulesDisabled(async (ctx) => {
      const snap = await ctx.firestore().collection('debugPushes').where('uid', '==', uid).get();
      notes = snap.docs.map((d) => d.data());
    });
    return notes;
  };
  const setup = (f: firebase.firestore.Firestore, uid: string, prefs: object) =>
    Promise.all([
      f.doc(`users/${uid}`).set(profile(uid, { name: uid.toUpperCase() })),
      f.doc(`users/${uid}/private/push`).set({ tokens: ['ExponentPushToken[x]'], prefs }),
    ]);

  it('push tokens and settings are private to their owner', async () => {
    const mine = db('kim').doc('users/kim/private/push');
    await assertSucceeds(mine.set({ tokens: ['ExponentPushToken[k]'], prefs: { matches: true } }));
    await assertFails(db('lee').doc('users/kim/private/push').get());
    await assertFails(db('kim').collection('debugPushes').get());
  });

  it('a new match notifies both people, unless one turned match notifications off', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const f = ctx.firestore();
      await setup(f, 'nia', {});
      await setup(f, 'omar', { matches: false });
      await f.doc('swipes/nia_omar').set({ from: 'nia', to: 'omar', action: 'like' });
      await f.doc('swipes/omar_nia').set({ from: 'omar', to: 'nia', action: 'like' });
    });
    const [note] = await waitFor(async () => {
      const n = await pushesFor('nia');
      return n.length ? n : undefined;
    });
    assert.equal(note.title, "It's a Match!");
    assert.equal(note.body, 'You and OMAR liked each other.');
    assert.equal(note.url, '/match/nia_omar');
    await new Promise((r) => setTimeout(r, 1500));
    assert.equal((await pushesFor('omar')).length, 0);
  });

  it('a message says who wrote, and shows the text only if the reader turned that on', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const f = ctx.firestore();
      await setup(f, 'pia', {});
      await setup(f, 'raj', { previews: true });
      await f.doc('matches/pia_raj').set({
        users: ['pia', 'raj'],
        lastMessage: null,
        unread: { pia: 0, raj: 0 },
        seen: {},
      });
    });
    const messages = db('pia').collection('matches/pia_raj/messages');
    await messages.add({ from: 'pia', text: 'Snorkelling on Saturday?', at: now() });
    await db('raj')
      .collection('matches/pia_raj/messages')
      .add({ from: 'raj', text: 'Yes!', at: now() });
    const [toRaj] = await waitFor(async () => {
      const n = (await pushesFor('raj')).filter((x) => x.kind === 'messages');
      return n.length ? n : undefined;
    });
    assert.deepEqual(
      { title: toRaj.title, body: toRaj.body, url: toRaj.url },
      { title: 'PIA', body: 'Snorkelling on Saturday?', url: '/chat/pia_raj' },
    );
    const [toPia] = await waitFor(async () => {
      const n = (await pushesFor('pia')).filter((x) => x.kind === 'messages');
      return n.length ? n : undefined;
    });
    assert.equal(toPia.body, 'Sent you a message');
  });
});

describe('photo storage', () => {
  const png = new Uint8Array([137, 80, 78, 71]);
  it('owner uploads images; others cannot upload to their folder', async () => {
    const mine = env.authenticatedContext('alice').storage().ref('users/alice/photos/1.jpg');
    await assertSucceeds(mine.put(png, { contentType: 'image/jpeg' }).then((r) => r));
    const theirs = env.authenticatedContext('bob').storage().ref('users/alice/photos/2.jpg');
    await assertFails(theirs.put(png, { contentType: 'image/jpeg' }).then((r) => r));
    const notImage = env.authenticatedContext('alice').storage().ref('users/alice/photos/3.txt');
    await assertFails(notImage.put(png, { contentType: 'text/plain' }).then((r) => r));
  });
});

describe('ID verification', () => {
  const jpg = new Uint8Array([255, 216, 255, 224]);
  // The functions use the project's default bucket, as they do in production.
  const BUCKET = 'gs://demo-reyva.appspot.com';
  const storageAs = (uid: string, claims?: Record<string, unknown>) =>
    env.authenticatedContext(uid, claims).storage(BUCKET);
  const rev = () => env.authenticatedContext('rev', { reviewer: true }).firestore();
  const request = (uid: string, files = [`verification/${uid}/front.jpg`]) => ({
    uid,
    status: 'pending',
    idType: 'national-id',
    files,
    submittedAt: now(),
  });
  const asServer = (fn: (f: firebase.firestore.Firestore) => Promise<unknown>) =>
    env.withSecurityRulesDisabled((ctx) => fn(ctx.firestore()).then(() => undefined));
  const pushes = async (uid: string) => {
    let out: Record<string, unknown>[] = [];
    await asServer(async (f) => {
      const snap = await f.collection('debugPushes').where('uid', '==', uid).get();
      out = snap.docs.map((d) => d.data());
    });
    return out;
  };

  it('needs a profile photo; the person reads their own request, nobody else but reviewers', async () => {
    await asServer((f) => f.doc('users/vee').set(profile('vee', { photos: [], visible: false })));
    await assertFails(db('vee').doc('verifications/vee').set(request('vee')));
    await seed('vee');
    await assertSucceeds(db('vee').doc('verifications/vee').set(request('vee')));
    await assertSucceeds(db('vee').doc('verifications/vee').get());
    await assertFails(db('bob').doc('verifications/vee').get());
    await assertSucceeds(rev().doc('verifications/vee').get());
    // Files must be in the person's own folder; no second request while one is pending.
    await assertFails(
      db('bob')
        .doc('verifications/bob')
        .set(request('bob', ['verification/vee/front.jpg'])),
    );
    await assertFails(db('vee').doc('verifications/vee').set(request('vee')));
  });

  it('only reviewers decide, and nobody can give themselves the tick', async () => {
    await seed('wes');
    await db('wes').doc('verifications/wes').set(request('wes'));
    await assertFails(db('wes').doc('verifications/wes').update({ status: 'approved' }));
    await assertFails(
      db('wes')
        .doc('users/wes')
        .set(profile('wes', { verified: true })),
    );
    await assertFails(
      rev().doc('verifications/wes').update({
        status: 'rejected',
        reason: 'not-a-reason',
        reviewedAt: now(),
        reviewer: 'rev',
      }),
    );
    // Reviewers can read the birthday to compare it with the ID; other people cannot.
    await asServer((f) =>
      f.doc('users/wes/private/info').set({ birthday: { year: 1998, month: 3, day: 14 } }),
    );
    await assertSucceeds(rev().doc('users/wes/private/info').get());
    await assertFails(db('bob').doc('users/wes/private/info').get());
  });

  it('approval gives the tick, deletes the ID photos and tells the person', async () => {
    await seed('xia');
    const front = storageAs('xia').ref('verification/xia/front.jpg');
    await assertSucceeds(front.put(jpg, { contentType: 'image/jpeg' }).then((r) => r));
    // The person can't read their ID back; other people can't upload into their folder.
    await assertFails(front.getDownloadURL());
    const intruder = storageAs('bob').ref('verification/xia/x.jpg');
    await assertFails(intruder.put(jpg, { contentType: 'image/jpeg' }).then((r) => r));
    const reviewerRef = storageAs('rev', { reviewer: true }).ref('verification/xia/front.jpg');
    await assertSucceeds(reviewerRef.getMetadata());

    await db('xia').doc('verifications/xia').set(request('xia'));
    await assertSucceeds(
      rev()
        .doc('verifications/xia')
        .update({ status: 'approved', reviewedAt: now(), reviewer: 'rev' }),
    );
    const user = await waitFor(async () => {
      let v: Record<string, unknown> | undefined;
      await asServer(async (f) => {
        const d = (await f.doc('users/xia').get()).data();
        if (d?.verified) v = d;
      });
      return v;
    });
    assert.equal(user.verified, true);
    const [note] = await waitFor(async () => {
      const n = await pushes('xia');
      return n.length ? n : undefined;
    });
    assert.equal(note.title, "You're verified ✓");
    // The ID photo is gone (not just hidden).
    await waitFor(async () =>
      reviewerRef.getMetadata().then(
        () => undefined,
        (e: Error) => (/object-not-found/.test(String(e)) ? true : undefined),
      ),
    );

    // Keeping the same name keeps the tick; a new first name must drop it.
    await assertSucceeds(
      db('xia')
        .doc('users/xia')
        .set(profile('xia', { verified: true })),
    );
    await assertFails(
      db('xia')
        .doc('users/xia')
        .set(profile('xia', { verified: true, name: 'Xiang' })),
    );
    await assertSucceeds(
      db('xia')
        .doc('users/xia')
        .set(profile('xia', { verified: false, name: 'Xiang' })),
    );
  });

  it('a rejection gives a reason, tells the person, and they can try again', async () => {
    await seed('yan');
    await db('yan').doc('verifications/yan').set(request('yan'));
    await assertSucceeds(
      rev().doc('verifications/yan').update({
        status: 'rejected',
        reason: 'blurry',
        reviewedAt: now(),
        reviewer: 'rev',
      }),
    );
    const [note] = await waitFor(async () => {
      const n = await pushes('yan');
      return n.length ? n : undefined;
    });
    assert.equal(note.title, "We couldn't verify your ID");
    await waitFor(async () => {
      let files: unknown[] | undefined;
      await asServer(async (f) => {
        const d = (await f.doc('verifications/yan').get()).data();
        if (d && (d.files as unknown[]).length === 0) files = d.files as unknown[];
      });
      return files;
    });
    await assertSucceeds(db('yan').doc('verifications/yan').set(request('yan')));
  });

  it('requests nobody reviewed within 30 days expire and their ID photos are deleted', async () => {
    const admin = await import('firebase-admin/app');
    if (!admin.getApps().length)
      admin.initializeApp({ projectId: 'demo-reyva', storageBucket: 'demo-reyva.appspot.com' });
    const { expireOldRequests } = await import('../src/verify');
    await seed('zed', 'zoe');
    const photo = storageAs('zed').ref('verification/zed/front.jpg');
    await photo.put(jpg, { contentType: 'image/jpeg' });
    const day = 24 * 60 * 60 * 1000;
    await asServer(async (f) => {
      const at = (ms: number) => firebase.firestore.Timestamp.fromMillis(Date.now() - ms);
      await f.doc('verifications/zed').set({ ...request('zed'), submittedAt: at(31 * day) });
      await f.doc('verifications/zoe').set({ ...request('zoe'), submittedAt: at(2 * day) });
    });
    assert.equal(await expireOldRequests(), 1);
    await asServer(async (f) => {
      assert.equal((await f.doc('verifications/zed').get()).data()?.status, 'expired');
      assert.equal((await f.doc('verifications/zoe').get()).data()?.status, 'pending');
    });
    const reviewer = storageAs('rev', { reviewer: true }).ref('verification/zed/front.jpg');
    await assert.rejects(reviewer.getMetadata(), /object-not-found/);
  });
});
