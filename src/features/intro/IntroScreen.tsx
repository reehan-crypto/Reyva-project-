import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  interpolate,
  runOnJS,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';

import { CtaButton, GradientText, KitText, ScreenBackground } from '@/components/kit';
import { colors, fonts, gradients, KIT_WIDTH } from '@/theme';

import {
  bottomBlob,
  cta,
  ICONS_ORIGIN,
  MARK_GAP,
  MARK_SIZE,
  mark,
  NAME_FONT_SIZE,
  NAME_HEIGHT,
  NAME_TOP,
  NAME_TOP_CENTERED,
  phones,
  SPRING_FAST,
  SPRING_SLOW,
  STAGES,
  tagline,
  topBlob,
} from './poses';

// Width of "Reyva" in Poppins Medium 31 (measured), used to centre the logo + name group.
const NAME_WIDTH = 95.64;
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
  const { width, height } = useWindowDimensions();
  const k = width / KIT_WIDTH;
  const reduceMotion = useReducedMotion();
  // Development only: /?stage=0…5 freezes the intro on one kit frame for comparison.
  const params = useLocalSearchParams<{ stage?: string }>();
  const frozen = __DEV__ && params.stage !== undefined ? Number(params.stage) : null;
  const stage = useSharedValue(frozen ?? 0);
  const [finished, setFinished] = useState(false);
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
    transform: [
      { translateX: interpolate(stage.value, STAGES, topBlob.dx) * k },
      { translateY: interpolate(stage.value, STAGES, topBlob.dy) * k },
    ],
  }));
  const bottomBlobStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(stage.value, STAGES, bottomBlob.dx) * k },
      { translateY: interpolate(stage.value, STAGES, bottomBlob.dy) * k },
    ],
  }));

  const groupLeft = KIT_WIDTH / 2 - (MARK_SIZE + MARK_GAP + NAME_WIDTH) / 2;
  const markCenterX = [206, 206, 206, groupLeft + MARK_SIZE / 2, 206, 206];
  const markCenterY = [
    centered(459),
    centered(459),
    centered(459),
    centered(459),
    (mark.topAnimated + MARK_SIZE / 2) * k,
    (mark.topAnimated + MARK_SIZE / 2) * k,
  ];
  const markStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: (interpolate(stage.value, STAGES, markCenterX) - MARK_SIZE / 2) * k },
      { translateY: interpolate(stage.value, STAGES, markCenterY) - (MARK_SIZE / 2) * k },
      { rotate: `${interpolate(stage.value, STAGES, mark.rotate)}deg` },
      { scale: interpolate(stage.value, STAGES, mark.scale) },
    ],
  }));

  // App name: revealed from the centre next to the mark, then moves under it and turns white.
  const nameLeft = [
    206,
    206,
    206,
    groupLeft + MARK_SIZE + MARK_GAP,
    206 - NAME_WIDTH / 2,
    206 - NAME_WIDTH / 2,
  ];
  const nameWidth = [0, 0, 0, NAME_WIDTH, NAME_WIDTH, NAME_WIDTH];
  const nameTop = [
    centered(NAME_TOP_CENTERED),
    centered(NAME_TOP_CENTERED),
    centered(NAME_TOP_CENTERED),
    centered(NAME_TOP_CENTERED),
    NAME_TOP * k,
    NAME_TOP * k,
  ];
  const nameBoxStyle = useAnimatedStyle(() => ({
    left: interpolate(stage.value, STAGES, nameLeft) * k,
    top: interpolate(stage.value, STAGES, nameTop),
    width: interpolate(stage.value, STAGES, nameWidth) * k + 1,
  }));
  const nameGradientStyle = useAnimatedStyle(() => ({
    opacity: interpolate(stage.value, STAGES, [1, 1, 1, 1, 0, 0]),
  }));
  const nameWhiteStyle = useAnimatedStyle(() => ({
    opacity: interpolate(stage.value, STAGES, [0, 0, 0, 0, 1, 1]),
  }));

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
          style={[
            { position: 'absolute', left: 0, top: 0, width: MARK_SIZE * k, height: MARK_SIZE * k },
            markStyle,
          ]}
        >
          <Image
            source={require('../../../assets/brand/reyva-app-icon-1024.png')}
            style={{ width: MARK_SIZE * k, height: MARK_SIZE * k, borderRadius: 5 * k }}
            accessibilityLabel="Reyva"
          />
        </Animated.View>

        <Animated.View
          style={[
            { position: 'absolute', height: NAME_HEIGHT * k, overflow: 'hidden' },
            nameBoxStyle,
          ]}
        >
          <Animated.View style={[StyleSheet.absoluteFill, nameGradientStyle]}>
            <GradientText
              lines={['Reyva']}
              fontFamily={fonts.medium}
              fontSize={NAME_FONT_SIZE * k}
              width={NAME_WIDTH * k + 1}
              height={NAME_HEIGHT * k}
              gradient={gradients.appName}
            />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, nameWhiteStyle]}>
            <KitText
              numberOfLines={1}
              style={{
                fontFamily: fonts.medium,
                fontSize: NAME_FONT_SIZE * k,
                lineHeight: NAME_FONT_SIZE * 1.5 * k,
                color: colors.white,
                width: NAME_WIDTH * k + 1,
              }}
            >
              Reyva
            </KitText>
          </Animated.View>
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
          <CtaButton label="Start Matching" onPress={() => router.push('/sign-in')} />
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
  // In the "app name" frame the left phone's round button is yellow; it fades to glass after.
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
