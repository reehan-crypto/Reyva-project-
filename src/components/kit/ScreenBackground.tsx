import { Image } from 'expo-image';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';

import { useKitScale, useTheme } from '@/theme';

import { GradientView } from './GradientView';

/**
 * Screen background: the kit's layout (night colour from the Reyva brand, brand glows) with the two
 * soft blobs (top-left and bottom-right). Used by the intro, splash and sign-in screens.
 */
type BlobStyle = StyleProp<AnimatedStyle<StyleProp<ViewStyle>>>;

type Props = {
  children?: React.ReactNode;
  /** Extra (animated) transforms for the blobs, used by the intro animation. */
  topBlobStyle?: BlobStyle;
  bottomBlobStyle?: BlobStyle;
  /** The kit's soft blobs (hidden on screens where the kit covers them). */
  blobs?: boolean;
};

export function ScreenBackground({ children, topBlobStyle, bottomBlobStyle, blobs = true }: Props) {
  const { gradients, scheme } = useTheme();
  // Lavender haze: violet glow bottom-left, magenta top-right, a little pink bottom-right.
  const glows = scheme === 'light' ? LIGHT_GLOWS : GLOWS;
  const s = useKitScale();
  return (
    <GradientView gradient={gradients.screen} style={styles.fill}>
      {/* Reyva brand glows on the night background: violet bottom-left, pink bottom-right,
          faint magenta top-right. Drawn in kit units and stretched to the screen. */}
      <Svg
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
        viewBox="0 0 412 917"
        preserveAspectRatio="none"
      >
        <Defs>
          {glows.map((g) => (
            <RadialGradient
              key={g.id}
              id={g.id}
              cx={g.cx}
              cy={g.cy}
              r={g.r}
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset="0" stopColor={g.color} stopOpacity={g.opacity} />
              <Stop offset="0.5" stopColor={g.color} stopOpacity={g.opacity * 0.4} />
              <Stop offset="1" stopColor={g.color} stopOpacity="0" />
            </RadialGradient>
          ))}
        </Defs>
        {glows.map((g) => (
          <Rect key={g.id} x="0" y="0" width="412" height="917" fill={`url(#${g.id})`} />
        ))}
      </Svg>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, !blobs && styles.hidden]}>
        {/* Top blob: 328 × 240 shape rotated 166.5°, its shadow padding is 30 on each side. */}
        <Animated.View style={[StyleSheet.absoluteFill, topBlobStyle]}>
          <View
            style={{
              position: 'absolute',
              left: s(-130.5),
              top: s(-71.03),
              width: s(328),
              height: s(240),
              transform: [{ rotate: '166.5deg' }],
            }}
          >
            <Image
              source={require('../../../assets/kit/kit-blob-top.png')}
              style={{
                position: 'absolute',
                left: s(-30),
                top: s(-30),
                width: s(388),
                height: s(300),
              }}
            />
          </View>
        </Animated.View>
        {/* Bottom blob: 368.18 × 201.31 shape rotated -16.84°, anchored to the bottom edge. */}
        <Animated.View style={[StyleSheet.absoluteFill, bottomBlobStyle]}>
          <View
            style={{
              position: 'absolute',
              left: s(128.26),
              bottom: s(-113.3),
              width: s(368.181),
              height: s(201.305),
              transform: [{ rotate: '-16.84deg' }],
            }}
          >
            <Image
              source={require('../../../assets/kit/kit-blob-bottom.png')}
              style={{
                position: 'absolute',
                left: s(-30),
                top: s(-30),
                width: s(428.181),
                height: s(261.305),
              }}
            />
          </View>
        </Animated.View>
      </View>
      {children}
    </GradientView>
  );
}

const GLOWS = [
  { id: 'glowViolet', cx: 40, cy: 800, r: 330, color: '#8B2CFF', opacity: 0.55 },
  { id: 'glowPink', cx: 390, cy: 880, r: 300, color: '#FF2B9D', opacity: 0.45 },
  { id: 'glowMagenta', cx: 360, cy: 40, r: 260, color: '#D52CDC', opacity: 0.2 },
];

const LIGHT_GLOWS = [
  { id: 'glowViolet', cx: 40, cy: 820, r: 360, color: '#8B2CFF', opacity: 0.28 },
  { id: 'glowMagenta', cx: 400, cy: 120, r: 300, color: '#D52CDC', opacity: 0.2 },
  { id: 'glowPink', cx: 400, cy: 900, r: 240, color: '#FF2B9D', opacity: 0.14 },
];

const styles = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' },
  hidden: { display: 'none' },
});
