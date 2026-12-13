import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { KitText, ScreenBackground } from '@/components/kit';
import { BackButton, PrimaryButton } from '@/features/auth/parts';
import { distanceKm, type DeckProfile, type UserProfile } from '@/features/data';
import { ProfileDetails } from '@/features/profile/ProfileScreen';
import { SwipeCard } from '@/features/profile/SwipeCard';
import { fonts, useColors, useKitScale } from '@/theme';

import { SafetySheet } from './SafetySheet';
import { useMatches } from './useMatches';
import { NameTick } from '@/features/verify/VerifiedTick';

/** A match's full profile (from Matches or the chat header), with Send a message. */
export function PersonScreen({ me, matchId }: { me: UserProfile; matchId: string }) {
  const colors = useColors();
  const s = useKitScale();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const items = useMatches(me);
  const item = items?.find((i) => i.match.id === matchId);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [sheet, setSheet] = useState(false);
  const progress = useSharedValue(0);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/matches'));

  const other = item?.other;
  if (!other) return <ScreenBackground blobs={false} />;
  const card: DeckProfile = {
    ...other,
    distanceKm: distanceKm(me.location, other.location),
    sharesLanguage: other.languages.some((l) => me.languages.includes(l)),
  };
  return (
    <ScreenBackground blobs={false}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: insets.top + s(20),
          paddingBottom: insets.bottom + s(40),
          paddingHorizontal: s(20),
        }}
      >
        <View
          style={{ flexDirection: 'row', alignItems: 'center', gap: s(14), marginBottom: s(20) }}
        >
          <BackButton onPress={back} />
          <NameTick verified={other.verified} size={s(22)} gap={s(8)}>
            <KitText
              accessibilityRole="header"
              style={{
                fontFamily: fonts.bold,
                fontSize: s(24),
                lineHeight: s(32),
                color: colors.white,
              }}
            >
              {other.name}
            </KitText>
          </NameTick>
        </View>
        <View style={{ height: s(634) }}>
          <SwipeCard
            profile={card}
            isTop
            swipeable={false}
            photoIndex={photoIndex}
            onPhotoChange={setPhotoIndex}
            onAction={(a) => a === 'chat' && router.replace(`/chat/${matchId}`)}
            onSwiped={() => {}}
            progress={progress}
          />
        </View>
        <View style={{ marginTop: s(20) }}>
          <PrimaryButton
            label="Send a message"
            onPress={() => router.replace(`/chat/${matchId}`)}
          />
        </View>
        <ProfileDetails profile={other} viewer={me} onHideReport={() => setSheet(true)} />
      </ScrollView>
      <SafetySheet
        me={me}
        person={other}
        matchId={matchId}
        visible={sheet}
        onClose={() => setSheet(false)}
        onDone={() => {
          setSheet(false);
          router.replace('/matches');
        }}
      />
    </ScreenBackground>
  );
}
