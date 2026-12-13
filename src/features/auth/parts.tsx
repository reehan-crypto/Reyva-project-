// Building blocks for the screens the kit doesn't draw (phone number, code, legal).
// They reuse the kit's parts: the night background, Poppins, the 66pt rounded field shape
// of the Google button, the Start Matching call to action and the round icon buttons.
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { KitText, ScreenBackground } from '@/components/kit';
import { ctaArrowSvg } from '@/components/kit/icons';
import { fonts, useColors, useKitScale } from '@/theme';

const LOGO_RATIO = 278 / 900;

/** Round back button: 44pt circle, surface fill, the kit's arrow turned to point left. */
export function BackButton({ onPress }: { onPress?: () => void }) {
  const colors = useColors();
  const s = useKitScale();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      hitSlop={8}
      onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/sign-in')))}
      style={({ pressed }) => ({
        width: s(44),
        height: s(44),
        borderRadius: s(22),
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <SvgXml
        xml={ctaArrowSvg.replace('#FDFDFD', colors.white)}
        width={s(16)}
        height={s(14.7279)}
        style={{ transform: [{ rotate: '180deg' }] }}
      />
    </Pressable>
  );
}

/** Screen frame: back button and small Reyva logo on top, title, subtitle, content. */
export function FormScreen({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const colors = useColors();
  const s = useKitScale();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    <ScreenBackground>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          // Content starts 5% of the screen height lower (moved down 20%, then up 15%; Reehan).
          paddingTop: insets.top + s(72) + height * 0.05,
          paddingBottom: insets.bottom + s(32),
          paddingHorizontal: s(28),
        }}
      >
        <View style={styles.topRow}>
          <BackButton />
          <Image
            source={require('../../../assets/brand/reyva-logo.png')}
            accessibilityLabel="Reyva"
            style={{ width: s(110), height: s(110 * LOGO_RATIO) }}
          />
          <View style={{ width: s(44) }} />
        </View>
        <KitText
          accessibilityRole="header"
          style={{
            marginTop: s(64),
            fontFamily: fonts.bold,
            fontSize: s(30),
            lineHeight: s(39),
            color: colors.white,
          }}
        >
          {title}
        </KitText>
        {subtitle ? (
          <KitText
            style={{
              marginTop: s(8),
              fontFamily: fonts.regular,
              fontSize: s(15),
              lineHeight: s(22.5),
              color: colors.muted,
            }}
          >
            {subtitle}
          </KitText>
        ) : null}
        <View style={{ marginTop: s(32) }}>{children}</View>
        <View style={{ flex: 1, minHeight: s(32) }} />
        {footer ? <View style={{ alignItems: 'center', gap: s(16) }}>{footer}</View> : null}
      </ScrollView>
    </ScreenBackground>
  );
}

/** Rounded 66pt field shape (same size and radius as the kit's Google button). */
export function FieldShell({
  children,
  focused,
  error,
}: {
  children: React.ReactNode;
  focused?: boolean;
  error?: boolean;
}) {
  const colors = useColors();
  const s = useKitScale();
  return (
    <View
      style={{
        height: s(66),
        borderRadius: s(24),
        backgroundColor: colors.surface,
        borderWidth: 2,
        borderColor: error ? colors.pink : focused ? colors.violet : colors.border,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: s(20),
      }}
    >
      {children}
    </View>
  );
}

export function ErrorText({ children }: { children?: string | null }) {
  const colors = useColors();
  const s = useKitScale();
  if (!children) return null;
  return (
    <KitText
      accessibilityLiveRegion="polite"
      style={{
        marginTop: s(10),
        fontFamily: fonts.medium,
        fontSize: s(13),
        lineHeight: s(19.5),
        color: colors.pink,
      }}
    >
      {children}
    </KitText>
  );
}

/** Full-width labelled action button (brand violet pill, Poppins SemiBold). */
export function PrimaryButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const colors = useColors();
  const s = useKitScale();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        height: s(58),
        borderRadius: s(18),
        backgroundColor: colors.violet,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.45 : pressed ? 0.88 : 1,
        boxShadow: `${s(2)}px ${s(12)}px ${s(42)}px 0px #00000026`,
      })}
    >
      <KitText
        style={{
          fontFamily: fonts.semiBold,
          fontSize: s(16),
          lineHeight: s(24),
          color: colors.offWhite,
        }}
      >
        {label}
      </KitText>
    </Pressable>
  );
}

/** Plain text button (Poppins Medium, underlined) for secondary actions. */
export function TextButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const colors = useColors();
  const s = useKitScale();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      hitSlop={10}
      style={{ minHeight: 44, justifyContent: 'center' }}
    >
      <KitText
        style={{
          fontFamily: fonts.medium,
          fontSize: s(14),
          lineHeight: s(21),
          color: disabled ? colors.muted : colors.white,
          textDecorationLine: 'underline',
        }}
      >
        {label}
      </KitText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
