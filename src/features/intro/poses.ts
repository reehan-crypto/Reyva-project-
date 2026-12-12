// Keyframes of the kit's intro prototype (Figma frames logo 1 → logo 2 → logo 3 →
// app name → animation → splash screen), in kit units (412 × 917 frame).
// Index = stage: 0 logo 1, 1 logo 2, 2 logo 3, 3 app name, 4 animation, 5 splash.

export const STAGES = [0, 1, 2, 3, 4, 5];

// Figma "Smart animate" springs between frames.
export const SPRING_FAST = { mass: 1, stiffness: 400, damping: 60 }; // ~0.56 s
export const SPRING_SLOW = { mass: 1, stiffness: 100, damping: 30 }; // ~1.12 s (logo 3 → app name)

// Blob offsets relative to their resting (splash) position.
export const topBlob = { dx: [-133, 40, 0, 0, 0, 0], dy: [-101, 45, 0, 0, 0, 0] };
export const bottomBlob = { dx: [60, -47, 0, 0, 0, 0], dy: [94, -69, 0, 0, 0, 0] };

// Logo mark (the Reyva app icon takes the place of the kit's yellow mark).
export const MARK_SIZE = 68;
export const MARK_GAP = 19; // mark → name text in the "app name" frame
export const mark = {
  rotate: [0, 43.16, 0, 0, 0, 0],
  scale: [1, 44.545 / 30.909, 1, 1, 1, 1], // logo 2: blocks grow from 30.909 to 44.545
  topAnimated: 159, // top of the mark in the animation and splash frames
};

// App name text: Poppins Medium 31, 47 tall.
export const NAME_FONT_SIZE = 31;
export const NAME_HEIGHT = 47;
export const NAME_TOP_CENTERED = 435; // in the "app name" frame (centred group)
export const NAME_TOP = 268; // animation and splash frames

// Tagline (Poppins SemiBold 30, gradient), revealed from the centre on the splash.
export const tagline = { top: 414, width: 273, height: 90, fontSize: 30 };

// Start Matching button: 241 × 58, top 773 in the kit (anchored to the bottom here).
export const cta = { width: 241, height: 58, bottomGap: 917 - 773 - 58 };

type Pose = { cx: number; cy: number; rotate: number };
type Phone = {
  key: string;
  width: number;
  height: number;
  appName: Pose; // stage 3
  settled: Pose; // stages 4 and 5
};

// Translucent phone mockups that slide in behind the logo.
export const phones: Phone[] = [
  {
    key: 'right',
    width: 212,
    height: 403,
    appName: { cx: 530.69, cy: 593.16, rotate: 36.28 },
    settled: { cx: 411.52, cy: 483.32, rotate: 8.78 },
  },
  {
    key: 'rightCard',
    width: 196,
    height: 236,
    appName: { cx: 575.37, cy: 532.29, rotate: 36.28 },
    settled: { cx: 423.04, cy: 408.71, rotate: 8.78 },
  },
  {
    key: 'left',
    width: 212,
    height: 403,
    appName: { cx: -128.28, cy: 562.67, rotate: -28.24 },
    settled: { cx: -2.13, cy: 486.53, rotate: -6.73 },
  },
  {
    key: 'leftCard',
    width: 120,
    height: 49,
    appName: { cx: -123.15, cy: 647.67, rotate: -28.24 },
    settled: { cx: -28.52, cy: 567.49, rotate: -6.73 },
  },
];

// Floating icons burst out from behind the logo on the splash.
export const ICONS_ORIGIN = { x: 206, y: 193 };
