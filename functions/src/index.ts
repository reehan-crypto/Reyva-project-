import { initializeApp } from 'firebase-admin/app';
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
