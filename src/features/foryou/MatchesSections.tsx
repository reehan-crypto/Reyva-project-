import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, View } from 'react-native';

import { KitText } from '@/components/kit';
import type { UserProfile } from '@/features/data';
import { useNow } from '@/features/billing/store';
import { fonts, useColors, useKitScale } from '@/theme';

import { untilNewPicks, useLikesYou, usePicks } from './hooks';
import { Faces, Glass, photoSource } from './parts';

/**
 * Top of Matches (Reehan picked "2 Matches sections", 2026-12-14): Today's picks and Likes you
 * as two glass sections; the matches follow below.
 */
export function MatchesSections({ me }: { me: UserProfile }) {
  const s = useKitScale();
  const colors = useColors();
  const router = useRouter();
  const now = useNow();
  const picks = usePicks(me);
  const { likes, reload } = useLikesYou(me);
  const reloadPicks = picks.reload;
  // Coming back from Picks or Likes you: drop whoever was just answered.
  useFocusEffect(
    useCallback(() => {
      reloadPicks().catch(() => undefined);
      reload();
    }, [reloadPicks, reload]),
  );
  const notes = likes?.people.filter((p) => p.note).length ?? 0;
  const left = picks.picks?.length ?? 0;
  return (
    <View style={{ gap: s(12), marginTop: s(18) }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Today's picks, ${left} left`}
        onPress={() => router.push('/picks')}
        disabled={!left}
      >
        <Glass style={{ padding: s(14) }}>
          <Header
            title="Today’s picks"
            right={
              picks.picks
                ? left
                  ? `${left} · new in ${untilNewPicks(now)}`
                  : `New in ${untilNewPicks(now)}`
                : ''
            }
          />
          {picks.picks && !left ? (
            <KitText
              style={{
                marginTop: s(8),
                fontFamily: fonts.regular,
                fontSize: s(13),
                color: colors.muted,
              }}
            >
              {picks.total
                ? 'You’ve seen today’s picks. New ones arrive at midnight.'
                : 'Picks show up as more people join near you.'}
            </KitText>
          ) : (
            <View style={{ flexDirection: 'row', gap: s(8), marginTop: s(10) }}>
              {(picks.picks ?? []).slice(0, 3).map((p) => (
                <Image
                  key={p.profile.uid}
                  source={photoSource(p.profile.photos[0])}
                  contentFit="cover"
                  accessibilityLabel={p.profile.name}
                  style={{
                    flex: 1,
                    maxWidth: '33%',
                    height: s(110),
                    borderRadius: s(14),
                    backgroundColor: colors.surface,
                  }}
                />
              ))}
            </View>
          )}
        </Glass>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Likes you, ${likes?.count ?? 0}`}
        onPress={() => router.push('/likes')}
        disabled={!likes?.count}
      >
        <Glass style={{ padding: s(14) }}>
          <Header
            title="Likes you"
            right={
              likes
                ? `${likes.count}${notes ? ` · ${notes} ${notes === 1 ? 'note' : 'notes'}` : ''}`
                : ''
            }
          />
          {likes && !likes.count ? (
            <KitText
              style={{
                marginTop: s(8),
                fontFamily: fonts.regular,
                fontSize: s(13),
                color: colors.muted,
              }}
            >
              When someone likes you, they show up here.
            </KitText>
          ) : (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginTop: s(10),
              }}
            >
              <Faces
                photos={(likes?.people ?? [])
                  .slice(0, 5)
                  .map((p) => p.profile?.photos[0] ?? p.face)}
                size={34}
                ring={colors.night}
                blur={likes?.full ? undefined : 12}
              />
              <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(13), color: colors.white }}>
                See all ›
              </KitText>
            </View>
          )}
        </Glass>
      </Pressable>

      <KitText
        style={{
          marginTop: s(10),
          fontFamily: fonts.semiBold,
          fontSize: s(18),
          color: colors.heading,
        }}
      >
        Your matches
      </KitText>
    </View>
  );
}

function Header({ title, right }: { title: string; right: string }) {
  const s = useKitScale();
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(15), color: colors.white }}>
        {title}
      </KitText>
      <KitText style={{ fontFamily: fonts.regular, fontSize: s(12), color: colors.muted }}>
        {right}
      </KitText>
    </View>
  );
}
