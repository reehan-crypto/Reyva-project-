import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { FEATURES, maldivesDay } from '@/features/billing/plans';
import { usePlans } from '@/features/billing/store';
import {
  backend,
  dailyPicks,
  PICKS_PER_DAY,
  reasonsFor,
  type BoostStatus,
  type DailyPick,
  type LikesYou,
  type UserProfile,
} from '@/features/data';

const key = (uid: string) => `reyva.picks.${uid}`;

async function loadPicks(me: UserProfile, count: number) {
  const day = maldivesDay(Date.now());
  const [deck, saved] = await Promise.all([
    backend.loadDeck(me),
    AsyncStorage.getItem(key(me.uid)).catch(() => null),
  ]);
  let uids: string[] | null = null;
  try {
    const s = saved ? (JSON.parse(saved) as { day: number; uids: string[] }) : null;
    if (s && s.day === day && Array.isArray(s.uids)) uids = s.uids;
  } catch {
    uids = null;
  }
  // A plan upgrade during the day adds the extra picks.
  if (!uids || uids.length < count) {
    const keep = new Set(uids ?? []);
    const more = dailyPicks(
      me,
      deck.filter((p) => !keep.has(p.uid)),
      count - keep.size,
      day,
    ).map((p) => p.profile.uid);
    uids = [...(uids ?? []), ...more];
    await AsyncStorage.setItem(key(me.uid), JSON.stringify({ day, uids })).catch(() => {});
  }
  const byUid = new Map(deck.map((p) => [p.uid, p]));
  const picks = uids
    .map((u) => byUid.get(u))
    .filter((p) => !!p)
    .map((profile) => ({ profile, reasons: reasonsFor(me, profile) }));
  return { picks, total: uids.length };
}

/**
 * Today's picks: chosen once a day from Home's people (5, +2 on Professional) and kept on the phone
 * so they don't change during the day. Someone swiped on (here or on Home) drops off the list.
 * `total` is today's number, `picks` the ones still waiting.
 */
export function usePicks(me: UserProfile) {
  const { mine } = usePlans(me.uid);
  const count = PICKS_PER_DAY + FEATURES[mine].extraPicks;
  const [state, setState] = useState<{ picks: DailyPick[]; total: number } | null>(null);
  const load = useCallback(
    () =>
      loadPicks(me, count)
        .then(setState)
        .catch(() => setState({ picks: [], total: 0 })),
    [me, count],
  );
  useEffect(() => {
    load();
  }, [load]);
  return { ...state, reload: load };
}

/** Likes you (people or count + blurred faces + notes, by plan). */
export function useLikesYou(me: UserProfile) {
  const [likes, setLikes] = useState<LikesYou | null>(null);
  const { mine } = usePlans(me.uid);
  const load = useCallback(
    () =>
      backend
        .likesYou(me)
        .then(setLikes)
        .catch(() => setLikes({ count: 0, full: false, people: [] })),
    [me],
  );
  // Reload when the plan changes (an upgrade shows the faces).
  useEffect(() => {
    load();
  }, [load, mine]);
  return { likes, reload: load };
}

/** Boost status, refreshed every 20 s while it runs. */
export function useBoost(uid: string, enabled: boolean) {
  const [status, setStatus] = useState<BoostStatus | null>(null);
  const load = useCallback(
    () =>
      backend
        .boostStatus(uid)
        .then(setStatus)
        .catch(() => undefined),
    [uid],
  );
  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);
  const until = status?.until ?? 0;
  useEffect(() => {
    if (until <= Date.now()) return;
    const t = setInterval(load, 20_000);
    return () => clearInterval(t);
  }, [until, load]);
  const start = async () => setStatus(await backend.startBoost(uid));
  return { status, start, reload: load };
}

/** "13h", "45m": time until the next Maldives midnight, for "new in 14h". */
export function untilNewPicks(now: number) {
  const H = 3_600_000;
  const local = now + 5 * H;
  const left = Math.ceil((24 * H - (local % (24 * H))) / 60_000);
  return left >= 60 ? `${Math.floor(left / 60)}h` : `${left}m`;
}
