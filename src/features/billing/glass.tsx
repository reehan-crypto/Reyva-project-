import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import Svg, {
  Defs,
  Ellipse,
  LinearGradient,
  RadialGradient,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

import { GradientView, KitText } from '@/components/kit';
import { fonts, useColors, useKitScale, useTheme } from '@/theme';

// "Frosted glass" subscription cards (Reehan picked option 2, 2026-12-14): see-through cards
// floating over soft violet and pink glows, plan names in gradient text.

/** Soft violet (top left) and pink (bottom right) glows behind the glass. */
export function Glows({ strength = 1 }: { strength?: number }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { scheme } = useTheme();
  const a = (scheme === 'light' ? 0.45 : 0.6) * strength;
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };
  const { width: w, height: h } = size;
  return (
    <View pointerEvents="none" style={glowStyle} onLayout={onLayout}>
      {w ? (
        <Svg width={w} height={h}>
          <Defs>
            <RadialGradient id="gv" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#8B2CFF" stopOpacity={a} />
              <Stop offset="1" stopColor="#8B2CFF" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="gp" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FF2B9D" stopOpacity={a * 0.85} />
              <Stop offset="1" stopColor="#FF2B9D" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={w * 0.32} cy={h * 0.42} rx={w * 0.32} ry={h * 0.42} fill="url(#gv)" />
          <Ellipse cx={w * 0.7} cy={h * 0.6} rx={w * 0.3} ry={h * 0.4} fill="url(#gp)" />
        </Svg>
      ) : null}
    </View>
  );
}
const glowStyle: ViewStyle = {
  position: 'absolute',
  left: -40,
  right: -40,
  top: -60,
  bottom: -60,
};

/** The see-through card. `selected` gives it a gradient outline (plan list). */
export function GlassCard({
  children,
  style,
  selected,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  selected?: boolean;
}) {
  const s = useKitScale();
  const { scheme } = useTheme();
  const light = scheme === 'light';
  const radius = (style?.borderRadius as number | undefined) ?? s(26);
  const glass = (
    <GradientView
      gradient={{
        angle: 160,
        stops: light
          ? [
              { color: '#FFFFFFD9', at: 0 },
              { color: '#FFFFFF8C', at: 1 },
            ]
          : [
              { color: selected ? '#221733' : '#FFFFFF1F', at: 0 },
              { color: selected ? '#1A1226' : '#FFFFFF08', at: 1 },
            ],
      }}
      style={{
        borderRadius: selected ? radius - 1.5 : radius,
        borderWidth: selected ? 0 : 1,
        borderColor: light ? '#FFFFFF' : '#FFFFFF2E',
        padding: s(20),
        ...style,
        ...(selected ? { margin: 0 } : null),
      }}
    >
      {children}
    </GradientView>
  );
  if (!selected) return glass;
  return (
    <GradientView
      gradient={{
        angle: 135,
        stops: [
          { color: '#8B2CFF', at: 0 },
          { color: '#FF2B9D', at: 1 },
        ],
      }}
      style={{ borderRadius: radius, padding: 1.5, margin: style?.margin }}
    >
      {glass}
    </GradientView>
  );
}

/** Plan name in violet → pink gradient text (an invisible copy of the text sets the size). */
export function GradientText({ text, size }: { text: string; size: number }) {
  const { scheme } = useTheme();
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [from, to] = scheme === 'light' ? ['#8B2CFF', '#E0228A'] : ['#C28BFF', '#FF7CC2'];
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== box.width || height !== box.height) setBox({ width, height });
  };
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={text}
      style={{ alignSelf: 'flex-start' }}
    >
      <KitText
        onLayout={onLayout}
        style={{ fontFamily: fonts.bold, fontSize: size, lineHeight: size * 1.3, opacity: 0 }}
      >
        {text}
      </KitText>
      {box.width ? (
        <Svg width={box.width + 4} height={box.height} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="gt" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={from} />
              <Stop offset="1" stopColor={to} />
            </LinearGradient>
          </Defs>
          <SvgText
            x={0}
            y={box.height / 2 + size * 0.36}
            fontSize={size}
            fontFamily={fonts.bold}
            fill="url(#gt)"
          >
            {text}
          </SvgText>
        </Svg>
      ) : null}
    </View>
  );
}

/** One of the three small tiles under the plan (next billing, paid with, since). */
export function Tile({ label, value }: { label: string; value: string }) {
  const s = useKitScale();
  const colors = useColors();
  const { scheme } = useTheme();
  return (
    <View
      style={{
        flex: 1,
        borderRadius: s(14),
        paddingVertical: s(10),
        paddingHorizontal: s(10),
        backgroundColor: scheme === 'light' ? '#8B2CFF0F' : '#FFFFFF0F',
        borderWidth: 1,
        borderColor: scheme === 'light' ? '#8B2CFF1F' : '#FFFFFF1A',
        gap: s(2),
      }}
    >
      <KitText style={{ fontFamily: fonts.regular, fontSize: s(11), color: colors.muted }}>
        {label}
      </KitText>
      <KitText
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ fontFamily: fonts.semiBold, fontSize: s(13), color: colors.white }}
      >
        {value}
      </KitText>
    </View>
  );
}
