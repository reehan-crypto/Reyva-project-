import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { GradientView, KitText } from '@/components/kit';
import type { UserProfile } from '@/features/data';
import { fonts, gradients, useColors, useKitScale } from '@/theme';

import { EmptyNote, photoSource, useText, TabScreen } from './parts';
import { useMatches } from './useMatches';
import { NameTick } from '@/features/verify/VerifiedTick';
import { MatchesSections } from '@/features/foryou/MatchesSections';

/**
 * Matches tab: Today's picks and Likes you on top, then everyone who liked you back ("New" until
 * the first message).
 */
export function MatchesScreen({ me }: { me: UserProfile }) {
  const t = useText();
  const colors = useColors();
  const s = useKitScale();
  const router = useRouter();
  const items = useMatches(me);
  const people = (items ?? []).filter((i) => i.other);
  return (
    <TabScreen tab="matches" title="Matches">
      <MatchesSections me={me} />
      <KitText style={[t.sub, { fontSize: s(14), marginTop: s(2) }]}>
        People who liked you back. Tap to open their profile or start a chat.
      </KitText>
      {items && people.length === 0 ? (
        <EmptyNote
          title="No matches yet"
          text="When someone you liked likes you back, they show up here."
        />
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: s(12), marginTop: s(20) }}>
        {people.map(({ match, other }) => (
          <Pressable
            key={match.id}
            accessibilityRole="button"
            accessibilityLabel={`${other!.name}, ${other!.age}`}
            onPress={() => router.push(`/person/${match.id}`)}
            style={({ pressed }) => ({
              width: s(180),
              height: s(240),
              borderRadius: s(22),
              overflow: 'hidden',
              borderWidth: s(3),
              borderColor: colors.border,
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <Image
              source={photoSource(other!.photos[0])}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
            />
            <GradientView gradient={gradients.profilePhotoFade} style={StyleSheet.absoluteFill} />
            {!match.lastMessage ? (
              <View
                style={{
                  position: 'absolute',
                  top: s(10),
                  left: s(10),
                  paddingHorizontal: s(10),
                  height: s(24),
                  borderRadius: s(12),
                  backgroundColor: colors.pink,
                  justifyContent: 'center',
                }}
              >
                <KitText
                  style={{ fontFamily: fonts.semiBold, fontSize: s(11), color: colors.offWhite }}
                >
                  New
                </KitText>
              </View>
            ) : null}
            <View style={{ position: 'absolute', left: s(14), right: s(10), bottom: s(12) }}>
              <NameTick verified={other!.verified} size={s(16)} gap={s(6)}>
                <KitText
                  numberOfLines={1}
                  style={{
                    flexShrink: 1,
                    fontFamily: fonts.medium,
                    fontSize: s(17),
                    color: colors.offWhite,
                  }}
                >
                  {`${other!.name}, ${other!.age}`}
                </KitText>
              </NameTick>
            </View>
          </Pressable>
        ))}
      </View>
    </TabScreen>
  );
}
