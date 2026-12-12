import { initializeApp } from 'firebase-admin/app';
import { getStorage } from 'firebase-admin/storage';
import * as authV1 from 'firebase-functions/v1/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { onDocumentCreated, onDocumentWritten } from 'firebase-functions/v2/firestore';
import { setGlobalOptions } from 'firebase-functions/v2';

initializeApp();
setGlobalOptions({ maxInstances: 10 });
const db = getFirestore();

const matchId = (a: string, b: string) => [a, b].sort().join('_');

/**
 * A like or super like that meets a like back becomes a match. Runs on the server so nobody can
 * make a match without the other person's like.
 */
export const onSwipe = onDocumentWritten('swipes/{swipeId}', async (event) => {
  const swipe = event.data?.after?.data();
  if (!swipe || (swipe.action !== 'like' && swipe.action !== 'star')) return;
  const { from, to } = swipe as { from: string; to: string };
  const back = await db.doc(`swipes/${to}_${from}`).get();
  const action = back.data()?.action;
  if (action !== 'like' && action !== 'star') return;

  const [blockedA, blockedB] = await Promise.all([
    db.doc(`blocks/${from}_${to}`).get(),
    db.doc(`blocks/${to}_${from}`).get(),
  ]);
  if (blockedA.exists || blockedB.exists) return;

  const ref = db.doc(`matches/${matchId(from, to)}`);
  await db.runTransaction(async (tx) => {
    if ((await tx.get(ref)).exists) return;
    tx.create(ref, { users: [from, to].sort(), createdAt: FieldValue.serverTimestamp() });
  });
});

/** A block hides both people from each other and ends their match (and its chat). */
export const onBlock = onDocumentCreated('blocks/{blockId}', async (event) => {
  const block = event.data?.data();
  if (!block) return;
  const { from, to } = block as { from: string; to: string };
  const batch = db.batch();
  batch.set(db.doc(`users/${from}/hidden/${to}`), { at: FieldValue.serverTimestamp() });
  batch.set(db.doc(`users/${to}/hidden/${from}`), { at: FieldValue.serverTimestamp() });
  await batch.commit();
  await db.recursiveDelete(db.doc(`matches/${matchId(from, to)}`));
});

/**
 * Delete account (required by the App Store): when a sign-in account is deleted, remove the
 * profile, private details, photos, swipes, matches with their messages, and blocks.
 * Reports someone filed stay for the safety team.
 */
export const onUserDeleted = authV1.user().onDelete(async (user) => {
  const uid = user.uid;
  await db.recursiveDelete(db.doc(`users/${uid}`));
  const queries = [
    db.collection('swipes').where('from', '==', uid),
    db.collection('swipes').where('to', '==', uid),
    db.collection('blocks').where('from', '==', uid),
    db.collection('blocks').where('to', '==', uid),
  ];
  for (const q of queries) {
    const snap = await q.get();
    await Promise.all(snap.docs.map((d) => d.ref.delete()));
  }
  const matches = await db.collection('matches').where('users', 'array-contains', uid).get();
  await Promise.all(matches.docs.map((d) => db.recursiveDelete(d.ref)));
  await getStorage()
    .bucket()
    .deleteFiles({ prefix: `users/${uid}/` })
    .catch(() => undefined);
});
