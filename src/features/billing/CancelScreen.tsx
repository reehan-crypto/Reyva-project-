import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { KitText } from '@/components/kit';
import { PrimaryButton, TextButton } from '@/features/auth/parts';
import { Hint, Label, SettingsFrame } from '@/features/setup';
import { fonts, useColors, useKitScale } from '@/theme';

import type { UserProfile } from '@/features/data';

import { Card, Perk } from './parts';
import { longDate, planWith } from './plans';
import { billing, usePlans } from './store';
import { STORE_SOURCES } from './types';

/** Cancel: keeps the plan until the end of the paid month, then Free. */
export function CancelScreen({ me }: { me: UserProfile }) {
  const s = useKitScale();
  const colors = useColors();
  const router = useRouter();
  const { sub, settings } = usePlans(me.uid);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!sub) return null;
  const plan = planWith(sub.plan, settings.limits);
  const store = STORE_SOURCES.includes(sub.source);
  return (
    <SettingsFrame title="Cancel subscription">
      <Card style={{ marginTop: s(20), gap: s(8) }}>
        <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(16), color: colors.white }}>
          {`You’ll keep ${plan.name} until ${longDate(sub.periodEnd)}.`}
        </KitText>
        <KitText style={{ fontFamily: fonts.regular, fontSize: s(14), color: colors.muted }}>
          No more payments after that. Then you’re on Free.
        </KitText>
      </Card>
      <Label>After that you’ll lose</Label>
      <View style={{ gap: s(8) }}>
        {plan.perks.map((p) => (
          <Perk key={p} text={p} />
        ))}
      </View>
      <Hint>Your matches and chats stay, and you can keep messaging them for free.</Hint>
      {error ? <Hint>{error}</Hint> : null}
      <View style={{ marginTop: s(28), gap: s(6) }}>
        <PrimaryButton label="Keep my plan" onPress={() => router.back()} />
        <View style={{ alignItems: 'center' }}>
          <TextButton
            label={
              busy
                ? 'Cancelling…'
                : store
                  ? `Cancel in ${sub.source === 'app_store' ? 'App Store' : 'Google Play'}`
                  : 'Cancel subscription'
            }
            disabled={busy}
            onPress={async () => {
              setBusy(true);
              setError(null);
              try {
                // Store plans are cancelled in the store's own subscription settings.
                if (store)
                  await billing.manageInStore(
                    sub.source as 'app_store' | 'google_play',
                    settings.products[sub.plan],
                  );
                else await billing.cancel();
                router.replace('/my-profile/billing');
              } catch {
                setError('That didn’t work. Try again.');
                setBusy(false);
              }
            }}
          />
        </View>
      </View>
    </SettingsFrame>
  );
}
