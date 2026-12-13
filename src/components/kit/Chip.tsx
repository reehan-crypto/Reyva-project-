import { StyleSheet, View } from 'react-native';

import { fonts, gradients, useColors, useKitScale } from '@/theme';

import { GradientView } from './GradientView';
import { KitText } from './KitText';

type Variant = 'bio' | 'outline' | 'selected';

/**
 * Pill tags from the kit.
 * - bio: yellow chips inside the Bio card
 * - outline: grey-outlined chips in the full profile
 * - selected: outlined chip with the soft purple fill (shared interests)
 */
export function Chip({ label, variant = 'outline' }: { label: string; variant?: Variant }) {
  const colors = useColors();
  const s = useKitScale();
  const color = variant === 'bio' ? colors.chipText : colors.chipOutlineText;
  const text = (
    <KitText
      style={{
        fontFamily: fonts.regular,
        fontSize: s(12),
        lineHeight: s(18),
        color,
        textAlign: 'center',
      }}
    >
      {label}
    </KitText>
  );

  if (variant === 'bio') {
    return (
      <View
        style={[
          styles.center,
          {
            height: s(30),
            paddingHorizontal: s(16),
            borderRadius: s(11),
            backgroundColor: colors.chipYellow,
          },
        ]}
      >
        {text}
      </View>
    );
  }

  const box = {
    // Figma strokes sit inside the 16 × 8 padding; in React Native the border adds to it.
    paddingHorizontal: s(16) - 1,
    paddingVertical: s(8) - 1,
    borderRadius: s(26),
    borderWidth: 1,
    borderColor: colors.chipBorder,
  };
  return variant === 'selected' ? (
    <GradientView gradient={gradients.chipSelected} style={[styles.center, box]}>
      {text}
    </GradientView>
  ) : (
    <View style={[styles.center, box]}>{text}</View>
  );
}

/** Wrapping row of chips with the kit's spacing. */
export function ChipGroup({ children, gap = 8 }: { children: React.ReactNode; gap?: number }) {
  const s = useKitScale();
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: s(gap) }}>{children}</View>;
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
