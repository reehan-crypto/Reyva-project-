// Discover activities: published by Reyva admins, joined and left by members.
// Joining and leaving run here (not in the app) so the live count and the capacity limit stay
// exact when many people tap Join at once.
import { randomUUID } from 'node:crypto';

import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { HttpsError, onCall, type CallableRequest } from 'firebase-functions/v2/https';
import sharp from 'sharp';

export const MAX_IMAGES = 3;
export const SUGGESTIONS_PER_DAY = 5;
/** Longest side of the full image and width of the thumbnail, in pixels. */
export const FULL_SIZE = 1600;
export const THUMB_SIZE = 480;
/** Uploads larger than this are deleted without processing (the admin page also refuses them). */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const CATEGORIES = ['community', 'health-fitness', 'sports', 'helping-others'];
const DAY = 24 * 60 * 60 * 1000;

const db = () => getFirestore();
const isAdmin = (req: CallableRequest) => req.auth?.token.admin === true;

function signedIn(req: CallableRequest): string {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
  return req.auth.uid;
}

function activityId(data: unknown): string {
  const id = (data as { id?: unknown } | null)?.id;
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) {
    throw new HttpsError('invalid-argument', 'Unknown activity.');
  }
  return id;
}

/** Why someone can't join right now, or null if they can. */
export function joinProblem(
  a: {
    status?: string;
    joinBy: number;
    startsAt: number;
    capacity: number | null;
    participantCount: number;
  },
  now: number,
): 'not-found' | 'closed' | 'started' | 'full' | null {
  if (a.status !== 'published') return 'not-found';
  if (now >= a.startsAt) return 'started';
  if (now >= a.joinBy) return 'closed';
  if (a.capacity !== null && a.participantCount >= a.capacity) return 'full';
  return null;
}

const MESSAGES = {
  'not-found': 'This activity is no longer available.',
  closed: 'Joining for this activity has closed.',
  started: 'This activity has already started.',
  full: 'This activity is full.',
} as const;

/** Join an activity (members with a finished profile and a photo). */
export const joinActivity = onCall(async (req) => {
  const uid = signedIn(req);
  const id = activityId(req.data);
  const user = (await db().doc(`users/${uid}`).get()).data();
  if (!user || user.visible !== true || !(user.photos as string[] | undefined)?.length) {
    throw new HttpsError('failed-precondition', 'Add a profile photo to join activities.');
  }
  const ref = db().doc(`activities/${id}`);
  const mine = ref.collection('participants').doc(uid);
  await db().runTransaction(async (tx) => {
    const [snap, already] = await Promise.all([tx.get(ref), tx.get(mine)]);
    if (already.exists) return;
    const a = snap.data();
    const problem = a ? joinProblem(a as never, Date.now()) : 'not-found';
    if (problem)
      throw new HttpsError('failed-precondition', MESSAGES[problem], { reason: problem });
    tx.create(mine, {
      name: String(user.name ?? '').split(' ')[0],
      age: user.age ?? null,
      photo: (user.photos as string[])[0] ?? null,
      verified: user.verified === true,
      joinedAt: Date.now(),
    });
    tx.update(ref, { participantCount: FieldValue.increment(1) });
  });
  return { ok: true };
});

async function removeParticipant(id: string, uid: string) {
  const ref = db().doc(`activities/${id}`);
  const theirs = ref.collection('participants').doc(uid);
  await db().runTransaction(async (tx) => {
    const [snap, part] = await Promise.all([tx.get(ref), tx.get(theirs)]);
    if (!part.exists) return;
    tx.delete(theirs);
    if (snap.exists && (snap.data()!.participantCount ?? 0) > 0) {
      tx.update(ref, { participantCount: FieldValue.increment(-1) });
    }
  });
}

/** Leave an activity (any time before it starts). */
export const leaveActivity = onCall(async (req) => {
  const uid = signedIn(req);
  const id = activityId(req.data);
  const a = (await db().doc(`activities/${id}`).get()).data();
  if (a && Date.now() >= a.startsAt) {
    throw new HttpsError('failed-precondition', 'This activity has already started.');
  }
  await removeParticipant(id, uid);
  return { ok: true };
});

/** Admins: remove someone from an activity. */
export const adminRemoveParticipant = onCall(async (req) => {
  if (!isAdmin(req)) throw new HttpsError('permission-denied', 'Admins only.');
  const id = activityId(req.data);
  const uid = (req.data as { uid?: unknown }).uid;
  if (typeof uid !== 'string' || !uid) throw new HttpsError('invalid-argument', 'Who?');
  await removeParticipant(id, uid);
  return { ok: true };
});

/** Checks a suggestion from the app; returns the cleaned fields. */
export function cleanSuggestion(data: unknown) {
  const d = (data ?? {}) as Record<string, unknown>;
  const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const s = {
    title: text(d.title, 80),
    description: text(d.description, 1000),
    category: CATEGORIES.includes(d.category as string) ? (d.category as string) : null,
    whenWhere: text(d.whenWhere, 200),
  };
  if (s.title.length < 3 || s.description.length < 10) return null;
  return s;
}

/** Members suggest an activity for the team (at most 5 a day). They can't publish. */
export const suggestActivity = onCall(async (req) => {
  const uid = signedIn(req);
  const s = cleanSuggestion(req.data);
  if (!s) throw new HttpsError('invalid-argument', 'Add a title and a short description.');
  const recent = await db()
    .collection('suggestions')
    .where('uid', '==', uid)
    .where('createdAt', '>', Date.now() - DAY)
    .count()
    .get();
  if (recent.data().count >= SUGGESTIONS_PER_DAY) {
    throw new HttpsError('resource-exhausted', 'Thanks! You can send more ideas tomorrow.');
  }
  const name = ((await db().doc(`users/${uid}`).get()).data()?.name as string | undefined) ?? '';
  await db()
    .collection('suggestions')
    .add({ ...s, uid, name: name.split(' ')[0], createdAt: Date.now(), reviewed: false });
  return { ok: true };
});

/**
 * An admin uploaded a cover to activities/{id}/uploads/: make a 1600 px WebP and a 480 px WebP
 * thumbnail (turned upright, location and camera data removed), delete the original, and add
 * both links to the activity. A 4th image, a non-image or an oversized file is just deleted.
 */
export async function processCover(name: string, contentType: string | undefined, size: number) {
  const m = /^activities\/([A-Za-z0-9_-]{1,64})\/uploads\/([^/]+)$/.exec(name);
  if (!m) return 'ignored';
  const [, id, file] = m;
  const bucket = getStorage().bucket();
  const original = bucket.file(name);
  const ref = db().doc(`activities/${id}`);
  const drop = async (why: string) => {
    await original.delete().catch(() => undefined);
    return why;
  };
  if (!contentType?.startsWith('image/') || size > MAX_UPLOAD_BYTES) return drop('rejected');
  const activity = await ref.get();
  if (!activity.exists) return drop('no-activity');
  // organiser-*.webp: the organiser's round photo (256 px square) instead of a cover.
  const organiser = file.startsWith('organiser');
  if (!organiser && (activity.data()!.images ?? []).length >= MAX_IMAGES) return drop('too-many');

  const [input] = await original.download();
  const base = () => sharp(input, { failOn: 'error' }).rotate();
  if (organiser) return saveOrganiserPhoto(id, name, base);
  let full: Buffer;
  let thumb: Buffer;
  try {
    full = await base()
      .resize({ width: FULL_SIZE, height: FULL_SIZE, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
    thumb = await base()
      .resize({ width: THUMB_SIZE, withoutEnlargement: true })
      .webp({ quality: 75 })
      .toBuffer();
  } catch {
    return drop('unreadable');
  }
  const stem =
    file
      .replace(/\.[^.]*$/, '')
      .replace(/[^A-Za-z0-9_-]/g, '')
      .slice(0, 40) || 'cover';
  const path = `activities/${id}/images/${Date.now()}-${stem}`;
  const fullFile = bucket.file(`${path}-full.webp`);
  const thumbFile = bucket.file(`${path}-thumb.webp`);
  const [fullUrl, thumbUrl] = await Promise.all([
    saveWebp(bucket.name, fullFile, full),
    saveWebp(bucket.name, thumbFile, thumb),
  ]);
  const added = await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const images = (snap.data()?.images ?? []) as unknown[];
    if (!snap.exists || images.length >= MAX_IMAGES) return false;
    tx.update(ref, { images: [...images, { full: fullUrl, thumb: thumbUrl, path }] });
    return true;
  });
  if (!added) {
    await Promise.all([fullFile.delete(), thumbFile.delete()]).catch(() => undefined);
    return drop('too-many');
  }
  await original.delete().catch(() => undefined);
  return 'added';
}

async function saveOrganiserPhoto(id: string, name: string, base: () => sharp.Sharp) {
  const bucket = getStorage().bucket();
  const original = bucket.file(name);
  let photo: Buffer;
  try {
    photo = await base().resize(256, 256, { fit: 'cover' }).webp({ quality: 80 }).toBuffer();
  } catch {
    await original.delete().catch(() => undefined);
    return 'unreadable';
  }
  const path = `activities/${id}/images/${Date.now()}-organiser`;
  const file = bucket.file(`${path}-photo.webp`);
  const url = await saveWebp(bucket.name, file, photo);
  await db()
    .doc(`activities/${id}`)
    .update({ 'organiser.photo': url, 'organiser.photoPath': path });
  await original.delete().catch(() => undefined);
  return 'organiser';
}

/** Saves a WebP with a download token and returns its download link (as getDownloadURL would). */
async function saveWebp(
  bucket: string,
  file: ReturnType<ReturnType<ReturnType<typeof getStorage>['bucket']>['file']>,
  data: Buffer,
) {
  const token = randomUUID();
  await file.save(data, {
    metadata: {
      contentType: 'image/webp',
      cacheControl: 'public, max-age=31536000',
      metadata: { firebaseStorageDownloadTokens: token },
    },
  });
  const emulator = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
  const base = emulator ? `http://${emulator}` : 'https://firebasestorage.googleapis.com';
  return `${base}/v0/b/${bucket}/o/${encodeURIComponent(file.name)}?alt=media&token=${token}`;
}

/**
 * Images an admin removed or replaced (covers, organiser photo), or all of them when the activity
 * is removed, are deleted.
 */
type Stored = { images?: { path?: string }[]; organiser?: { photoPath?: string } };

export async function cleanUpActivity(
  id: string,
  before: Stored | undefined,
  after: Stored | undefined,
) {
  const bucket = getStorage().bucket();
  if (!after) {
    await db().recursiveDelete(db().collection(`activities/${id}/participants`));
    await bucket.deleteFiles({ prefix: `activities/${id}/` }).catch(() => undefined);
    return;
  }
  const kept = new Set((after.images ?? []).map((i) => i.path));
  const gone = (before?.images ?? []).map((i) => i.path).filter((p) => p && !kept.has(p));
  const oldPhoto = before?.organiser?.photoPath;
  if (oldPhoto && oldPhoto !== after.organiser?.photoPath) gone.push(oldPhoto);
  await Promise.all(
    gone.map((p) => bucket.deleteFiles({ prefix: `${p}-` }).catch(() => undefined)),
  );
}
