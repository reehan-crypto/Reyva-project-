import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { KitText } from '@/components/kit';
import { PrimaryButton } from '@/features/auth/parts';
import { backend, type UserProfile } from '@/features/data';
import { CheckRow, Hint, Label, SettingsFrame } from '@/features/setup';
import { fonts, useColors, useKitScale } from '@/theme';

import { push } from './push';
import { DEFAULT_PREFS, type NotificationPrefs, type PushStatus } from './types';

/** My profile → Notifications: turn notifications on, and choose what they cover. */
export function NotificationsScreen({ me }: { me: UserProfile }) {
  const colors = useColors();
  const s = useKitScale();
  const [status, setStatus] = useState<PushStatus | null>(null);
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);

  useEffect(() => {
    let live = true;
    Promise.all([push.status(), backend.getNotificationPrefs(me.uid).catch(() => DEFAULT_PREFS)])
      .then(([st, p]) => {
        if (!live) return;
        setStatus(st);
        setPrefs(p);
      })
      .catch(() => live && setStatus('undetermined'));
    return () => {
      live = false;
    };
  }, [me.uid]);

  const change = (key: keyof NotificationPrefs) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    backend.saveNotificationPrefs(me.uid, next).catch(() => undefined);
  };

  const turnOn = async () => {
    if (status === 'denied') return push.openSettings();
    const next = await push.request();
    setStatus(next);
    if (next === 'granted') {
      const token = await push.token().catch(() => null);
      if (token) backend.savePushToken(me.uid, token).catch(() => undefined);
    }
  };

  return (
    <SettingsFrame title="Notifications">
      {status && status !== 'granted' ? (
        <View
          style={{
            marginTop: s(24),
            padding: s(18),
            borderRadius: s(18),
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            gap: s(6),
          }}
        >
          <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(16), color: colors.white }}>
            Notifications are off
          </KitText>
          <KitText
            style={{
              fontFamily: fonts.regular,
              fontSize: s(14),
              lineHeight: s(21),
              color: colors.muted,
            }}
          >
            {status === 'denied'
              ? 'Turn them on for Reyva in your phone settings to hear about new matches and messages.'
              : 'Turn them on to hear about new matches and messages.'}
          </KitText>
          <View style={{ marginTop: s(10) }}>
            <PrimaryButton
              label={status === 'denied' ? 'Open settings' : 'Turn on notifications'}
              onPress={turnOn}
            />
          </View>
        </View>
      ) : null}

      <Label>Tell me about</Label>
      <View style={{ gap: s(6) }}>
        <CheckRow label="New matches" checked={prefs.matches} onPress={() => change('matches')} />
        <CheckRow
          label="New messages"
          checked={prefs.messages}
          onPress={() => change('messages')}
        />
      </View>

      <Label>Privacy</Label>
      <CheckRow
        label="Show message text"
        checked={prefs.previews}
        onPress={() => change('previews')}
      />
      <Hint>
        {
          "When this is off, a notification says who wrote to you, not what they wrote, so people near your phone can't read your chats."
        }
      </Hint>
    </SettingsFrame>
  );
}
