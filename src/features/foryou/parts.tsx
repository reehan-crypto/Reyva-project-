// Shared parts of the Frosted glass screens (Picks, Likes you, notes, Boost, Quick Meet), from the
// approved previews of 2026-12-14: see-through cards over soft violet and pink glows.
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Modal, Pressable, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GradientView, KitText, ScreenBackground } from '@/components/kit';
import { BackButton } from '@/features/auth/parts';
import { Glows } from '@/features/billing/glass';
import type { PhotoSource } from '@/features/data';
import { fonts, gradients, useColors, useKitScale, useTheme } from '@/theme';

export const photoSource = (p: PhotoSource | undefined) =>
  p === undefined ? undefined : typeof p === 'string' ? { uri: p } : p;

/** Glass fill and outline for the current theme. */
export function useGlass() {
  const light = useTheme().scheme === 'light';
  return {
    light,
    fill: light ? '#FFFFFFB3' : '#FFFFFF12',
    soft: light ? '#8B2CFF0F' : '#FFFFFF0D',
    line: light ? '#FFFFFF' : '#FFFFFF24',
    divider: light ? '#8B2CFF1A' : '#FFFFFF14',
  };
}

/** A frosted panel (sections, lists, bio). */
export function Glass({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const s = useKitScale();
  const g = useGlass();
  return (
    <View
      style={{
        borderRadius: s(22),
        borderWidth: 1,
        borderColor: g.line,
        backgroundColor: g.fill,
        overflow: 'hidden',
        ...style,
      }}
    >
      {children}
    </View>
  );
}

/** The violet → pink pill button used across these screens. */
export function GradientButton({
  label,
  onPress,
  disabled,
  height = 54,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  height?: number;
}) {
  const s = useKitScale();
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: disabled ? 0.45 : pressed ? 0.88 : 1 })}
    >
      <GradientView
        gradient={gradients.tagline}
        style={{
          height: s(height),
          borderRadius: s(height / 2),
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: `0px ${s(8)}px ${s(28)}px 0px #FF2B9D40`,
        }}
      >
        <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(16), color: colors.offWhite }}>
          {label}
        </KitText>
      </GradientView>
    </Pressable>
  );
}

/** A quieter glass pill button ("Keep browsing", "Stop"). */
export function GlassButton({
  label,
  onPress,
  height = 50,
}: {
  label: string;
  onPress: () => void;
  height?: number;
}) {
  const s = useKitScale();
  const colors = useColors();
  const g = useGlass();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        height: s(height),
        borderRadius: s(height / 2),
        borderWidth: 1,
        borderColor: g.line,
        backgroundColor: g.fill,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(15), color: colors.white }}>
        {label}
      </KitText>
    </Pressable>
  );
}

/** Screen with a back button, a title and optional text on the right, over the glows. */
export function GlassScreen({
  title,
  right,
  icon,
  subtitle,
  big,
  children,
  scroll = true,
  footer,
}: {
  title: string;
  right?: string;
  /** Shown before a big title (Quick Meet category icon). */
  icon?: React.ReactNode;
  subtitle?: string;
  /** Big left-aligned title under the back button, instead of a centred bar title. */
  big?: boolean;
  children: React.ReactNode;
  scroll?: boolean;
  /** Pinned under the content (tab bar or a button). */
  footer?: React.ReactNode;
}) {
  const s = useKitScale();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/home'));
  const head = big ? (
    <View style={{ gap: s(14) }}>
      <BackButton onPress={back} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(12) }}>
        {icon}
        <View style={{ flex: 1 }}>
          <KitText
            accessibilityRole="header"
            style={{
              fontFamily: fonts.bold,
              fontSize: s(30),
              lineHeight: s(40),
              color: colors.white,
            }}
          >
            {title}
          </KitText>
          {subtitle ? (
            <KitText style={{ fontFamily: fonts.regular, fontSize: s(13), color: colors.muted }}>
              {subtitle}
            </KitText>
          ) : null}
        </View>
      </View>
    </View>
  ) : (
    <View style={{ flexDirection: 'row', alignItems: 'center', height: s(44) }}>
      <BackButton onPress={back} />
      <KitText
        accessibilityRole="header"
        style={{
          flex: 1,
          textAlign: 'center',
          fontFamily: fonts.semiBold,
          fontSize: s(18),
          color: colors.white,
        }}
      >
        {title}
      </KitText>
      <KitText
        style={{
          width: s(44),
          textAlign: 'right',
          fontFamily: fonts.regular,
          fontSize: s(13),
          color: colors.muted,
        }}
      >
        {right ?? ''}
      </KitText>
    </View>
  );
  const pad = {
    paddingTop: insets.top + s(16),
    paddingHorizontal: s(20),
    paddingBottom: footer ? s(24) : insets.bottom + s(32),
  };
  return (
    <ScreenBackground blobs={false}>
      <Glows strength={0.7} />
      {scroll ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={pad}>
          {head}
          {children}
        </ScrollView>
      ) : (
        <View style={[pad, { flex: 1 }]}>
          {head}
          {children}
        </View>
      )}
      {footer}
    </ScreenBackground>
  );
}

/** Bottom sheet with a glass top edge, handle and dimmed backdrop (tap outside closes). */
export function Sheet({
  visible,
  onClose,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const s = useKitScale();
  const colors = useColors();
  const g = useGlass();
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable
          accessibilityLabel="Close"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: '#000000A6' }]}
        />
        <View
          style={{
            backgroundColor: g.light ? '#FBF8FF' : '#140E1C',
            borderTopLeftRadius: s(30),
            borderTopRightRadius: s(30),
            borderTopWidth: 1,
            borderColor: g.line,
            paddingHorizontal: s(22),
            paddingTop: s(10),
            paddingBottom: insets.bottom + s(24),
            overflow: 'hidden',
          }}
        >
          <Glows strength={0.5} />
          <View
            style={{
              alignSelf: 'center',
              width: s(40),
              height: s(4),
              borderRadius: s(2),
              backgroundColor: colors.border,
              marginBottom: s(16),
            }}
          />
          {children}
        </View>
      </View>
    </Modal>
  );
}

/** Small round photo. */
export function Face({
  photo,
  size,
  ring,
  blur,
}: {
  photo: PhotoSource | undefined;
  size: number;
  /** Outline colour (overlapping faces). */
  ring?: string;
  blur?: number;
}) {
  const s = useKitScale();
  const colors = useColors();
  return (
    <Image
      source={photoSource(photo)}
      contentFit="cover"
      blurRadius={blur}
      style={{
        width: s(size),
        height: s(size),
        borderRadius: s(size / 2),
        borderWidth: ring ? s(2) : 0,
        borderColor: ring,
        backgroundColor: colors.surface,
      }}
    />
  );
}

/** Overlapping faces ("Likes you" row, Quick Meet tiles). */
export function Faces({
  photos,
  size,
  ring,
  blur,
}: {
  photos: (PhotoSource | undefined)[];
  size: number;
  ring: string;
  blur?: number;
}) {
  const s = useKitScale();
  return (
    <View style={{ flexDirection: 'row' }}>
      {photos.map((p, i) => (
        <View key={i} style={{ marginLeft: i ? -s(size * 0.32) : 0 }}>
          <Face photo={p} size={size} ring={ring} blur={blur} />
        </View>
      ))}
    </View>
  );
}

/** Small outlined label ("Both speak Dhivehi", "Dhivehi"). */
export function Tag({ label, color }: { label: string; color?: string }) {
  const s = useKitScale();
  const colors = useColors();
  const g = useGlass();
  return (
    <View
      style={{
        paddingHorizontal: s(10),
        height: s(26),
        borderRadius: s(13),
        borderWidth: 1,
        borderColor: color ? `${color}66` : g.line,
        backgroundColor: color ? `${color}1F` : g.soft,
        justifyContent: 'center',
      }}
    >
      <KitText
        numberOfLines={1}
        style={{ fontFamily: fonts.medium, fontSize: s(12), color: color ?? colors.white }}
      >
        {label}
      </KitText>
    </View>
  );
}
