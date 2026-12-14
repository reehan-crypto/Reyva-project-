import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import sharp from 'sharp';

const db = () => getFirestore();

/** users/{uid}/photos/… from a Storage download URL; anything else is ignored. */
export function photoPath(url: unknown, uid: string): string | null {
  if (typeof url !== 'string') return null;
  const m = /\/o\/([^?]+)/.exec(url);
  if (!m) return null;
  let path: string;
  try {
    path = decodeURIComponent(m[1]);
  } catch {
    return null;
  }
  return path.startsWith(`users/${uid}/photos/`) && !path.includes('..') ? path : null;
}

/**
 * The top of the upgrade sheet: how many people like you (that you haven't swiped on yet) and up
 * to four of their photos, shrunk to 8 px wide on the server so nobody can be recognised. Who
 * they are stays hidden until the person has See who likes you (Advanced and up).
 */
export const likesYouTeaser = onCall(async (req) => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in first.');
  const likes = await db()
    .collection('swipes')
    .where('to', '==', uid)
    .where('action', 'in', ['like', 'star'])
    .limit(300)
    .get();
  const from = [...new Set(likes.docs.map((d) => d.get('from') as string))];
  if (!from.length) return { count: 0, faces: [] };
  const refs = from.flatMap((f) => [
    db().doc(`swipes/${uid}_${f}`),
    db().doc(`blocks/${uid}_${f}`),
    db().doc(`blocks/${f}_${uid}`),
  ]);
  const seen = await db().getAll(...refs);
  const waiting = from.filter((_, i) => !seen.slice(i * 3, i * 3 + 3).some((d) => d.exists));
  const faces: string[] = [];
  for (const f of waiting) {
    if (faces.length >= 4) break;
    const face = await tinyFace(f);
    if (face) faces.push(face);
  }
  return { count: waiting.length, faces };
});

/** Someone's first photo shrunk to 8 px on the server, so nobody can be recognised from it. */
export async function tinyFace(uid: string): Promise<string | null> {
  const path = photoPath((await db().doc(`users/${uid}`).get()).get('photos')?.[0], uid);
  if (!path) return null;
  try {
    const [bytes] = await getStorage().bucket().file(path).download();
    const tiny = await sharp(bytes)
      .rotate()
      .resize(8, 8, { fit: 'cover' })
      .jpeg({ quality: 60 })
      .toBuffer();
    return `data:image/jpeg;base64,${tiny.toString('base64')}`;
  } catch {
    // Missing or unreadable photo.
    return null;
  }
}
