import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { PLAN_INFO, type QuickMeetPlan } from '@/features/data';
import { useKitScale } from '@/theme';

// Line icons of the approved Frosted glass Quick Meet (no emojis).
const PATHS: Record<QuickMeetPlan, string> = {
  quick: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  casual:
    '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14a4.5 4.5 0 0 0 7 0"/><path d="M9 10h.01M15 10h.01"/>',
  coffee:
    '<path d="M5 10h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M9 4v3M12.5 4v3"/>',
  dinner:
    '<path d="M7 3v18M4.5 3v5a2.5 2.5 0 0 0 5 0V3"/><path d="M17 21V3c-2.5 1.5-3.5 5-3.5 8h3.5"/>',
};

const svg = (body: string, color: string, width: number) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export function PlanIcon({
  plan,
  size,
  color = '#FFFFFF',
  width = 1.6,
}: {
  plan: QuickMeetPlan;
  size: number;
  color?: string;
  width?: number;
}) {
  return <SvgXml xml={svg(PATHS[plan], color, width)} width={size} height={size} />;
}

/** The glowing round icon of a category (tiles, category title, plan sheet). */
export function Orb({ plan, size = 46 }: { plan: QuickMeetPlan; size?: number }) {
  const s = useKitScale();
  const c = PLAN_INFO[plan].color;
  return (
    <View
      style={{
        width: s(size),
        height: s(size),
        borderRadius: s(size / 2),
        backgroundColor: `${c}40`,
        borderWidth: 1,
        borderColor: `${c}99`,
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: `0px ${s(6)}px ${s(22)}px 0px ${c}55`,
      }}
    >
      <PlanIcon plan={plan} size={s(size * 0.48)} />
    </View>
  );
}

export const heartLineSvg = (color: string) =>
  svg(
    '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    color,
    1.8,
  );
export const shieldSvg = (color: string) =>
  svg(
    '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
    color,
    1.8,
  );
export const pinSvg = (color: string) =>
  svg(
    '<path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/>',
    color,
    1.8,
  );
export const boltSvg = (color: string) => svg('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>', color, 1.8);
