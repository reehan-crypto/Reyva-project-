// Building blocks for profile setup and the profile settings screens, from the approved mockups:
// the kit's progress bars, rounded fields, chips and buttons on the night background.
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { KitText, ProgressBars, ScreenBackground } from '@/components/kit';
import { BackButton, ErrorText, PrimaryButton, TextButton } from '@/features/auth/parts';
import { colors, fonts, useKitScale } from '@/theme';

import { STEPS, type StepKey } from './draft';

/** One setup step: back button and step bars, title, subtitle, content and the main button. */
export function SetupFrame({
  step,
  title,
  subtitle,
  children,
  button = 'Continue',
  onNext,
  disabled,
  busy,
  error,
  secondary,
  onSecondary,
  onBack,
  scroll = false,
}: {
  step: StepKey;
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
  button?: string;
  onNext: () => void;
  disabled?: boolean;
  busy?: boolean;
  error?: string | null;
  secondary?: string;
  onSecondary?: () => void;
  onBack: () => void;
  /** Scroll the content (long lists keep the button in place either way). */
  scroll?: boolean;
}) {
  const s = useKitScale();
  const insets = useSafeAreaInsets();
  const index = STEPS.indexOf(step);
  const body = <View style={{ paddingTop: s(28), paddingBottom: s(16) }}>{children}</View>;
  return (
    <ScreenBackground>
      <View
        style={{
          flex: 1,
          paddingTop: insets.top + s(20),
          paddingBottom: insets.bottom + s(32),
          paddingHorizontal: s(28),
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(14) }}>
          <BackButton onPress={onBack} />
          <View style={{ transform: [{ scale: 0.8 }], transformOrigin: 'left center' }}>
            <ProgressBars count={STEPS.length} active={index} />
          </View>
        </View>
        <KitText
          accessibilityRole="header"
          style={{
            marginTop: s(40),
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
        {scroll ? (
          <ScrollView
            style={{ flex: 1 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {body}
          </ScrollView>
        ) : (
          <View style={{ flex: 1 }}>{body}</View>
        )}
        <ErrorText>{error}</ErrorText>
        <View style={{ marginTop: error ? s(10) : 0 }}>
          <PrimaryButton
            label={busy ? 'Saving…' : button}
            onPress={onNext}
            disabled={disabled || busy}
          />
        </View>
        {secondary && onSecondary ? (
          <View style={{ alignItems: 'center', marginTop: s(8) }}>
            <TextButton label={secondary} onPress={onSecondary} disabled={busy} />
          </View>
        ) : null}
      </View>
    </ScreenBackground>
  );
}

/** Settings page frame: back button, title, scrolling content, optional bottom button. */
export function SettingsFrame({
  title,
  children,
  button,
  onButton,
  busy,
  error,
}: {
  title: string;
  children: React.ReactNode;
  button?: string;
  onButton?: () => void;
  busy?: boolean;
  error?: string | null;
}) {
  const s = useKitScale();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <ScreenBackground blobs={false}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: insets.top + s(20),
          paddingBottom: insets.bottom + s(32),
          paddingHorizontal: s(24),
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(14) }}>
          <BackButton
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/my-profile'))}
          />
          <KitText
            accessibilityRole="header"
            style={{
              fontFamily: fonts.bold,
              fontSize: s(24),
              lineHeight: s(32),
              color: colors.white,
            }}
          >
            {title}
          </KitText>
        </View>
        {children}
        {button && onButton ? (
          <View style={{ marginTop: s(28) }}>
            <ErrorText>{error}</ErrorText>
            <View style={{ marginTop: error ? s(10) : 0 }}>
              <PrimaryButton label={busy ? 'Saving…' : button} onPress={onButton} disabled={busy} />
            </View>
          </View>
        ) : null}
      </ScrollView>
    </ScreenBackground>
  );
}

/** Section heading in the kit's profile style (Poppins SemiBold 18). */
export function Label({ children, top = 24 }: { children: string; top?: number }) {
  const s = useKitScale();
  return (
    <KitText
      accessibilityRole="header"
      style={{
        marginTop: s(top),
        marginBottom: s(10),
        fontFamily: fonts.semiBold,
        fontSize: s(18),
        lineHeight: s(27),
        color: colors.heading,
      }}
    >
      {children}
    </KitText>
  );
}

/** Full-width choice row with a radio dot (single choice). */
export function Option({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
}) {
  const s = useKitScale();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: !!selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        height: s(58),
        borderRadius: s(18),
        borderWidth: 2,
        borderColor: selected ? colors.violet : colors.border,
        backgroundColor: selected ? `${colors.violet}33` : colors.surface,
        paddingHorizontal: s(20),
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <KitText style={{ fontFamily: fonts.regular, fontSize: s(16), color: colors.white }}>
        {label}
      </KitText>
      <View
        style={{
          width: s(22),
          height: s(22),
          borderRadius: s(11),
          borderWidth: 2,
          borderColor: selected ? colors.violet : colors.muted,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {selected ? (
          <View
            style={{
              width: s(10),
              height: s(10),
              borderRadius: s(5),
              backgroundColor: colors.violet,
            }}
          />
        ) : null}
      </View>
    </Pressable>
  );
}

const checkSvg =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="m5 12.5 4.5 4.5L19 7.5" stroke="#F7F4FF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** List row with a leading flag and a checkbox (multiple choice). */
export function CheckRow({
  label,
  lead,
  checked,
  onPress,
}: {
  label: string;
  lead?: string;
  checked?: boolean;
  onPress: () => void;
}) {
  const s = useKitScale();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!checked }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        height: s(52),
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: s(12),
        borderRadius: s(14),
        backgroundColor: checked
          ? `${colors.violet}33`
          : pressed
            ? `${colors.white}0D`
            : 'transparent',
      })}
    >
      {lead ? <KitText style={{ fontSize: s(20), width: s(36) }}>{lead}</KitText> : null}
      <KitText
        style={{ flex: 1, fontFamily: fonts.medium, fontSize: s(15), color: colors.white }}
        numberOfLines={1}
      >
        {label}
      </KitText>
      <View
        style={{
          width: s(22),
          height: s(22),
          borderRadius: s(6),
          borderWidth: 2,
          borderColor: checked ? colors.violet : colors.muted,
          backgroundColor: checked ? colors.violet : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {checked ? (
          <View>
            <SvgXml xml={checkSvg} width={s(14)} height={s(14)} />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Rounded search box. */
export function SearchField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  const s = useKitScale();
  return (
    <View
      style={{
        height: s(50),
        borderRadius: s(16),
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        justifyContent: 'center',
        paddingHorizontal: s(16),
      }}
    >
      <TextInput
        accessibilityLabel={placeholder}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        autoCorrect={false}
        style={
          {
            fontFamily: fonts.regular,
            fontSize: s(14),
            color: colors.white,
            outlineStyle: 'none',
          } as object
        }
      />
    </View>
  );
}

/** Small muted note under a field ("2 picked", "You're 25"). */
export function Hint({ children }: { children: string }) {
  const s = useKitScale();
  return (
    <KitText
      style={{
        marginTop: s(16),
        fontFamily: fonts.regular,
        fontSize: s(14),
        lineHeight: s(21),
        color: colors.muted,
      }}
    >
      {children}
    </KitText>
  );
}
