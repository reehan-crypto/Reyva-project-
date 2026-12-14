import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import { backend, type QuickMeetPerson, type UserProfile } from '@/features/data';

/** The latest Quick Meet people by uid, so a profile opens at once from the list. */
export const seenPeople = new Map<string, QuickMeetPerson>();

/** Everyone in Quick Meet this person can see; reloads each time the screen comes into view. */
export function useQuickMeetPeople(me: UserProfile) {
  const [people, setPeople] = useState<QuickMeetPerson[] | null>(null);
  const load = useCallback(
    () =>
      backend
        .quickMeet(me)
        .then((list) => {
          for (const p of list) seenPeople.set(p.uid, p);
          setPeople(list);
        })
        .catch(() => setPeople([])),
    [me],
  );
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  return { people, reload: load };
}

/** True when the phone asks for less motion (the Live faces button then stays still). */
export function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((r) => live && setReduce(r))
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  return reduce;
}
