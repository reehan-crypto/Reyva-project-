import { useEffect } from 'react';

import { backend, canLike, useProfile } from '@/features/data';

import { sendPendingLikes } from './pendingLikes';

/** Sends likes held while someone had no photo, as soon as they add one. */
export function PendingLikes() {
  const { profile } = useProfile();
  const uid = profile && canLike(profile) ? profile.uid : null;
  useEffect(() => {
    if (!uid) return;
    sendPendingLikes(uid, (l) => backend.swipe(uid, l.to, l.action)).catch(() => undefined);
  }, [uid]);
  return null;
}
