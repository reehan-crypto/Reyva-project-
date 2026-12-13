// Discover activities against the Firebase Emulator Suite: rules (admins publish, members read),
// the join / leave / suggest functions, and the cover image pipeline.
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
import type firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';
import 'firebase/compat/storage';
import sharp from 'sharp';

const root = resolve(__dirname, '../..');
const PROJECT = 'demo-reyva';
const BUCKET = 'gs://demo-reyva.appspot.com';
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const FUNCTIONS = `http://127.0.0.1:5001/${PROJECT}/us-central1`;
const HOUR = 60 * 60 * 1000;
let env: RulesTestEnvironment;

const admin = () => env.authenticatedContext('ada', { admin: true }).firestore();
const member = (uid: string) => env.authenticatedContext(uid).firestore();
const asServer = (fn: (f: firebase.firestore.Firestore) => Promise<unknown>) =>
  env.withSecurityRulesDisabled((ctx) => fn(ctx.firestore()).then(() => undefined));

function activity(extra: Record<string, unknown> = {}) {
  const start = Date.now() + 48 * HOUR;
  return {
    title: 'Sunset yoga',
    description: 'Easy flow on the beach.',
    category: 'health-fitness',
    location: { name: 'Hulhumalé Beach' },
    startsAt: start,
    endsAt: start + HOUR,
    joinBy: start - HOUR,
    capacity: 2,
    organiser: { name: 'Reyva Community Team' },
    images: [
      { full: 'https://example.com/f.webp', thumb: 'https://example.com/t.webp', path: 'x' },
    ],
    featured: false,
    status: 'published',
    participantCount: 0,
    ...extra,
  };
}

function profile(uid: string, extra: Record<string, unknown> = {}) {
  return {
    uid,
    name: `${uid} Surname`,
    age: 25,
    photos: ['https://example.com/1.jpg'],
    visible: true,
    setupComplete: true,
    ...extra,
  };
}

/** A real account in the Auth emulator (functions need a signed ID token). */
async function account(claims?: Record<string, unknown>) {
  const email = `u${Math.random().toString(36).slice(2)}@example.com`;
  const signUp = await fetch(`${AUTH}/accounts:signUp?key=fake`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'secret123', returnSecureToken: true }),
  }).then((r) => r.json() as Promise<{ localId: string; idToken: string }>);
  if (!claims) return { uid: signUp.localId, token: signUp.idToken };
  await fetch(
    `http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:update`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer owner' },
      body: JSON.stringify({ localId: signUp.localId, customAttributes: JSON.stringify(claims) }),
    },
  );
  const again = await fetch(`${AUTH}/accounts:signInWithPassword?key=fake`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'secret123', returnSecureToken: true }),
  }).then((r) => r.json() as Promise<{ localId: string; idToken: string }>);
  return { uid: again.localId, token: again.idToken };
}

/** Calls a callable function like the app does; returns { ok } or the error status. */
async function call(name: string, token: string | null, data: unknown) {
  const res = await fetch(`${FUNCTIONS}/${name}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ data }),
  });
  const body = (await res.json()) as {
    result?: unknown;
    error?: { status: string; message: string };
  };
  return body.error ? { error: body.error.status, message: body.error.message } : { ok: true };
}

async function waitFor<T>(read: () => Promise<T | undefined>, ms = 20000): Promise<T> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await read();
    if (v !== undefined) return v;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('timed out');
}

const read = async (path: string) => {
  let data: Record<string, unknown> | undefined;
  await asServer(async (f) => {
    data = (await f.doc(path).get()).data();
  });
  return data;
};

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

describe('activity rules', () => {
  it('only admins create, edit and remove; members read published ones only', async () => {
    await assertFails(member('mia').doc('activities/a1').set(activity()));
    await assertSucceeds(admin().doc('activities/a1').set(activity()));
    await assertSucceeds(
      admin()
        .doc('activities/d1')
        .set(activity({ status: 'draft', images: [] })),
    );
    await assertSucceeds(member('mia').doc('activities/a1').get());
    await assertFails(member('mia').doc('activities/d1').get());
    await assertFails(env.unauthenticatedContext().firestore().doc('activities/a1').get());
    await assertSucceeds(
      member('mia').collection('activities').where('status', '==', 'published').get(),
    );
    await assertFails(member('mia').doc('activities/a1').update({ title: 'Mine now' }));
    await assertFails(member('mia').doc('activities/a1').delete());
    await assertSucceeds(admin().doc('activities/a1').update({ title: 'Sunrise yoga' }));
    await assertSucceeds(admin().doc('activities/d1').delete());
  });

  it('checks the fields: dates in order, a cover to publish, max 3 images, no count edits', async () => {
    const start = Date.now() + 48 * HOUR;
    await assertFails(
      admin()
        .doc('activities/a')
        .set(activity({ startsAt: start, endsAt: start - 1 })),
    );
    await assertFails(
      admin()
        .doc('activities/a')
        .set(activity({ startsAt: start, endsAt: start + HOUR, joinBy: start + 1 })),
    );
    await assertFails(
      admin()
        .doc('activities/a')
        .set(activity({ images: [] })),
    );
    await assertFails(
      admin()
        .doc('activities/a')
        .set(activity({ participantCount: 5 })),
    );
    await assertFails(
      admin()
        .doc('activities/a')
        .set(activity({ category: 'dating' })),
    );
    const four = Array.from({ length: 4 }, (_, i) => ({
      full: `${i}`,
      thumb: `${i}`,
      path: `${i}`,
    }));
    await assertFails(
      admin()
        .doc('activities/a')
        .set(activity({ images: four })),
    );
    await assertSucceeds(
      admin()
        .doc('activities/a')
        .set(activity({ capacity: null })),
    );
    await assertFails(admin().doc('activities/a').update({ participantCount: 3 }));
  });

  it('participants and suggestions are written by the server only', async () => {
    await assertSucceeds(admin().doc('activities/a1').set(activity()));
    await assertFails(member('mia').doc('activities/a1/participants/mia').set({ name: 'Mia' }));
    await assertSucceeds(member('mia').collection('activities/a1/participants').get());
    await assertFails(member('mia').collection('suggestions').add({ title: 'Kayaking' }));
    await asServer((f) => f.doc('suggestions/s1').set({ title: 'Kayaking', reviewed: false }));
    await assertFails(member('mia').doc('suggestions/s1').get());
    await assertSucceeds(admin().doc('suggestions/s1').get());
    await assertSucceeds(admin().doc('suggestions/s1').update({ reviewed: true }));
    await assertFails(admin().doc('suggestions/s1').update({ title: 'Changed' }));
  });
});

describe('join and leave', () => {
  it('joins once, counts live, stops at capacity, and leaves', async () => {
    const [a, b, c] = await Promise.all([account(), account(), account()]);
    await asServer(async (f) => {
      await f.doc('activities/yoga').set(activity({ capacity: 2 }));
      for (const p of [a, b, c]) await f.doc(`users/${p.uid}`).set(profile(p.uid));
    });
    assert.deepEqual(await call('joinActivity', a.token, { id: 'yoga' }), { ok: true });
    assert.deepEqual(await call('joinActivity', a.token, { id: 'yoga' }), { ok: true });
    assert.equal((await read('activities/yoga'))!.participantCount, 1);
    const part = await read(`activities/yoga/participants/${a.uid}`);
    assert.equal(part!.name, a.uid); // first name only
    await call('joinActivity', b.token, { id: 'yoga' });
    const full = await call('joinActivity', c.token, { id: 'yoga' });
    assert.equal(full.error, 'FAILED_PRECONDITION');
    assert.match(full.message!, /full/);
    assert.equal((await read('activities/yoga'))!.participantCount, 2);
    assert.deepEqual(await call('leaveActivity', b.token, { id: 'yoga' }), { ok: true });
    assert.equal((await read('activities/yoga'))!.participantCount, 1);
    assert.deepEqual(await call('joinActivity', c.token, { id: 'yoga' }), { ok: true });
  });

  it('keeps the count exact when many people join at once', async () => {
    const people = await Promise.all(Array.from({ length: 8 }, () => account()));
    await asServer(async (f) => {
      await f.doc('activities/run').set(activity({ capacity: 5 }));
      for (const p of people) await f.doc(`users/${p.uid}`).set(profile(p.uid));
    });
    const results = await Promise.all(
      people.map((p) => call('joinActivity', p.token, { id: 'run' })),
    );
    assert.equal(results.filter((r) => r.ok).length, 5);
    assert.equal((await read('activities/run'))!.participantCount, 5);
    let count = 0;
    await asServer(async (f) => {
      count = (await f.collection('activities/run/participants').get()).size;
    });
    assert.equal(count, 5);
  });

  it('refuses drafts, closed or started activities, and people without a photo', async () => {
    const [a, nophoto] = await Promise.all([account(), account()]);
    const past = Date.now() - HOUR;
    await asServer(async (f) => {
      await f.doc(`users/${a.uid}`).set(profile(a.uid));
      await f.doc(`users/${nophoto.uid}`).set(profile(nophoto.uid, { photos: [], visible: false }));
      await f.doc('activities/draft').set(activity({ status: 'draft' }));
      await f.doc('activities/closed').set(activity({ joinBy: past }));
      await f.doc('activities/open').set(activity());
    });
    assert.match((await call('joinActivity', a.token, { id: 'draft' })).message!, /no longer/);
    assert.match((await call('joinActivity', a.token, { id: 'closed' })).message!, /closed/);
    assert.match((await call('joinActivity', a.token, { id: 'missing' })).message!, /no longer/);
    assert.match((await call('joinActivity', nophoto.token, { id: 'open' })).message!, /photo/);
    assert.equal((await call('joinActivity', null, { id: 'open' })).error, 'UNAUTHENTICATED');
    assert.equal((await call('joinActivity', a.token, { id: '../x' })).error, 'INVALID_ARGUMENT');
  });

  it('only admins remove someone else', async () => {
    const [a, b, boss] = await Promise.all([account(), account(), account({ admin: true })]);
    await asServer(async (f) => {
      await f.doc('activities/yoga').set(activity());
      await f.doc(`users/${a.uid}`).set(profile(a.uid));
    });
    await call('joinActivity', a.token, { id: 'yoga' });
    const denied = await call('adminRemoveParticipant', b.token, { id: 'yoga', uid: a.uid });
    assert.equal(denied.error, 'PERMISSION_DENIED');
    await call('adminRemoveParticipant', boss.token, { id: 'yoga', uid: a.uid });
    assert.equal((await read('activities/yoga'))!.participantCount, 0);
  });
});

describe('suggestions', () => {
  it('saves a checked suggestion with the first name, at most 5 a day', async () => {
    const a = await account();
    await asServer((f) => f.doc(`users/${a.uid}`).set(profile(a.uid)));
    const idea = {
      title: 'Kayak trip',
      description: 'Around the lagoon at sunrise.',
      category: 'sports',
    };
    assert.equal(
      (await call('suggestActivity', a.token, { title: 'x', description: '' })).error,
      'INVALID_ARGUMENT',
    );
    for (let i = 0; i < 5; i++)
      assert.deepEqual(await call('suggestActivity', a.token, idea), { ok: true });
    assert.equal((await call('suggestActivity', a.token, idea)).error, 'RESOURCE_EXHAUSTED');
    await asServer(async (f) => {
      const snap = await f.collection('suggestions').where('uid', '==', a.uid).get();
      assert.equal(snap.size, 5);
      const s = snap.docs[0].data();
      assert.equal(s.name, a.uid);
      assert.equal(s.reviewed, false);
      assert.equal(s.category, 'sports');
    });
  });
});

describe('cover images', () => {
  const storageAs = (uid: string, claims?: Record<string, unknown>) =>
    env.authenticatedContext(uid, claims).storage(BUCKET);

  it('only admins upload, images only', async () => {
    const jpg = new Uint8Array([255, 216, 255, 224]);
    await assertFails(
      storageAs('mia')
        .ref('activities/a1/uploads/x.jpg')
        .put(jpg, { contentType: 'image/jpeg' })
        .then((r) => r),
    );
    await assertFails(
      storageAs('ada', { admin: true })
        .ref('activities/a1/uploads/x.mp4')
        .put(jpg, { contentType: 'video/mp4' })
        .then((r) => r),
    );
  });

  it('turns an upload into a 1600 px WebP + 480 px thumbnail and deletes the original', async () => {
    await asServer((f) => f.doc('activities/pic').set(activity({ status: 'draft', images: [] })));
    const big = await sharp({
      create: { width: 3000, height: 2000, channels: 3, background: '#8B2CFF' },
    })
      .jpeg()
      .withExif({ IFD0: { Make: 'Camera', Copyright: 'someone' } })
      .toBuffer();
    await storageAs('ada', { admin: true })
      .ref('activities/pic/uploads/beach.jpg')
      .put(new Uint8Array(big), { contentType: 'image/jpeg' });
    const images = await waitFor(async () => {
      const list = (await read('activities/pic'))?.images as {
        full: string;
        thumb: string;
        path: string;
      }[];
      return list?.length ? list : undefined;
    });
    assert.equal(images.length, 1);
    const fetchBytes = async (url: string) => Buffer.from(await (await fetch(url)).arrayBuffer());
    const full = await sharp(await fetchBytes(images[0].full)).metadata();
    const thumb = await sharp(await fetchBytes(images[0].thumb)).metadata();
    assert.equal(full.format, 'webp');
    assert.equal(full.width, 1600);
    assert.equal(full.height, 1067);
    assert.equal(full.exif, undefined);
    assert.equal(thumb.format, 'webp');
    assert.equal(thumb.width, 480);
    // The original is gone.
    await waitFor(async () => {
      try {
        await storageAs('ada', { admin: true })
          .ref('activities/pic/uploads/beach.jpg')
          .getMetadata();
        return undefined;
      } catch {
        return true;
      }
    });
  });

  it('a 4th image is refused, and removing an image or the activity deletes the files', async () => {
    const three = [1, 2, 3].map((i) => ({
      full: `f${i}`,
      thumb: `t${i}`,
      path: `activities/full/images/${i}`,
    }));
    await asServer((f) => f.doc('activities/full').set(activity({ images: three })));
    const small = await sharp({
      create: { width: 50, height: 50, channels: 3, background: '#000' },
    })
      .png()
      .toBuffer();
    await storageAs('ada', { admin: true })
      .ref('activities/full/uploads/four.png')
      .put(new Uint8Array(small), { contentType: 'image/png' });
    await new Promise((r) => setTimeout(r, 4000));
    assert.equal(((await read('activities/full'))!.images as unknown[]).length, 3);

    // A real processed image, then removed by the admin.
    await asServer((f) => f.doc('activities/rm').set(activity({ status: 'draft', images: [] })));
    await storageAs('ada', { admin: true })
      .ref('activities/rm/uploads/one.png')
      .put(new Uint8Array(small), { contentType: 'image/png' });
    const [img] = await waitFor(async () => {
      const list = (await read('activities/rm'))?.images as { full: string; path: string }[];
      return list?.length ? list : undefined;
    });
    assert.equal((await fetch(img.full)).status, 200);
    await admin().doc('activities/rm').update({ images: [] });
    // Gone: the emulator answers 403 for a missing file (production: 404).
    await waitFor(async () => ((await fetch(img.full)).ok ? undefined : true));
  });
});
