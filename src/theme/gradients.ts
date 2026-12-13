import type { Scheme } from './colors';

// Gradients from the UI kit. Angles are CSS angles as exported by Figma; stops are
// fractions of the CSS gradient line and may fall outside 0..1, exactly as in Figma.
export type GradientStop = { color: string; at: number };
export type KitGradient = { angle: number; stops: GradientStop[] };

const screen = (color: string): KitGradient => ({
  angle: 180,
  stops: [
    { color, at: 0 },
    { color, at: 1 },
  ],
});

export const gradients = {
  screen: screen('#08060E'),
  bioCard: {
    angle: 121.85966802444278,
    stops: [
      { color: '#8B2CFF', at: 0.0034064 },
      { color: '#D52CDC', at: 1.0571 },
    ],
  },
  tagline: {
    angle: 100,
    stops: [
      { color: '#8B2CFF', at: 0 },
      { color: '#D52CDC', at: 0.52 },
      { color: '#FF2B9D', at: 1 },
    ],
  },
  // "Dating app" name in the intro (Figma: to-right, via 50%).
  appName: {
    angle: 100,
    stops: [
      { color: '#8B2CFF', at: 0 },
      { color: '#D52CDC', at: 0.52 },
      { color: '#FF2B9D', at: 1 },
    ],
  },
  actionTray: {
    angle: 96.18487222287624,
    stops: [
      { color: 'rgba(128, 0, 128, 0.055)', at: 0.030852 },
      { color: 'rgba(101, 55, 212, 0.067)', at: 1.0206 },
    ],
  },
  progressActive: {
    angle: 90,
    stops: [
      { color: '#8B2CFFCC', at: 0 },
      { color: '#D52CDCCC', at: 1 },
    ],
  },
  progressInactive: {
    angle: 90,
    stops: [
      { color: '#8B2CFF24', at: 0 },
      { color: '#D52CDC24', at: 1 },
    ],
  },
  chipSelected: {
    angle: 180,
    stops: [
      { color: '#8B2CFF40', at: 0 },
      { color: '#D52CDC40', at: 1 },
    ],
  },
  signInPhotoFade: {
    angle: 180,
    stops: [
      { color: '#000000BF', at: 0 },
      { color: '#12121280', at: 0.63426 },
      { color: '#08060ED6', at: 0.98646 },
    ],
  },
  profilePhotoFade: {
    angle: 180,
    stops: [
      { color: '#44444400', at: 0.54237 },
      { color: '#2B2B2BC7', at: 1.063 },
    ],
  },
} satisfies Record<string, KitGradient>;

export type Gradients = typeof gradients;

/** Light mode only changes the plain screen background; brand and photo gradients stay. */
export const gradientSets: Record<Scheme, Gradients> = {
  dark: gradients,
  light: {
    ...gradients,
    screen: {
      angle: 180,
      stops: [
        { color: '#F7F3FF', at: 0 },
        { color: '#E9E0FF', at: 1 },
      ],
    },
  },
};

type Point = { x: number; y: number };

/**
 * Converts a CSS linear-gradient (angle + stops) into expo-linear-gradient props for a
 * box of the given size, so the result matches the browser/Figma render exactly.
 * Stops outside 0..1 are handled by stretching the start/end points.
 */
export function toLinearGradientProps(
  gradient: KitGradient,
  width: number,
  height: number,
): {
  colors: [string, string, ...string[]];
  locations: [number, number, ...number[]];
  start: Point;
  end: Point;
} {
  const rad = (gradient.angle * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  // CSS gradient line length for this angle and box.
  const length = Math.abs(width * dx) + Math.abs(height * dy);
  const cx = width / 2;
  const cy = height / 2;
  const startPx = { x: cx - (dx * length) / 2, y: cy - (dy * length) / 2 };

  const first = gradient.stops[0].at;
  const last = gradient.stops[gradient.stops.length - 1].at;
  const span = last - first || 1;
  const at = (t: number): Point => ({
    x: (startPx.x + dx * length * t) / (width || 1),
    y: (startPx.y + dy * length * t) / (height || 1),
  });

  return {
    colors: gradient.stops.map((s) => s.color) as [string, string, ...string[]],
    locations: gradient.stops.map((s) => (s.at - first) / span) as [number, number, ...number[]],
    start: at(first),
    end: at(last),
  };
}
