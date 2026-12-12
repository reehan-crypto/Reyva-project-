import Svg, { Defs, LinearGradient, Stop, Text } from 'react-native-svg';

import { type KitGradient, toLinearGradientProps } from '@/theme';

type Props = {
  lines: string[];
  fontFamily: string;
  /** Font size in screen points (already scaled). */
  fontSize: number;
  width: number;
  height: number;
  gradient: KitGradient;
  align?: 'left' | 'center';
  accessibilityLabel?: string;
};

// Poppins metrics: ascender 1.05em, descender 0.35em, line gap 0.1em, so the
// "normal" line height Figma uses is 1.5em and the first baseline sits at 1.1em.
const LINE_HEIGHT = 1.5;
const FIRST_BASELINE = 1.1;

/**
 * Text filled with a kit gradient (Figma "background-clip: text"), drawn with SVG so it
 * renders the same on iOS, Android and web. The gradient spans the given box.
 */
export function GradientText({
  lines,
  fontFamily,
  fontSize,
  width,
  height,
  gradient,
  align = 'left',
  accessibilityLabel,
}: Props) {
  const g = toLinearGradientProps(gradient, width, height);
  const id = `grad-${gradient.angle}-${gradient.stops.length}`;
  return (
    <Svg
      width={width}
      height={height}
      accessibilityLabel={accessibilityLabel ?? lines.join(' ')}
      accessibilityRole="text"
    >
      <Defs>
        <LinearGradient
          id={id}
          gradientUnits="userSpaceOnUse"
          x1={g.start.x * width}
          y1={g.start.y * height}
          x2={g.end.x * width}
          y2={g.end.y * height}
        >
          {g.colors.map((c, i) => (
            <Stop key={i} offset={g.locations[i]} stopColor={toHex6(c)} stopOpacity={alphaOf(c)} />
          ))}
        </LinearGradient>
      </Defs>
      {lines.map((line, i) => (
        <Text
          key={i}
          x={align === 'center' ? width / 2 : 0}
          y={fontSize * (FIRST_BASELINE + i * LINE_HEIGHT)}
          textAnchor={align === 'center' ? 'middle' : 'start'}
          fontFamily={fontFamily}
          fontSize={fontSize}
          fill={`url(#${id})`}
        >
          {line}
        </Text>
      ))}
    </Svg>
  );
}

// SVG stops take colour and opacity separately; kit colours may be #RRGGBBAA.
function toHex6(c: string) {
  return c.startsWith('#') && c.length === 9 ? c.slice(0, 7) : c;
}
function alphaOf(c: string) {
  return c.startsWith('#') && c.length === 9 ? parseInt(c.slice(7), 16) / 255 : 1;
}
