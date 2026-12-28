import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import {
  ActionTray,
  Chip,
  GradientView,
  KitText,
  ProgressBars,
  type ProfileAction,
} from '@/components/kit';
import { fonts, gradients, themed, useKitScale, useTheme } from '@/theme';

import type { DeckProfile } from '@/features/data';
import { NameTick } from '@/features/verify/VerifiedTick';

export type SwipeDirection = 'left' | 'right' | 'up';

type Props = {
  profile: DeckProfile;
  /** The top card takes gestures; the one behind waits, slightly smaller. */
  isTop: boolean;
  /** False for the Preview of your own profile: photos can be browsed, nothing swipes. */
  swipeable?: boolean;
  photoIndex: number;
  onPhotoChange: (index: number) => void;
  /** A swipe or button asked from outside (the tray buttons); `n` makes repeats distinct. */
  command?: { direction: SwipeDirection; n: number };
  onAction: (action: ProfileAction) => void;
  /** Hold on a tray button (the heart: Like with a note). */
  onLongAction?: (action: ProfileAction) => void;
  onSwiped: (direction: SwipeDirection) => void;
  /** Rewind: the card slides back in from the side it left by. */
  returning?: SwipeDirection;
  /** 0..1, how far the top card has been dragged towards a swipe; grows the card behind. */
  progress: SharedValue<number>;
};

const SWIPE_FRACTION = 0.3; // of the screen width
const FLING_VELOCITY = 800;

/**
 * The kit's profile card (photo, progress bars, age / name / place and the action tray)
 * as a swipeable card: drag right to like, left to pass; tap the photo's sides to browse.
 */
export function SwipeCard({
  profile,
  isTop,
  swipeable = true,
  photoIndex,
  onPhotoChange,
  command,
  onAction,
  onLongAction,
  onSwiped,
  returning,
  progress,
}: Props) {
  const styles = useStyles();
  const light = useTheme().scheme === 'light';
  // Photo corners: inside the 5-unit frame in dark, the card's own corners in light.
  const inner = light ? { top: 20, bottom: 40 } : { top: 15, bottom: 35 };
  const s = useKitScale();
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const tx = useSharedValue(
    returning === 'left' ? -width * 1.5 : returning === 'right' ? width * 1.5 : 0,
  );
  const ty = useSharedValue(returning === 'up' ? -height : 0);
  const scale = useSharedValue(isTop ? 1 : 0.94);
  const threshold = width * SWIPE_FRACTION;

  // The card that comes forward grows to full size (it is nearly there already).
  useEffect(() => {
    if (isTop) scale.set(withTiming(1, { duration: 180 }));
  }, [isTop, scale]);

  // Rewound: slide back to the middle.
  useEffect(() => {
    if (!returning) return;
    const back = reduceMotion ? 1 : 320;
    tx.set(withTiming(0, { duration: back, easing: Easing.out(Easing.quad) }));
    ty.set(withTiming(0, { duration: back, easing: Easing.out(Easing.quad) }));
    // Only on the card's first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flyOut = (direction: SwipeDirection, velocityX = 0) => {
    'worklet';
    const duration = reduceMotion ? 1 : 300;
    const done = (finished?: boolean) => {
      'worklet';
      if (finished) runOnJS(onSwiped)(direction);
    };
    progress.set(withTiming(1, { duration }));
    if (direction === 'up') {
      ty.set(withTiming(-height, { duration, easing: Easing.in(Easing.quad) }, done));
      return;
    }
    const sign = direction === 'right' ? 1 : -1;
    const target = sign * width * 1.5;
    // Keep the card's own speed when it was flung.
    const speed = Math.max(Math.abs(velocityX), (width * 1.5) / (duration / 1000));
    const time = reduceMotion
      ? 1
      : Math.min(duration, ((Math.abs(target - tx.get()) / speed) * 1000) | 0);
    tx.set(withTiming(target, { duration: time, easing: Easing.out(Easing.quad) }, done));
  };

  // Tray buttons: like / pass / star send the card away the same way a swipe does.
  useEffect(() => {
    if (isTop && command) flyOut(command.direction);
    // flyOut is rebuilt every render; only a new command should start a swipe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command]);

  const pan = Gesture.Pan()
    .enabled(isTop && swipeable)
    .activeOffsetX([-12, 12])
    .failOffsetY([-14, 14])
    .onUpdate((e) => {
      tx.set(e.translationX);
      ty.set(e.translationY * 0.25);
      progress.set(Math.min(Math.abs(e.translationX) / threshold, 1));
    })
    .onEnd((e) => {
      const projected = e.translationX + e.velocityX * 0.15;
      if (Math.abs(projected) > threshold || Math.abs(e.velocityX) > FLING_VELOCITY) {
        flyOut(projected > 0 ? 'right' : 'left', e.velocityX);
      } else {
        tx.set(withSpring(0, { damping: 18, stiffness: 180 }));
        ty.set(withSpring(0, { damping: 18, stiffness: 180 }));
        progress.set(withTiming(0, { duration: 200 }));
      }
    });

  const cardStyle = useAnimatedStyle(() => {
    if (!isTop) {
      return { transform: [{ scale: 0.94 + 0.06 * progress.get() }] };
    }
    const rotate = reduceMotion ? 0 : interpolate(tx.get(), [-width, 0, width], [-12, 0, 12]);
    return {
      transform: [
        { translateX: tx.get() },
        { translateY: ty.get() },
        { rotate: `${rotate}deg` },
        { scale: scale.get() },
      ],
    };
  });

  const photos = profile.photos;
  const k = s(1);
  // Bio on the card (option A, Reehan 2026-12-13): two lines under the name, More opens it all.
  const bio = profile.bio.trim();
  const [bioOpen, setBioOpen] = useState(false);
  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        pointerEvents={isTop ? 'auto' : 'none'}
        accessibilityElementsHidden={!isTop}
        importantForAccessibility={isTop ? 'auto' : 'no-hide-descendants'}
        style={[
          StyleSheet.absoluteFill,
          styles.card,
          {
            // Light: frameless, lifted by a violet glow. Dark: the kit's framed card.
            borderWidth: light ? 0 : s(5),
            borderTopLeftRadius: s(20),
            borderTopRightRadius: s(20),
            borderBottomLeftRadius: s(40),
            borderBottomRightRadius: s(40),
            boxShadow: light
              ? `0px ${s(18)}px ${s(40)}px 0px #8B2CFF40`
              : `${s(4)}px ${s(4)}px ${s(24)}px 0px #00000026`,
          },
          cardStyle,
        ]}
      >
        <View
          style={[
            StyleSheet.absoluteFill,
            styles.clip,
            {
              borderTopLeftRadius: s(inner.top),
              borderTopRightRadius: s(inner.top),
              borderBottomLeftRadius: s(inner.bottom),
              borderBottomRightRadius: s(inner.bottom),
            },
          ]}
        >
          <Image
            source={toSource(photos[photoIndex])}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={120}
            accessible
            accessibilityLabel={`${profile.name}, photo ${photoIndex + 1} of ${photos.length}`}
            accessibilityIgnoresInvertColors
          />
          <GradientView
            pointerEvents="none"
            gradient={gradients.profilePhotoFade}
            style={StyleSheet.absoluteFill}
          />
        </View>

        {/* Tap zones: left side goes back a photo, right side goes forward. */}
        <View style={[styles.zones, { bottom: s(110) }]}>
          <Pressable
            style={styles.zone}
            accessibilityRole="button"
            accessibilityLabel="Previous photo"
            onPress={() => onPhotoChange(Math.max(photoIndex - 1, 0))}
          />
          <Pressable
            style={styles.zone}
            accessibilityRole="button"
            accessibilityLabel="Next photo"
            onPress={() => onPhotoChange(Math.min(photoIndex + 1, photos.length - 1))}
          />
        </View>

        <View pointerEvents="none" style={{ position: 'absolute', left: s(20), top: s(5) }}>
          <ProgressBars count={photos.length} active={photoIndex} />
        </View>

        {bioOpen ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close bio"
            onPress={() => setBioOpen(false)}
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: '#08060EB8',
                borderTopLeftRadius: s(inner.top),
                borderTopRightRadius: s(inner.top),
                borderBottomLeftRadius: s(inner.bottom),
                borderBottomRightRadius: s(inner.bottom),
              },
            ]}
          />
        ) : null}

        {/* Anchored above the tray, so it grows upwards when the bio opens. */}
        <View pointerEvents="box-none" style={{ position: 'absolute', left: s(24), bottom: s(85) }}>
          {[`${profile.age},`, profile.name, placeLine(profile)].map((line, i) => (
            <NameTick key={line} verified={i === 1 && profile.verified} size={22 * k} gap={8 * k}>
              <KitText
                numberOfLines={1}
                style={[
                  styles.line,
                  {
                    fontSize: 20 * k,
                    lineHeight: 24 * k,
                    height: 30 * k,
                    // Room for the tick after a long name.
                    maxWidth: i === 1 && profile.verified ? s(290) : s(320),
                    width: i === 1 && profile.verified ? undefined : s(320),
                  },
                ]}
              >
                {line}
              </KitText>
            </NameTick>
          ))}
          {bio ? (
            <View style={{ width: s(320), marginTop: s(4) }}>
              <ScrollView
                style={{ maxHeight: bioOpen ? s(330) : undefined }}
                scrollEnabled={bioOpen}
                showsVerticalScrollIndicator={false}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={bioOpen ? bio : `Bio: ${bio}. Read full bio`}
                  onPress={() => setBioOpen((o) => !o)}
                >
                  <KitText
                    numberOfLines={bioOpen ? undefined : 2}
                    style={[styles.bio, { fontSize: s(14), lineHeight: s(20) }]}
                  >
                    {bio}
                  </KitText>
                </Pressable>
                {bioOpen && profile.bioTags.length ? (
                  <View
                    style={{ flexDirection: 'row', flexWrap: 'wrap', gap: s(8), marginTop: s(10) }}
                  >
                    {profile.bioTags.map((tag) => (
                      <Chip key={tag} label={tag} variant="bio" />
                    ))}
                  </View>
                ) : null}
              </ScrollView>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={bioOpen ? 'Show less of the bio' : 'Read full bio'}
                hitSlop={10}
                onPress={() => setBioOpen((o) => !o)}
                style={{ alignSelf: 'flex-start', marginTop: s(bioOpen ? 8 : 2) }}
              >
                <KitText style={[styles.more, { fontSize: s(14), lineHeight: s(20) }]}>
                  {bioOpen ? 'Less' : 'More'}
                </KitText>
              </Pressable>
            </View>
          ) : null}
        </View>

        <View style={{ position: 'absolute', left: s(9), bottom: s(19) }}>
          <ActionTray onAction={onAction} onLongAction={onLongAction} />
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    card: {
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    clip: { overflow: 'hidden' },
    zones: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row' },
    zone: { flex: 1 },
    line: { fontFamily: fonts.medium, color: colors.offWhite },
    bio: { fontFamily: fonts.regular, color: colors.offWhite },
    more: { fontFamily: fonts.semiBold, color: colors.pink },
  }),
);

/** A stored photo is a URL; a demo photo is a bundled image. */
function toSource(photo: DeckProfile['photos'][number] | undefined) {
  return typeof photo === 'string' ? { uri: photo } : photo;
}

/** "Malé, 3km" as in the kit; only the distance is shown, never the exact spot. */
function placeLine(p: DeckProfile) {
  const place = p.location?.place ?? '';
  if (p.distanceKm === null) return place;
  const km = Math.max(1, Math.round(p.distanceKm));
  return place ? `${place}, ${km}km` : `${km}km`;
}
