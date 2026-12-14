import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { GradientView, KitText } from '@/components/kit';
import { UpgradeSheet, useAllowance } from '@/features/billing';
import { backend, canLike, type PhotoSource, type UserProfile } from '@/features/data';
import { fonts, gradients, useColors, useKitScale } from '@/theme';

import { useLikesYou } from './hooks';
import { GlassScreen, GradientButton, photoSource, useGlass } from './parts';

/**
 * Likes you. Advanced and Professional: faces, names and notes, ✕ or ♥ (♥ = match, then chat).
 * Free and Standard: faces stay frosted but notes can be read; See who opens the upgrade sheet.
 */
export function LikesScreen({ me }: { me: UserProfile }) {
  const s = useKitScale();
  const colors = useColors();
  const g = useGlass();
  const router = useRouter();
  const { likes } = useLikesYou(me);
  const { swipesLeft } = useAllowance(me.uid);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [upgrade, setUpgrade] = useState(false);

  // A like back makes a match: show "It's a Match!" when it arrives.
  const waiting = useRef<string | null>(null);
  useEffect(
    () =>
      backend.onMatches(me.uid, (matches) => {
        const uid = waiting.current;
        const m = uid ? matches.find((x) => x.users.includes(uid)) : undefined;
        if (m) {
          waiting.current = null;
          router.push(`/match/${m.id}`);
        }
      }),
    [me.uid, router],
  );

  const answer = (uid: string, action: 'like' | 'pass') => {
    if (swipesLeft === 0) return setUpgrade(true);
    if (action === 'like' && !canLike(me)) return router.push('/my-profile/edit');
    if (action === 'like') waiting.current = uid;
    setDone((d) => new Set(d).add(uid));
    backend.swipe(me.uid, uid, action).catch(() => undefined);
  };

  const people = (likes?.people ?? []).filter((p) => !p.profile || !done.has(p.profile.uid));
  const count = likes ? Math.max(0, likes.count - done.size) : 0;
  const w = (s(372) - s(12)) / 2;

  return (
    <>
      <GlassScreen title="Likes you" right={likes ? String(count) : undefined}>
        {likes && !people.length ? (
          <KitText
            style={{
              marginTop: s(120),
              textAlign: 'center',
              fontFamily: fonts.regular,
              fontSize: s(14),
              color: colors.muted,
            }}
          >
            When someone likes you, they show up here.
          </KitText>
        ) : null}
        <View style={{ marginTop: s(16) }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: s(12) }}>
            {people.map((p, i) => (
              <View
                key={p.profile?.uid ?? i}
                style={{
                  width: w,
                  height: s(236),
                  borderRadius: s(22),
                  overflow: 'hidden',
                  borderWidth: 1,
                  borderColor: g.line,
                  backgroundColor: colors.surface,
                }}
              >
                <Photo photo={p.profile?.photos[0] ?? p.face} blur={!likes?.full} />
                <GradientView
                  gradient={gradients.profilePhotoFade}
                  style={StyleSheet.absoluteFill}
                />
                {p.note ? (
                  <View
                    style={{
                      position: 'absolute',
                      top: s(8),
                      left: s(8),
                      right: s(8),
                      borderRadius: s(12),
                      padding: s(8),
                      backgroundColor: '#0B0812CC',
                      borderWidth: 1,
                      borderColor: '#FFFFFF26',
                    }}
                  >
                    <KitText
                      numberOfLines={4}
                      style={{
                        fontFamily: fonts.regular,
                        fontSize: s(11),
                        lineHeight: s(15),
                        color: colors.offWhite,
                      }}
                    >
                      {`“${p.note}”`}
                    </KitText>
                  </View>
                ) : null}
                {p.profile ? (
                  <View style={{ position: 'absolute', left: s(10), right: s(10), bottom: s(10) }}>
                    <KitText
                      numberOfLines={1}
                      style={{
                        fontFamily: fonts.semiBold,
                        fontSize: s(14),
                        color: colors.offWhite,
                      }}
                    >
                      {`${p.profile.name}, ${p.profile.age}`}
                    </KitText>
                    <View style={{ flexDirection: 'row', gap: s(8), marginTop: s(8) }}>
                      <Round
                        label={`Pass on ${p.profile.name}`}
                        onPress={() => answer(p.profile!.uid, 'pass')}
                      >
                        ✕
                      </Round>
                      <Round
                        like
                        label={`Like ${p.profile.name} back`}
                        onPress={() => answer(p.profile!.uid, 'like')}
                      >
                        ♥
                      </Round>
                    </View>
                  </View>
                ) : null}
              </View>
            ))}
          </View>
          {likes && !likes.full && people.length ? (
            <View
              style={{
                position: 'absolute',
                left: s(16),
                right: s(16),
                top: Math.min(s(190), s(60) + (people.length > 2 ? s(130) : 0)),
                borderRadius: s(22),
                borderWidth: 1,
                borderColor: g.line,
                backgroundColor: g.light ? '#FFFFFFEE' : '#1A1323F2',
                padding: s(18),
                gap: s(6),
                alignItems: 'center',
              }}
            >
              <KitText style={{ fontFamily: fonts.bold, fontSize: s(18), color: colors.white }}>
                {count === 1 ? '1 person likes you' : `${count} people like you`}
              </KitText>
              <KitText
                style={{
                  fontFamily: fonts.regular,
                  fontSize: s(13),
                  lineHeight: s(19),
                  color: colors.muted,
                  textAlign: 'center',
                }}
              >
                You can read notes. See faces on Advanced, or like them back when they show on Home.
              </KitText>
              <View style={{ alignSelf: 'stretch', marginTop: s(8) }}>
                <GradientButton label="See who" onPress={() => setUpgrade(true)} height={48} />
              </View>
            </View>
          ) : null}
        </View>
      </GlassScreen>
      <UpgradeSheet
        me={me}
        visible={upgrade}
        initialPlan={swipesLeft === 0 ? undefined : 'advanced'}
        onClose={() => setUpgrade(false)}
      />
    </>
  );
}

function Photo({ photo, blur }: { photo: PhotoSource | undefined; blur: boolean }) {
  return (
    <Image
      source={photoSource(photo)}
      contentFit="cover"
      blurRadius={blur ? 24 : 0}
      style={StyleSheet.absoluteFill}
    />
  );
}

function Round({
  children,
  like,
  label,
  onPress,
}: {
  children: string;
  like?: boolean;
  label: string;
  onPress: () => void;
}) {
  const s = useKitScale();
  const colors = useColors();
  const inner = (
    <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(14), color: colors.offWhite }}>
      {children}
    </KitText>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.8 : 1 })}
    >
      {like ? (
        <GradientView
          gradient={gradients.tagline}
          style={{
            height: s(32),
            borderRadius: s(16),
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {inner}
        </GradientView>
      ) : (
        <View
          style={{
            height: s(32),
            borderRadius: s(16),
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#FFFFFF1F',
            borderWidth: 1,
            borderColor: '#FFFFFF33',
          }}
        >
          {inner}
        </View>
      )}
    </Pressable>
  );
}
