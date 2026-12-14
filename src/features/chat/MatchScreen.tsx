import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton, GradientText, KitText, ScreenBackground } from '@/components/kit';
import { PrimaryButton, TextButton } from '@/features/auth/parts';
import { PLAN_INFO, type PhotoSource, type UserProfile } from '@/features/data';
import { fonts, gradients, useColors, useKitScale } from '@/theme';

import { photoSource, useText } from './parts';
import { useMatches } from './useMatches';

/** "It's a Match!": both photos, Send a message or Keep swiping. */
export function MatchScreen({ me, matchId }: { me: UserProfile; matchId: string }) {
  const t = useText();
  const colors = useColors();
  const s = useKitScale();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const items = useMatches(me);
  const item = items?.find((i) => i.match.id === matchId);
  const plan = item?.match.quickMeet;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  const card = (
    photo: PhotoSource | undefined,
    label: string,
    rotate: string,
    left: number,
    top: number,
  ) => (
    <Image
      source={photoSource(photo)}
      accessibilityLabel={label}
      contentFit="cover"
      style={{
        position: 'absolute',
        left: s(left),
        top: s(top),
        width: s(170),
        height: s(240),
        borderRadius: s(24),
        borderWidth: s(4),
        borderColor: colors.white,
        backgroundColor: colors.surface,
        transform: [{ rotate }],
      }}
    />
  );

  return (
    <ScreenBackground>
      <View
        style={{
          flex: 1,
          paddingTop: insets.top + s(90),
          paddingBottom: insets.bottom + s(40),
          paddingHorizontal: s(28),
          alignItems: 'center',
        }}
      >
        {plan ? (
          <KitText
            style={{
              fontFamily: fonts.semiBold,
              fontSize: s(12),
              letterSpacing: s(2),
              color: PLAN_INFO[plan].color,
              marginBottom: s(6),
            }}
          >
            {PLAN_INFO[plan].name.toUpperCase()}
          </KitText>
        ) : null}
        <GradientText
          lines={["It's a Match!"]}
          fontFamily={fonts.bold}
          fontSize={s(40)}
          width={s(356)}
          height={s(60)}
          gradient={gradients.tagline}
          align="center"
        />
        <KitText style={[t.sub, { marginTop: s(6), fontSize: s(16), textAlign: 'center' }]}>
          {item?.other
            ? plan
              ? `You and ${item.other.name} both picked ${PLAN_INFO[plan].name}.`
              : `You and ${item.other.name} liked each other.`
            : ' '}
        </KitText>
        <View style={{ width: s(356), height: s(330), marginTop: s(36) }}>
          {card(me.photos[0], 'Your photo', '-8deg', 18, 20)}
          {card(item?.other?.photos[0], `${item?.other?.name ?? 'Their'}'s photo`, '8deg', 168, 40)}
          <View style={{ position: 'absolute', left: s(153), top: s(208) }} pointerEvents="none">
            <ActionButton action="like" />
          </View>
        </View>
        <View style={{ flex: 1 }} />
        <View style={{ alignSelf: 'stretch' }}>
          <PrimaryButton
            label="Send a message"
            disabled={!item}
            onPress={() => router.replace(`/chat/${matchId}`)}
          />
        </View>
        <View style={{ marginTop: s(8) }}>
          <TextButton label="Keep swiping" onPress={close} />
        </View>
      </View>
    </ScreenBackground>
  );
}
