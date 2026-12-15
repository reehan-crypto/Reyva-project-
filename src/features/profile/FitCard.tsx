import { useWindowDimensions, View } from 'react-native';

import { useKitScale } from '@/theme';

/** The kit card's height on the 412 × 917 design (it scales with the screen width). */
export const CARD_HEIGHT = 634;

/**
 * The profile card always at full width, as tall as the screen allows (Reehan, 2026-12-14): it
 * fills the space between the header and the tab bar, so the photo, name, bio preview and the
 * four buttons are all on screen without scrolling, and nothing is shrunk. Short phones get a
 * shorter photo, tall phones a taller one. `reserved` is the height used by everything else on
 * screen (top inset, header, tab bar, gaps).
 */
export function FitCard({ reserved, children }: { reserved: number; children: React.ReactNode }) {
  const s = useKitScale();
  const { height } = useWindowDimensions();
  // Never so short that the name, bio preview and buttons crowd the photo.
  const h = Math.max(s(440), height - reserved);
  return <View style={{ height: h }}>{children}</View>;
}
