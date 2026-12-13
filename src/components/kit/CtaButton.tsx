import { Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { fonts, themed, useColors, useKitScale } from '@/theme';

import { ctaArrowSvg } from './icons';
import { KitText } from './KitText';

/** The kit's white pill call to action with the dark arrow square ("Start Matching"). */
export function CtaButton({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
}) {
  const colors = useColors();
  const styles = useStyles();
  const s = useKitScale();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.shadow,
        {
          width: s(241),
          height: s(58),
          borderRadius: s(18),
          boxShadow: `${s(2)}px ${s(12)}px ${s(42)}px 0px #00000026`,
          opacity: disabled ? 0.5 : pressed ? 0.9 : 1,
        },
      ]}
    >
      <KitText
        style={{
          position: 'absolute',
          left: 0,
          width: s(188),
          top: s(17),
          textAlign: 'center',
          fontFamily: fonts.medium,
          fontSize: s(16),
          lineHeight: s(24),
          color: colors.black,
        }}
      >
        {label}
      </KitText>
      <View
        style={{
          position: 'absolute',
          left: s(187),
          top: s(4),
          width: s(50),
          height: s(50),
          borderRadius: s(15.517),
          backgroundColor: colors.ctaArrowBg,
        }}
      />
      <SvgXml
        xml={ctaArrowSvg}
        width={s(16)}
        height={s(14.7279)}
        style={{ position: 'absolute', left: s(204), top: s(21.64) }}
      />
    </Pressable>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    shadow: {
      backgroundColor: colors.offWhite,
    },
  }),
);
