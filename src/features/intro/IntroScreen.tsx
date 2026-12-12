import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { GradientText, ScreenBackground, SlideCta } from '@/components/kit';
import { useAuth } from '@/features/auth';
import { fonts, gradients, KIT_WIDTH } from '@/theme';

import {
  bottomBlob,
  cta,
  ICONS_ORIGIN,
  LOGO_HEIGHT,
  LOGO_R_CENTER,
  LOGO_REST_LEFT,
  LOGO_WIDTH,
  logo,
  phones,
  SPRING_FAST,
  SPRING_SLOW,
  STAGES,
  tagline,
  topBlob,
} from './poses';

const KIT_CENTER_Y = 917 / 2;
const CTA_PAD = 50;

const PHONE_IMAGES = {
  right: {
    source: require('../../../assets/kit/kit-phone-right.png'),
    // SVG export of the phone includes its shadow: 312.6 × 503.6 around 212 × 403.
    offset: { x: -54.29, y: -34.3, w: 312.6, h: 503.6 },
  },
  rightCard: {
    source: require('../../../assets/kit/kit-phone-card-right.png'),
    offset: { x: -60, y: -60, w: 316, h: 356 },
  },
  left: {
    source: require('../../../assets/kit/kit-phone-left.png'),
    offset: { x: -60, y: -60, w: 332, h: 523 },
  },
  leftCard: {
    source: require('../../../assets/kit/kit-phone-card-left.png'),
    offset: { x: -60, y: -60, w: 240, h: 169 },
  },
} as const;

/**
 * The kit's intro: logo animation that settles into the splash screen with
 * "Start Matching". Plays once on launch, then waits for the button.
 */
export function IntroScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { width, height } = useWindowDimensions();
  const k = width / KIT_WIDTH;
  const reduceMotion = useReducedMotion();
  // Development only: /?stage=0…5 freezes the intro on one kit frame for comparison.
  const params = useLocalSearchParams<{ stage?: string }>();
  const frozen = __DEV__ && params.stage !== undefined ? Number(params.stage) : null;
  const stage = useSharedValue(frozen ?? 0);
  const [finished, setFinished] = useState(false);
  // 0 → 1 while the splash eases out after Start Matching, before the next screen.
  const leaving = useSharedValue(0);
  useFocusEffect(
    useCallback(() => {
      leaving.set(withTiming(0, { duration: 300 }));
    }, [leaving]),
  );
  const go = useCallback(() => router.push(user ? '/home' : '/sign-in'), [router, user]);
  const leave = () => {
    if (reduceMotion) {
      go();
      return;
    }
    leaving.set(
      withTiming(1, { duration: 550, easing: Easing.out(Easing.cubic) }, (ok) => {
        if (ok) runOnJS(go)();
      }),
    );
  };
  const leaveStyle = useAnimatedStyle(() => ({
    opacity: 1 - leaving.value,
    transform: [{ translateY: -24 * k * leaving.value }, { scale: 1 - 0.04 * leaving.value }],
  }));
  const ready = reduceMotion || finished || frozen === 5;

  useEffect(() => {
    if (frozen !== null) return;
    if (reduceMotion) {
      stage.value = 5;
      return;
    }
    stage.value = withSequence(
      withSpring(1, SPRING_FAST),
      withSpring(2, SPRING_FAST),
      withSpring(3, SPRING_SLOW),
      withSpring(4, SPRING_FAST),
      withSpring(5, SPRING_FAST, (done) => {
        if (done) runOnJS(setFinished)(true);
      }),
    );
  }, [frozen, reduceMotion, stage]);

  // Kit y for the centred frames (logo 1 … app name) maps around the screen centre.
  const centered = (yKit: number) => height / 2 + (yKit - KIT_CENTER_Y) * k;

  const topBlobStyle = useAnimatedStyle(() => ({
    opacity: 1 - leaving.value,
    transform: [
      { translateX: interpolate(stage.value, STAGES, topBlob.dx) * k },
      { translateY: interpolate(stage.value, STAGES, topBlob.dy) * k },
    ],
  }));
  const bottomBlobStyle = useAnimatedStyle(() => ({
    opacity: 1 - leaving.value,
    transform: [
      { translateX: interpolate(stage.value, STAGES, bottomBlob.dx) * k },
      { translateY: interpolate(stage.value, STAGES, bottomBlob.dy) * k },
    ],
  }));

  // Logo: the "r" sits centred on its own, grows and settles (kit logo 1 → 3), then the
  // rest of the wordmark slides out from behind it while the whole logo recentres (app name),
  // and the logo moves up to the splash position.
  const logoLeft = [
    206 - LOGO_R_CENTER,
    206 - LOGO_R_CENTER,
    206 - LOGO_R_CENTER,
    206 - LOGO_WIDTH / 2,
    206 - LOGO_WIDTH / 2,
    206 - LOGO_WIDTH / 2,
  ];
  const logoCenterY = [
    centered(459),
    centered(459),
    centered(459),
    centered(459),
    logo.centerYAnimated * k,
    logo.centerYAnimated * k,
  ];
  const logoStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(stage.value, STAGES, logoLeft) * k },
      { translateY: interpolate(stage.value, STAGES, logoCenterY) - (LOGO_HEIGHT / 2) * k },
      { scale: interpolate(stage.value, STAGES, logo.scale) },
    ],
  }));
  // "eyva" slides out from behind the "r": the clip box starts at the r's right edge and
  // the letters travel from fully tucked in to their place (Reehan picked "Slide out").
  const restSlideStyle = useAnimatedStyle(() => {
    const p = interpolate(stage.value, [2, 3], [0, 1], 'clamp');
    return {
      opacity: interpolate(p, [0, 0.04], [0, 1], 'clamp'),
      transform: [{ translateX: -(1 - p) * (LOGO_WIDTH - LOGO_REST_LEFT) * k }],
    };
  });

  // Tagline: clip box grows from the centre on the splash.
  const taglineBoxStyle = useAnimatedStyle(() => {
    const w = interpolate(stage.value, STAGES, [0, 0, 0, 0, 0, tagline.width]);
    return { left: (206 - w / 2) * k, width: w * k };
  });
  const taglineInnerStyle = useAnimatedStyle(() => {
    const w = interpolate(stage.value, STAGES, [0, 0, 0, 0, 0, tagline.width]);
    return { transform: [{ translateX: ((w - tagline.width) / 2) * k }] };
  });

  // Start Matching: grows from the centre (faded) in "app name", solid from "animation".
  // The clip box carries CTA_PAD of room on every side so the button's shadow isn't cut.
  const ctaBoxStyle = useAnimatedStyle(() => {
    const w = interpolate(stage.value, STAGES, [0, 0, 0, 0, cta.width, cta.width]);
    const boxW = w * (1 + (2 * CTA_PAD) / cta.width);
    return {
      left: (206 - boxW / 2) * k,
      width: boxW * k,
      opacity: interpolate(stage.value, STAGES, [0, 0, 0, 0.2, 1, 1]),
    };
  });
  const ctaInnerStyle = useAnimatedStyle(() => {
    const w = interpolate(stage.value, STAGES, [0, 0, 0, 0, cta.width, cta.width]);
    const boxW = w * (1 + (2 * CTA_PAD) / cta.width);
    return {
      transform: [{ translateX: ((boxW - cta.width) / 2) * k }, { translateY: CTA_PAD * k }],
    };
  });

  const iconsStyle = useAnimatedStyle(() => ({
    opacity: interpolate(stage.value, [4, 5], [0, 1], 'clamp'),
    transform: [{ scale: interpolate(stage.value, [4, 5], [0.12, 1], 'clamp') }],
  }));

  return (
    <ScreenBackground topBlobStyle={topBlobStyle} bottomBlobStyle={bottomBlobStyle}>
      <Animated.View style={[StyleSheet.absoluteFill, leaveStyle]}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {phones.map((p) => (
            <PhoneMockup key={p.key} stage={stage} k={k} phone={p} />
          ))}
          <Animated.View
            style={[
              {
                position: 'absolute',
                left: 0,
                top: 0,
                width: 412 * k,
                height: 917 * k,
                transformOrigin: `${ICONS_ORIGIN.x * k}px ${ICONS_ORIGIN.y * k}px`,
              },
              iconsStyle,
            ]}
          >
            <Image
              source={require('../../../assets/kit/kit-splash-icons.png')}
              style={{ width: 412 * k, height: 917 * k }}
            />
          </Animated.View>

          <Animated.View
            accessible
            accessibilityRole="image"
            accessibilityLabel="Reyva"
            style={[
              {
                position: 'absolute',
                left: 0,
                top: 0,
                width: LOGO_WIDTH * k,
                height: LOGO_HEIGHT * k,
                transformOrigin: `${LOGO_R_CENTER * k}px ${(LOGO_HEIGHT / 2) * k}px`,
              },
              logoStyle,
            ]}
          >
            <View
              style={{
                position: 'absolute',
                left: LOGO_REST_LEFT * k,
                top: 0,
                width: (LOGO_WIDTH - LOGO_REST_LEFT) * k,
                height: LOGO_HEIGHT * k,
                overflow: 'hidden',
              }}
            >
              <Animated.View style={restSlideStyle}>
                <Image
                  source={require('../../../assets/brand/reyva-logo-rest.png')}
                  style={{
                    position: 'absolute',
                    left: -LOGO_REST_LEFT * k,
                    width: LOGO_WIDTH * k,
                    height: LOGO_HEIGHT * k,
                  }}
                />
              </Animated.View>
            </View>
            <Image
              source={require('../../../assets/brand/reyva-logo-r.png')}
              style={{ position: 'absolute', width: LOGO_WIDTH * k, height: LOGO_HEIGHT * k }}
            />
          </Animated.View>

          <Animated.View
            style={[
              {
                position: 'absolute',
                top: tagline.top * k,
                height: tagline.height * k,
                overflow: 'hidden',
              },
              taglineBoxStyle,
            ]}
          >
            <Animated.View style={taglineInnerStyle}>
              <GradientText
                lines={['Swipe Right and', 'Match your vibe!']}
                fontFamily={fonts.semiBold}
                fontSize={tagline.fontSize * k}
                width={tagline.width * k}
                height={tagline.height * k}
                gradient={gradients.tagline}
                align="center"
              />
            </Animated.View>
          </Animated.View>
        </View>

        <Animated.View
          pointerEvents={ready ? 'box-none' : 'none'}
          style={[
            {
              position: 'absolute',
              bottom: (cta.bottomGap - CTA_PAD) * k,
              height: (cta.height + 2 * CTA_PAD) * k,
              overflow: 'hidden',
            },
            ctaBoxStyle,
          ]}
        >
          <View
            style={{ position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: 18 * k }}
          />
          <Animated.View style={ctaInnerStyle}>
            <SlideCta label="Start Matching" onComplete={leave} />
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </ScreenBackground>
  );
}

function PhoneMockup({
  stage,
  k,
  phone,
}: {
  stage: SharedValue<number>;
  k: number;
  phone: (typeof phones)[number];
}) {
  const img = PHONE_IMAGES[phone.key as keyof typeof PHONE_IMAGES];
  const cx = [
    phone.appName.cx,
    phone.appName.cx,
    phone.appName.cx,
    phone.appName.cx,
    phone.settled.cx,
    phone.settled.cx,
  ];
  const cy = [
    phone.appName.cy,
    phone.appName.cy,
    phone.appName.cy,
    phone.appName.cy,
    phone.settled.cy,
    phone.settled.cy,
  ];
  const rot = [
    phone.appName.rotate,
    phone.appName.rotate,
    phone.appName.rotate,
    phone.appName.rotate,
    phone.settled.rotate,
    phone.settled.rotate,
  ];
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(stage.value, STAGES, [0, 0, 0, 1, 1, 1]),
    transform: [
      { translateX: (interpolate(stage.value, STAGES, cx) - phone.width / 2) * k },
      { translateY: (interpolate(stage.value, STAGES, cy) - phone.height / 2) * k },
      { rotate: `${interpolate(stage.value, STAGES, rot)}deg` },
    ],
  }));
  // In the "app name" frame the left phone's round button is pink (kit: yellow); it fades to glass after.
  const yellowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(stage.value, STAGES, [0, 0, 0, 1, 0, 0]),
  }));

  return (
    <Animated.View
      style={[
        { position: 'absolute', left: 0, top: 0, width: phone.width * k, height: phone.height * k },
        style,
      ]}
    >
      <Image
        source={img.source}
        style={{
          position: 'absolute',
          left: img.offset.x * k,
          top: img.offset.y * k,
          width: img.offset.w * k,
          height: img.offset.h * k,
        }}
      />
      {phone.key === 'left' && (
        <Animated.View style={[StyleSheet.absoluteFill, yellowStyle]}>
          <Image
            source={require('../../../assets/kit/kit-phone-left-yellow.png')}
            style={{
              position: 'absolute',
              left: img.offset.x * k,
              top: img.offset.y * k,
              width: img.offset.w * k,
              height: img.offset.h * k,
            }}
          />
        </Animated.View>
      )}
    </Animated.View>
  );
}
