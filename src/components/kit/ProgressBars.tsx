import { View } from 'react-native';

import { gradients, useColors, useKitScale } from '@/theme';

import { GradientView } from './GradientView';

/**
 * Photo progress bars at the top of the profile card. In the kit, three bars fill a
 * 322-wide strip (104 each, 5 apart); other counts share the same strip.
 */
export function ProgressBars({ count, active }: { count: number; active: number }) {
  const colors = useColors();
  const s = useKitScale();
  const gap = 5;
  const width = (322 - gap * (count - 1)) / count;
  return (
    <View
      style={{ flexDirection: 'row', gap: s(gap) }}
      accessibilityRole="progressbar"
      accessibilityLabel={`Photo ${active + 1} of ${count}`}
    >
      {Array.from({ length: count }, (_, i) => (
        <GradientView
          key={i}
          gradient={i === active ? gradients.progressActive : gradients.progressInactive}
          style={{
            width: s(width),
            height: s(6),
            borderRadius: s(10),
            borderWidth: 1,
            borderColor: colors.yellow,
          }}
        />
      ))}
    </View>
  );
}
