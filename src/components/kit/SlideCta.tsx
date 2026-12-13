import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';

import { fonts, themed, useColors, useKitScale } from '@/theme';

import { ctaArrowSvg } from './icons';
import { KitText } from './KitText';

// The kit's Start Matching pill (241 × 58, radius 18) as a slide-to-continue control:
// the arrow square (50 × 50) starts at the left and is dragged right to the kit's
// resting spot (x 187). Releasing past 70% of the track completes it.
const W = 241;
const H = 58;
const KNOB = 50;
const INSET = 4;
const START_X = INSET;
const END_X = 187;
const TRACK = END_X - START_X;
const DONE_AT = 0.7;
const SPRING = { mass: 1, stiffness: 400, damping: 40 };

export function SlideCta({ label, onComplete }: { label: string; onComplete: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const s = useKitScale();
  const x = useSharedValue(0); // 0 … TRACK, kit units
  const startX = useSharedValue(0);
  const [done, setDone] = useState(false);

  const finish = () => {
    setDone(true);
    onComplete();
    // Slide back so the control is ready again when the user comes back to this screen.
    setTimeout(() => {
      x.value = withTiming(0, { duration: 250 });
      setDone(false);
    }, 600);
  };

  const pan = Gesture.Pan()
    .enabled(!done)
    .activeOffsetX([-6, 6])
    .onBegin(() => {
      startX.value = x.value;
    })
    .onUpdate((e) => {
      x.value = Math.min(TRACK, Math.max(0, startX.value + e.translationX / s(1)));
    })
    .onEnd((e) => {
      const projected = x.value + (e.velocityX / s(1)) * 0.1;
      if (projected >= TRACK * DONE_AT) {
        // Glide the rest of the way, then hand over to the screen transition.
        x.value = withTiming(TRACK, { duration: 160, easing: Easing.out(Easing.quad) }, (ok) => {
          if (ok) runOnJS(finish)();
        });
      } else {
        x.value = withSpring(0, SPRING);
      }
    });

  const knobStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * s(1) }] }));
  const labelStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [0, TRACK * 0.6], [1, 0], 'clamp'),
  }));
  const fillStyle = useAnimatedStyle(() => ({ width: (x.value + KNOB + INSET) * s(1) }));

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityHint="Slide right to continue"
      accessibilityActions={[{ name: 'activate' }, { name: 'increment' }]}
      onAccessibilityAction={() => !done && finish()}
      style={[
        styles.pill,
        {
          width: s(W),
          height: s(H),
          borderRadius: s(18),
          boxShadow: `${s(2)}px ${s(12)}px ${s(42)}px 0px #00000026`,
        },
      ]}
    >
      {/* Soft violet trail behind the knob while it moves. */}
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: s(18), overflow: 'hidden' }]}
      >
        <Animated.View
          style={[
            { height: s(H), borderRadius: s(18), backgroundColor: `${colors.ctaArrowBg}1F` },
            fillStyle,
          ]}
        />
      </View>
      <Animated.View style={[StyleSheet.absoluteFill, labelStyle]} pointerEvents="none">
        <KitText
          style={{
            position: 'absolute',
            left: s(START_X + KNOB),
            width: s(W - START_X - KNOB),
            top: s(17),
            textAlign: 'center',
            fontFamily: fonts.medium,
            fontSize: s(16),
            lineHeight: s(24),
            color: colors.black,
          }}
        >
          {label}
        </KitText>
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View
          hitSlop={12}
          style={[
            {
              position: 'absolute',
              left: s(START_X),
              top: s(INSET),
              width: s(KNOB),
              height: s(KNOB),
              borderRadius: s(15.517),
              backgroundColor: colors.ctaArrowBg,
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'grab',
            } as object,
            knobStyle,
          ]}
        >
          <SvgXml xml={ctaArrowSvg} width={s(16)} height={s(14.7279)} />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    pill: { backgroundColor: colors.offWhite },
  }),
);
