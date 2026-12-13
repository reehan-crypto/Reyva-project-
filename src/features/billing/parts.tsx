import { Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { GradientView, KitText } from '@/components/kit';
import { fonts, gradients, useColors, useKitScale } from '@/theme';

const checkSvg = (c: string) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="m5 12.5 4.5 4.5L19 7.5" stroke="${c}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export function Perk({ text, light }: { text: string; light?: boolean }) {
  const colors = useColors();
  const s = useKitScale();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(8) }}>
      <SvgXml xml={checkSvg(light ? colors.offWhite : colors.pink)} width={s(16)} height={s(16)} />
      <KitText
        style={{
          flex: 1,
          fontFamily: fonts.regular,
          fontSize: s(14),
          lineHeight: s(20),
          color: light ? colors.offWhite : colors.white,
        }}
      >
        {text}
      </KitText>
    </View>
  );
}

/** Small rounded label ("Active", "Most popular", "Coming soon"). */
export function Pill({
  label,
  tone = 'muted',
}: {
  label: string;
  tone?: 'muted' | 'brand' | 'onBrand' | 'warn';
}) {
  const colors = useColors();
  const s = useKitScale();
  const bg =
    tone === 'brand'
      ? colors.pink
      : tone === 'onBrand'
        ? '#FFFFFF33'
        : tone === 'warn'
          ? '#FFB02033'
          : `${colors.muted}26`;
  const fg =
    tone === 'brand' || tone === 'onBrand'
      ? colors.offWhite
      : tone === 'warn'
        ? colors.night === '#F3EEFF'
          ? '#9A5200'
          : '#FFB020'
        : colors.white;
  return (
    <View
      style={{
        paddingHorizontal: s(10),
        paddingVertical: s(3),
        borderRadius: s(999),
        backgroundColor: bg,
      }}
    >
      <KitText
        style={{ fontFamily: fonts.semiBold, fontSize: s(11), lineHeight: s(16), color: fg }}
      >
        {label}
      </KitText>
    </View>
  );
}

/** Two-option switch (MVR | USD). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  const colors = useColors();
  const s = useKitScale();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={{
        flexDirection: 'row',
        padding: s(4),
        borderRadius: s(14),
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(o.value)}
            style={{ flex: 1, borderRadius: s(10), overflow: 'hidden' }}
          >
            {on ? (
              <GradientView
                gradient={gradients.tagline}
                style={{ paddingVertical: s(9), alignItems: 'center' }}
              >
                <KitText
                  style={{ fontFamily: fonts.semiBold, fontSize: s(14), color: colors.offWhite }}
                >
                  {o.label}
                </KitText>
              </GradientView>
            ) : (
              <View style={{ paddingVertical: s(9), alignItems: 'center' }}>
                <KitText style={{ fontFamily: fonts.medium, fontSize: s(14), color: colors.muted }}>
                  {o.label}
                </KitText>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Card on the surface colour. */
export function Card({ children, style }: { children: React.ReactNode; style?: object }) {
  const colors = useColors();
  const s = useKitScale();
  return (
    <View
      style={[
        {
          borderRadius: s(20),
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.border,
          padding: s(16),
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
