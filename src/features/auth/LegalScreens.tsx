import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { KitText, ScreenBackground } from '@/components/kit';
import { fonts, useColors, useKitScale } from '@/theme';

import { LEGAL, type LegalDoc } from './legalText';
import { BackButton } from './parts';

/** Scrollable in-app Terms & Conditions or Privacy Policy (no browser). */
export function LegalScreen({ doc }: { doc: LegalDoc }) {
  const colors = useColors();
  const s = useKitScale();
  const insets = useSafeAreaInsets();
  const { title, updated, sections } = LEGAL[doc];
  return (
    <ScreenBackground>
      <View
        style={{
          paddingTop: insets.top + s(12),
          paddingHorizontal: s(20),
          paddingBottom: s(12),
          flexDirection: 'row',
          alignItems: 'center',
          gap: s(14),
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        }}
      >
        <BackButton />
        <KitText
          accessibilityRole="header"
          style={{ flex: 1, fontFamily: fonts.semiBold, fontSize: s(20), color: colors.white }}
        >
          {title}
        </KitText>
      </View>
      <ScrollView
        contentContainerStyle={{
          padding: s(24),
          paddingBottom: insets.bottom + s(40),
          gap: s(20),
        }}
      >
        <KitText style={{ fontFamily: fonts.regular, fontSize: s(13), color: colors.muted }}>
          {updated}
        </KitText>
        {sections.map((sec) => (
          <View key={sec.heading} style={{ gap: s(6) }}>
            <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(16), color: colors.white }}>
              {sec.heading}
            </KitText>
            <KitText
              style={{
                fontFamily: fonts.regular,
                fontSize: s(14),
                lineHeight: s(22),
                color: colors.muted,
              }}
            >
              {sec.body}
            </KitText>
          </View>
        ))}
      </ScrollView>
    </ScreenBackground>
  );
}
