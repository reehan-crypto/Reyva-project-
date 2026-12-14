import { Modal, View } from 'react-native';

import { GradientView, KitText } from '@/components/kit';
import { PrimaryButton, TextButton } from '@/features/auth/parts';
import { fonts, gradients, useColors, useKitScale } from '@/theme';

import { untilMidnight } from './plans';

/** Shown on Home when today's swipes (or Super Likes) are used up. */
export function LimitSheet({
  visible,
  kind = 'swipes',
  perDay,
  upgradeText,
  now,
  onUpgrade,
  onClose,
}: {
  visible: boolean;
  kind?: 'swipes' | 'stars';
  /** Today's allowance that ran out (30 swipes, 1 Super Like…). */
  perDay: number;
  /** "go unlimited with Standard from $9.99 a month"; none on the top plan. */
  upgradeText?: string;
  now: number;
  onUpgrade: () => void;
  onClose: () => void;
}) {
  const s = useKitScale();
  const colors = useColors();
  return (
    <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#000000A6', justifyContent: 'flex-end' }}>
        <View
          style={{
            backgroundColor: colors.night,
            borderTopLeftRadius: s(28),
            borderTopRightRadius: s(28),
            padding: s(24),
            paddingBottom: s(36),
            gap: s(12),
            borderTopWidth: 1,
            borderColor: colors.border,
          }}
        >
          <GradientView
            gradient={gradients.tagline}
            style={{
              alignSelf: 'center',
              width: s(64),
              height: s(64),
              borderRadius: s(32),
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <KitText style={{ fontSize: s(28) }}>⏳</KitText>
          </GradientView>
          <KitText
            style={{
              fontFamily: fonts.bold,
              fontSize: s(22),
              color: colors.white,
              textAlign: 'center',
            }}
          >
            {kind === 'stars' ? 'That’s today’s Super Likes' : 'That’s today’s swipes'}
          </KitText>
          <KitText
            style={{
              fontFamily: fonts.regular,
              fontSize: s(14),
              lineHeight: s(21),
              color: colors.muted,
              textAlign: 'center',
            }}
          >
            {kind === 'stars'
              ? `You’ve used your ${perDay === 1 ? 'Super Like' : `${perDay} Super Likes`} for today. More in ${untilMidnight(now)}${upgradeText ? `, or ${upgradeText}` : ''}.`
              : `You’ve used your ${perDay} free swipes. More in ${untilMidnight(now)}${upgradeText ? `, or ${upgradeText}` : ''}.`}
          </KitText>
          <KitText
            style={{
              fontFamily: fonts.medium,
              fontSize: s(13),
              color: colors.pink,
              textAlign: 'center',
            }}
          >
            Your matches and chats stay free.
          </KitText>
          {upgradeText ? (
            <View style={{ marginTop: s(6) }}>
              <PrimaryButton label="See plans" onPress={onUpgrade} />
            </View>
          ) : null}
          <View style={{ alignItems: 'center' }}>
            <TextButton label={kind === 'stars' ? 'Not now' : 'Go to my chats'} onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
