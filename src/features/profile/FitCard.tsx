import { useWindowDimensions, View } from 'react-native';

import { useKitScale } from '@/theme';

/** The kit card's height (it scales with the screen width). */
export const CARD_HEIGHT = 634;

/**
 * Holds the profile card at its approved size, or shrinks the whole card evenly (same look and
 * proportions) when the phone is too short for it, so the photo, name, bio and the four buttons
 * always fit above the tab bar without scrolling. `reserved` is the height used by everything
 * else on screen (top inset, header, tab bar, gaps).
 */
export function FitCard({ reserved, children }: { reserved: number; children: React.ReactNode }) {
  const s = useKitScale();
  const { height } = useWindowDimensions();
  const full = s(CARD_HEIGHT);
  const k = Math.min(1, Math.max(0.6, (height - reserved) / full));
  return (
    <View style={{ height: full * k, alignItems: 'center' }}>
      <View
        style={{
          width: '100%',
          height: full,
          transform: [{ scale: k }],
          transformOrigin: 'top center',
        }}
      >
        {children}
      </View>
    </View>
  );
}
