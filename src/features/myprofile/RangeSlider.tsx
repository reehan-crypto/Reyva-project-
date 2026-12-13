import { useEffect, useState } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { KitText } from '@/components/kit';
import { fonts, useColors, useKitScale } from '@/theme';

type Props = {
  label: string;
  /** Text on the right, from the current values. */
  valueText: (low: number, high: number) => string;
  min: number;
  max: number;
  low?: number;
  high: number;
  /** Single thumb when `low` is left out (distance). */
  onChange: (low: number | undefined, high: number) => void;
  /** Smallest gap between the two thumbs. */
  minGap?: number;
};

/** Violet range slider (one or two thumbs) from the Match preferences mockup. */
export function RangeSlider({
  label,
  valueText,
  min,
  max,
  low,
  high,
  onChange,
  minGap = 1,
}: Props) {
  const colors = useColors();
  const s = useKitScale();
  const thumb = s(22);
  const [width, setWidth] = useState(0);
  // Values while a thumb is being dragged; the props otherwise.
  const [drag, setDrag] = useState<{ low?: number; high: number } | null>(null);
  const shown = drag ?? { low, high };
  const lowX = useSharedValue(0);
  const highX = useSharedValue(0);
  const startX = useSharedValue(0);
  const span = Math.max(1, width - thumb);
  const toX = (v: number) => ((v - min) / (max - min)) * span;

  useEffect(() => {
    lowX.set(toX(low ?? min));
    highX.set(toX(high));
    // Positions follow the values and the measured width.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [low, high, width]);

  const toValue = (x: number) => {
    'worklet';
    return Math.round(min + (x / span) * (max - min));
  };
  const gapX = (minGap / (max - min)) * span;
  const report = (l: number | undefined, h: number, done: boolean) => {
    if (done) {
      onChange(l, h);
      setDrag(null);
    } else setDrag({ low: l, high: h });
  };

  const pan = (which: 'low' | 'high') =>
    Gesture.Pan()
      .hitSlop({ top: 16, bottom: 16, left: 16, right: 16 })
      .onBegin(() => {
        startX.set(which === 'low' ? lowX.get() : highX.get());
      })
      .onUpdate((e) => {
        const x = startX.get() + e.translationX;
        if (which === 'low') lowX.set(Math.min(Math.max(0, x), highX.get() - gapX));
        else highX.set(Math.max(Math.min(span, x), low === undefined ? 0 : lowX.get() + gapX));
        runOnJS(report)(
          low === undefined ? undefined : toValue(lowX.get()),
          toValue(highX.get()),
          false,
        );
      })
      .onEnd(() => {
        runOnJS(report)(
          low === undefined ? undefined : toValue(lowX.get()),
          toValue(highX.get()),
          true,
        );
      });

  const fill = useAnimatedStyle(() => ({
    left: (low === undefined ? 0 : lowX.get()) + thumb / 2,
    width: Math.max(0, highX.get() - (low === undefined ? 0 : lowX.get())),
  }));
  const lowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: lowX.get() }] }));
  const highStyle = useAnimatedStyle(() => ({ transform: [{ translateX: highX.get() }] }));
  const knob = {
    position: 'absolute' as const,
    left: 0,
    top: s(3),
    width: thumb,
    height: thumb,
    borderRadius: thumb / 2,
    backgroundColor: colors.white,
    borderWidth: s(4),
    borderColor: colors.violet,
  };

  return (
    <View style={{ marginTop: s(16) }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <KitText style={{ fontFamily: fonts.medium, fontSize: s(15), color: colors.white }}>
          {label}
        </KitText>
        <KitText style={{ fontFamily: fonts.regular, fontSize: s(15), color: colors.muted }}>
          {valueText(shown.low ?? min, shown.high)}
        </KitText>
      </View>
      <View
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        style={{ height: s(28), marginTop: s(4), justifyContent: 'center' }}
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: valueText(shown.low ?? min, shown.high) }}
      >
        <View
          style={{
            marginHorizontal: thumb / 2,
            height: s(4),
            borderRadius: s(2),
            backgroundColor: colors.border,
          }}
        />
        <Animated.View
          style={[
            {
              position: 'absolute',
              height: s(4),
              borderRadius: s(2),
              backgroundColor: colors.violet,
            },
            fill,
          ]}
        />
        {low !== undefined ? (
          <GestureDetector gesture={pan('low')}>
            <Animated.View style={[knob, lowStyle]} />
          </GestureDetector>
        ) : null}
        <GestureDetector gesture={pan('high')}>
          <Animated.View style={[knob, highStyle]} />
        </GestureDetector>
      </View>
    </View>
  );
}
