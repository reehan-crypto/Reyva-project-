import { initializeApp } from 'firebase-admin/app';
import { getStorage } from 'firebase-admin/storage';
import * as authV1 from 'firebase-functions/v1/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import {
  onDocumentCreated,
  onDocumentDeleted,
  onDocumentUpdated,
  onDocumentWritten,
} from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onObjectFinalized } from 'firebase-functions/v2/storage';
import { setGlobalOptions } from 'firebase-functions/v2';

import { cleanUpActivity, processCover } from './activities';
export {
  appStoreNotifications,
  billingAccountToken,
  cancelSubscription,
  confirmCheckout,
  expireSubscriptions,
  onSubscriptionWritten,
  paymentCallback,
  playNotifications,
  resumeSubscription,
  reviewSlip,
  startCheckout,
  submitSlip,
  verifyStorePurchase,
} from './billing';
export { likesYouTeaser } from './billing/teaser';
export {
  boostStatus,
  likesYou,
  orderDeck,
  quickMeetPeople,
  rewindSwipe,
  startBoost,
} from './features';
import { clearEndedBoosts, planOf } from './features';
import { FEATURES } from './billing/plans';
import { matchNote, messageNote, notify, quickMeetLikeNote } from './push';
import { decided, expireOldRequests } from './verify';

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
  if (action !== 'like' && action !== 'star') {
    // A new like from Quick Meet: the other person hears about it (once, not on edits).
    if (swipe.quickMeet && !event.data?.before?.exists)
      await quickMeetLike(from, to, swipe.quickMeet);
    return;
  }

  const [blockedA, blockedB] = await Promise.all([
    db.doc(`blocks/${from}_${to}`).get(),
    db.doc(`blocks/${to}_${from}`).get(),
  ]);
  if (blockedA.exists || blockedB.exists) return;

  const ref = db.doc(`matches/${matchId(from, to)}`);
  await db.runTransaction(async (tx) => {
    if ((await tx.get(ref)).exists) return;
    // A match that started in Quick Meet keeps the plan (the chat shows it with safety tips).
    const plan = swipe.quickMeet ?? back.data()?.quickMeet;
    tx.create(ref, {
      users: [from, to].sort(),
      createdAt: FieldValue.serverTimestamp(),
      lastMessage: null,
      unread: { [from]: 0, [to]: 0 },
      seen: {},
      ...(typeof plan === 'string' ? { quickMeet: plan } : {}),
    });
  });
});

async function quickMeetLike(from: string, to: string, plan: string) {
  const [blockA, blockB, target] = await Promise.all([
    db.doc(`blocks/${from}_${to}`).get(),
    db.doc(`blocks/${to}_${from}`).get(),
    planOf(to),
  ]);
  if (blockA.exists || blockB.exists) return;
  const name = FEATURES[target].likesYou ? await nameOf(from) : null;
  await notify(to, 'matches', () => quickMeetLikeNote(plan, name));
}

/** Once a day: finished Boosts are taken off profiles (the deck already ignores them). */
export const clearBoosts = onSchedule('every 24 hours', async () => {
  await clearEndedBoosts();
});

/** A block hides both people from each other and ends their match (and its chat). */
export const onBlock = onDocumentCreated('blocks/{blockId}', async (event) => {
  const block = event.data?.data();
  if (!block) return;
  const { from, to } = block as { from: string; to: string };
  const batch = db.batch();
  const hidden = { by: 'block', at: FieldValue.serverTimestamp() };
  batch.set(db.doc(`users/${from}/hidden/${to}`), hidden);
  batch.set(db.doc(`users/${to}/hidden/${from}`), hidden);
  await batch.commit();
  await db.recursiveDelete(db.doc(`matches/${matchId(from, to)}`));
});

/** Unblock: both people can see each other again, unless the other person blocked too. */
export const onUnblock = onDocumentDeleted('blocks/{blockId}', async (event) => {
  const block = event.data?.data();
  if (!block) return;
  const { from, to } = block as { from: string; to: string };
  if ((await db.doc(`blocks/${to}_${from}`).get()).exists) return;
  await Promise.all([
    db.doc(`users/${from}/hidden/${to}`).delete(),
    db.doc(`users/${to}/hidden/${from}`).delete(),
  ]);
});

const nameOf = async (uid: string) =>
  ((await db.doc(`users/${uid}`).get()).data()?.name as string | undefined) ?? 'Someone';

/** A new match: both people hear about it (if they want new-match notifications). */
export const onMatchCreated = onDocumentCreated('matches/{matchId}', async (event) => {
  const users = event.data?.data()?.users as [string, string] | undefined;
  if (!users) return;
  const [a, b] = users;
  const [nameA, nameB] = await Promise.all([nameOf(a), nameOf(b)]);
  const id = event.params.matchId;
  await Promise.all([
    notify(a, 'matches', () => matchNote(id, nameB)),
    notify(b, 'matches', () => matchNote(id, nameA)),
  ]);
});

/** A new message: keep the Chat list's last message and the other person's unread count. */
export const onMessage = onDocumentCreated(
  'matches/{matchId}/messages/{messageId}',
  async (event) => {
    const msg = event.data?.data();
    if (!msg) return;
    const matchId = event.params.matchId;
    const ref = db.doc(`matches/${matchId}`);
    const to = await db.runTransaction(async (tx) => {
      const match = await tx.get(ref);
      if (!match.exists) return undefined;
      const other = (match.data()!.users as string[]).find((u) => u !== msg.from);
      tx.update(ref, {
        lastMessage: { from: msg.from, text: msg.text, at: msg.at ?? FieldValue.serverTimestamp() },
        ...(other ? { [`unread.${other}`]: FieldValue.increment(1) } : {}),
      });
      return other;
    });
    if (!to) return;
    const fromName = await nameOf(msg.from as string);
    await notify(to, 'messages', (prefs) =>
      messageNote(matchId, fromName, msg.text as string, prefs.previews),
    );
  },
);

/** Unmatch (or block): the chat's messages go with the match. */
export const onMatchDeleted = onDocumentDeleted('matches/{matchId}', async (event) => {
  await db.recursiveDelete(db.collection(`matches/${event.params.matchId}/messages`));
});

/**
 * Delete account (required by the App Store): when a sign-in account is deleted, remove the
 * profile, private details, photos, swipes, matches with their messages, blocks, and any ID
 * verification request with its ID photos.
 * Reports someone filed stay for the safety team, and payment records (subscriptions, orders)
 * stay for the accounts.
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
  await db.doc(`verifications/${uid}`).delete();
  await db.doc(`usage/${uid}`).delete();
  await db.doc(`boosts/${uid}`).delete();
  await getStorage()
    .bucket()
    .deleteFiles({ prefix: `verification/${uid}/` })
    .catch(() => undefined);
});

/** A reviewer approved or rejected an ID: tick or not, ID photos deleted, person told. */
export const onVerificationDecided = onDocumentUpdated('verifications/{uid}', async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (before?.status !== 'pending' || !after || after.status === 'pending') return;
  if (after.status !== 'approved' && after.status !== 'rejected') return;
  await decided(event.params.uid, after.status);
});

/** Once a day: ID photos nobody reviewed within 30 days are deleted. */
export const expireVerifications = onSchedule('every 24 hours', async () => {
  await expireOldRequests();
});

export { adminRemoveParticipant, joinActivity, leaveActivity, suggestActivity } from './activities';

/** An admin uploaded a cover image: resize to WebP + thumbnail (see activities.ts). */
export const onActivityImage = onObjectFinalized({ memory: '1GiB' }, async (event) => {
  await processCover(event.data.name, event.data.contentType, Number(event.data.size));
});

/** Removed images, or a removed activity with its participants and images, are deleted. */
export const onActivityWritten = onDocumentWritten('activities/{id}', async (event) => {
  await cleanUpActivity(
    event.params.id,
    event.data?.before?.data() as never,
    event.data?.after?.data() as never,
  );
});
