import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import {
  type LayoutChangeEvent,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';

import { type KitGradient, toLinearGradientProps } from '@/theme';

type Props = {
  gradient: KitGradient;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  pointerEvents?: 'auto' | 'none' | 'box-none' | 'box-only';
};

/** A view filled with a kit gradient, matching its CSS angle at any size. */
export function GradientView({ gradient, style, children, pointerEvents }: Props) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };
  const props = toLinearGradientProps(gradient, size.width || 1, size.height || 1);

  return (
    <View style={style} onLayout={onLayout} pointerEvents={pointerEvents}>
      <LinearGradient {...props} style={[StyleSheet.absoluteFill, clipRadius(style)]} />
      {children}
    </View>
  );
}

// The gradient layer copies the container's corner radii so it is clipped the same way.
function clipRadius(style: StyleProp<ViewStyle>): ViewStyle {
  const flat = StyleSheet.flatten(style) ?? {};
  const {
    borderRadius,
    borderTopLeftRadius,
    borderTopRightRadius,
    borderBottomLeftRadius,
    borderBottomRightRadius,
  } = flat;
  return {
    borderRadius,
    borderTopLeftRadius,
    borderTopRightRadius,
    borderBottomLeftRadius,
    borderBottomRightRadius,
  };
}
