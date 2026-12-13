import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import type { SwipeAction } from '@/features/data';

/**
 * Likes made before someone has a photo (explore-first onboarding). They are kept on the phone
 * and sent once the first photo is added, so nobody gets a like from a profile they can't see.
 */
export type PendingLike = { to: string; action: Exclude<SwipeAction, 'pass'> };

// The web preview keeps them for the session only, like the rest of its sample data.
const PERSIST = Platform.OS !== 'web';
const memory = new Map<string, PendingLike[]>();
const key = (uid: string) => `reyva.pendingLikes.${uid}`;

export async function pendingLikes(uid: string): Promise<PendingLike[]> {
  if (!PERSIST) return memory.get(uid) ?? [];
  const raw = await AsyncStorage.getItem(key(uid)).catch(() => null);
  try {
    return raw ? (JSON.parse(raw) as PendingLike[]) : [];
  } catch {
    return [];
  }
}

async function store(uid: string, likes: PendingLike[]) {
  if (!PERSIST) {
    if (likes.length) memory.set(uid, likes);
    else memory.delete(uid);
    return;
  }
  if (likes.length) await AsyncStorage.setItem(key(uid), JSON.stringify(likes));
  else await AsyncStorage.removeItem(key(uid));
}

export async function holdLike(uid: string, like: PendingLike) {
  const likes = (await pendingLikes(uid)).filter((l) => l.to !== like.to);
  await store(uid, [...likes, like]);
}

/** Sends the held likes with `send`; any that fail stay held for next time. */
export async function sendPendingLikes(
  uid: string,
  send: (like: PendingLike) => Promise<void>,
): Promise<number> {
  const likes = await pendingLikes(uid);
  const left: PendingLike[] = [];
  for (const like of likes) {
    await send(like).catch(() => left.push(like));
  }
  await store(uid, left);
  return likes.length - left.length;
}
