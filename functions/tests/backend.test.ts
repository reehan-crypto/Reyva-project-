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
    photos: [],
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
    ...extra,
  };
}

const db = (uid?: string) =>
  (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();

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
  it('rejects under-18s and profiles without nationality or language', async () => {
    await assertFails(
      db('alice')
        .doc('users/alice')
        .set(profile('alice', { age: 17 })),
    );
    await assertFails(
      db('alice')
        .doc('users/alice')
        .set(profile('alice', { nationalities: [] })),
    );
    await assertFails(
      db('alice')
        .doc('users/alice')
        .set(profile('alice', { languages: [] })),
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
    });
    const snap = await db('me')
      .collection('users')
      .where('setupComplete', '==', true)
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
    await assertSucceeds(
      db('alice').doc('swipes/alice_bob').set({ from: 'alice', to: 'bob', action: 'pass' }),
    );
    await assertFails(
      db('alice').doc('swipes/bob_alice').set({ from: 'bob', to: 'alice', action: 'like' }),
    );
    await assertFails(db('bob').doc('swipes/alice_bob').get());
    await assertSucceeds(db('alice').doc('swipes/alice_bob').get());
  });
  it('nobody can create a match directly', async () => {
    await assertFails(
      db('alice')
        .doc('matches/alice_bob')
        .set({ users: ['alice', 'bob'] }),
    );
  });
  it('a like back makes a match that both can read, and a third person cannot', async () => {
    await db('alice').doc('swipes/alice_bob').set({ from: 'alice', to: 'bob', action: 'like' });
    await db('bob').doc('swipes/bob_alice').set({ from: 'bob', to: 'alice', action: 'star' });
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
    await db('alice').doc('swipes/alice_bob').set({ from: 'alice', to: 'bob', action: 'like' });
    await db('bob').doc('swipes/bob_alice').set({ from: 'bob', to: 'alice', action: 'pass' });
    await new Promise((r) => setTimeout(r, 3000));
    await env.withSecurityRulesDisabled(async (ctx) => {
      assert.equal((await ctx.firestore().doc('matches/alice_bob').get()).exists, false);
    });
  });
});

describe('chat messages', () => {
  it('only the two matched people, text up to 1,000 characters', async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      ctx
        .firestore()
        .doc('matches/alice_bob')
        .set({ users: ['alice', 'bob'] }),
    );
    const msg = (from: string, text: string) => ({ from, text });
    await assertSucceeds(
      db('alice').collection('matches/alice_bob/messages').add(msg('alice', 'Hi!')),
    );
    await assertFails(
      db('carol').collection('matches/alice_bob/messages').add(msg('carol', 'Hi!')),
    );
    await assertFails(db('alice').collection('matches/alice_bob/messages').add(msg('bob', 'Hi!')));
    await assertFails(
      db('alice')
        .collection('matches/alice_bob/messages')
        .add(msg('alice', 'x'.repeat(1001))),
    );
    await assertFails(db('carol').collection('matches/alice_bob/messages').get());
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
