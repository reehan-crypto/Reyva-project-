import { Image } from 'expo-image';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';

import { gradients, useKitScale } from '@/theme';

import { GradientView } from './GradientView';

/**
 * The kit's purple screen background: diagonal violet-to-purple gradient with the two
 * soft blobs (top-left and bottom-right). Used by the intro, splash and sign-in screens.
 */
type BlobStyle = StyleProp<AnimatedStyle<StyleProp<ViewStyle>>>;

type Props = {
  children?: React.ReactNode;
  /** Extra (animated) transforms for the blobs, used by the intro animation. */
  topBlobStyle?: BlobStyle;
  bottomBlobStyle?: BlobStyle;
};

export function ScreenBackground({ children, topBlobStyle, bottomBlobStyle }: Props) {
  const s = useKitScale();
  return (
    <GradientView gradient={gradients.screen} style={styles.fill}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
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

const styles = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' },
});
