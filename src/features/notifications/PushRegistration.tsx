import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { backend, useProfile } from '@/features/data';

import { push } from './push';

/**
 * Once someone has a profile: keeps this phone's push token on the server, and opens the chat
 * or match a tapped notification points to. Asking for permission happens on Home (first visit)
 * and in My profile → Notifications.
 */
export function PushRegistration() {
  const router = useRouter();
  const { profile } = useProfile();
  const uid = profile?.setupComplete ? profile.uid : null;

  useEffect(() => {
    if (!uid) return;
    let live = true;
    push
      .token()
      .then((token) => {
        if (live && token) return backend.savePushToken(uid, token);
      })
      .catch(() => undefined);
    const stop = push.onOpen((url) => router.push(url as never));
    return () => {
      live = false;
      stop();
    };
  }, [uid, router]);

  return null;
}

/** The first time Home opens after setup, the phone asks once whether to allow notifications. */
export async function askOnce(uid: string) {
  if (!push.available || (await push.status()) !== 'undetermined') return;
  if ((await push.request()) !== 'granted') return;
  const token = await push.token().catch(() => null);
  if (token) await backend.savePushToken(uid, token);
}
