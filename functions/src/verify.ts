import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

import { notify, type PushNote } from './push';

/** ID photos waiting longer than this are deleted and the person is asked to submit again. */
export const MAX_PENDING_DAYS = 30;

const REASONS: Record<string, string> = {
  blurry: 'The photo was too blurry to read.',
  expired: 'The ID has expired.',
  'not-government-id': "That isn't a government-issued ID.",
  'details-mismatch': "The name or date of birth doesn't match your profile.",
  'face-mismatch': "The face on the ID doesn't match your photos.",
  other: "We couldn't check your ID.",
};
export const reasonText = (reason: string) => REASONS[reason] ?? REASONS.other;

export const approvedNote: PushNote = {
  title: "You're verified ✓",
  body: 'Your profile now shows a verified tick.',
  url: '/my-profile',
};
export const rejectedNote: PushNote = {
  title: "We couldn't verify your ID",
  body: 'Open Reyva to see why and try again.',
  url: '/my-profile',
};

async function deleteIdPhotos(uid: string) {
  await getStorage()
    .bucket()
    .deleteFiles({ prefix: `verification/${uid}/` })
    .catch(() => undefined);
}

/**
 * A reviewer approved or rejected a request: set or clear the tick, delete the ID photos (only
 * the outcome is kept) and tell the person.
 */
export async function decided(uid: string, status: string) {
  const db = getFirestore();
  await deleteIdPhotos(uid);
  await db.doc(`verifications/${uid}`).update({ files: [] });
  if (status === 'approved') {
    await db.doc(`users/${uid}`).update({ verified: true });
    await notify(uid, 'account', () => approvedNote);
  } else if (status === 'rejected') {
    await notify(uid, 'account', () => rejectedNote);
  }
}

/** Requests nobody reviewed in time: delete the ID photos and mark them expired. */
export async function expireOldRequests(now = Date.now()) {
  const db = getFirestore();
  const cutoff = Timestamp.fromMillis(now - MAX_PENDING_DAYS * 24 * 60 * 60 * 1000);
  const old = await db
    .collection('verifications')
    .where('status', '==', 'pending')
    .where('submittedAt', '<', cutoff)
    .get();
  for (const doc of old.docs) {
    await deleteIdPhotos(doc.id);
    await doc.ref.update({
      status: 'expired',
      files: [],
      reviewedAt: FieldValue.serverTimestamp(),
    });
  }
  return old.size;
}
