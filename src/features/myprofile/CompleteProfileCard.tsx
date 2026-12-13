import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { GradientView, KitText } from '@/components/kit';
import { type UserProfile, useProfile } from '@/features/data';
import { getCoarseLocation } from '@/features/setup';
import { fonts, gradients, useColors, useKitScale } from '@/theme';

import { completion, COMPLETION_TARGET } from './completion';

/**
 * "Complete your profile" (approved mockup, Reehan 2026-12-13): what's still missing after the
 * basics, with a progress bar. Tapping opens where the first missing thing is filled in. Hidden
 * once everything is done.
 */
export function CompleteProfileCard({ me }: { me: UserProfile }) {
  const colors = useColors();
  const s = useKitScale();
  const router = useRouter();
  const { save } = useProfile();
  const [busy, setBusy] = useState(false);
  const { percent, missing, hint } = completion(me);
  if (!missing.length) return null;

  const open = async () => {
    const target = COMPLETION_TARGET[missing[0]];
    if (target === 'edit') router.push('/my-profile/edit');
    else if (target === 'preferences') router.push('/my-profile/preferences');
    else {
      // Location has no screen of its own: the phone asks, and the place shows on the profile.
      setBusy(true);
      const location = await getCoarseLocation().catch(() => null);
      if (location) await save({ ...me, location }).catch(() => undefined);
      setBusy(false);
    }
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Complete your profile, ${percent}% done. ${hint}`}
      disabled={busy}
      onPress={open}
      style={({ pressed }) => ({
        marginTop: s(24),
        padding: s(18),
        borderRadius: s(20),
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.violet,
        opacity: pressed || busy ? 0.8 : 1,
      })}
    >
      <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(16), color: colors.white }}>
        Complete your profile
      </KitText>
      <KitText
        style={{
          marginTop: s(4),
          marginBottom: s(12),
          fontFamily: fonts.regular,
          fontSize: s(13),
          lineHeight: s(19),
          color: colors.muted,
        }}
      >
        {hint}
      </KitText>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(14), color: colors.white }}>
          Profile
        </KitText>
        <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(14), color: colors.pink }}>
          {`${percent}% done`}
        </KitText>
      </View>
      <View
        style={{
          marginTop: s(8),
          height: s(8),
          borderRadius: s(4),
          backgroundColor: colors.border,
          overflow: 'hidden',
        }}
      >
        {percent > 0 ? (
          <GradientView
            gradient={gradients.tagline}
            style={{ width: `${percent}%`, height: '100%', borderRadius: s(4) }}
          />
        ) : null}
      </View>
    </Pressable>
  );
}
