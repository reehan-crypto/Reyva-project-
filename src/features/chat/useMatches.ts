import { useEffect, useState } from 'react';

import { backend, type Match, type UserProfile } from '@/features/data';

/** A match with the other person's profile (null while it loads or if it was deleted). */
export type MatchItem = { match: Match; other: UserProfile | null; otherUid: string };

const profiles = new Map<string, Promise<UserProfile | null>>();

/** Profiles of matched and blocked people, fetched once per app run. */
export function profileOf(uid: string) {
  let p = profiles.get(uid);
  if (!p) {
    p = backend.getProfile(uid).catch(() => null);
    profiles.set(uid, p);
  }
  return p;
}

const otherOf = (m: Match, uid: string) => (m.users[0] === uid ? m.users[1] : m.users[0]);

/** Live matches of the signed-in person with the other person's profile, newest first. */
export function useMatches(me: UserProfile) {
  const [items, setItems] = useState<MatchItem[] | null>(null);
  useEffect(() => {
    let live = true;
    let version = 0;
    const stop = backend.onMatches(me.uid, (matches) => {
      const v = ++version;
      Promise.all(
        matches.map(async (match) => {
          const otherUid = otherOf(match, me.uid);
          return { match, otherUid, other: await profileOf(otherUid) };
        }),
      ).then((list) => live && v === version && setItems(list));
    });
    return () => {
      live = false;
      stop();
    };
  }, [me.uid]);
  return items;
}

/** "New matches" (no messages yet) and conversations (newest message first). */
export function splitChats(items: MatchItem[]) {
  const fresh = items.filter((i) => !i.match.lastMessage);
  const chats = items
    .filter((i) => i.match.lastMessage)
    .sort((a, b) => b.match.lastMessage!.at - a.match.lastMessage!.at);
  return { fresh, chats };
}
