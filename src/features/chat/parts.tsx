// Shared parts of the match and chat screens, from the approved Phase 2 mockups.
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GradientView, KitText, ScreenBackground, TabBar, type TabKey } from '@/components/kit';
import type { PhotoSource } from '@/features/data';
import { fonts, gradients, themed, useColors, useKitScale } from '@/theme';

export const photoSource = (p: PhotoSource | undefined) =>
  p === undefined ? undefined : typeof p === 'string' ? { uri: p } : p;

const TAB_ROUTES = {
  home: '/home',
  matches: '/matches',
  chat: '/chat',
  profile: '/my-profile',
} as const;

/** Bottom tab bar navigation (Explore stays inactive in Phase 2). */
export function useTabNav() {
  const router = useRouter();
  return (tab: TabKey) => {
    if (tab !== 'explore') router.replace(TAB_ROUTES[tab]);
  };
}

/** Round photo; with `ring`, the brand gradient ring of a new match. */
export function Avatar({
  photo,
  size,
  ring,
  label,
}: {
  photo: PhotoSource | undefined;
  size: number;
  ring?: boolean;
  label?: string;
}) {
  const colors = useColors();
  const s = useKitScale();
  const inner = (
    <Image
      source={photoSource(photo)}
      accessibilityLabel={label}
      contentFit="cover"
      style={{
        width: s(size),
        height: s(size),
        borderRadius: s(size / 2),
        borderWidth: ring ? s(2) : 0,
        borderColor: colors.night,
        backgroundColor: colors.surface,
      }}
    />
  );
  if (!ring) return inner;
  return (
    <GradientView
      gradient={gradients.tagline}
      style={{ padding: s(2.5), borderRadius: s(size / 2 + 3) }}
    >
      {inner}
    </GradientView>
  );
}

/** Tab screen: heading and content above the kit's tab bar. */
export function TabScreen({
  tab,
  title,
  children,
}: {
  tab: TabKey;
  title: string;
  children: React.ReactNode;
}) {
  const t = useText();
  const s = useKitScale();
  const insets = useSafeAreaInsets();
  const onTab = useTabNav();
  return (
    <ScreenBackground blobs={false}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + s(24),
          paddingBottom: s(73) + insets.bottom + s(24),
          paddingHorizontal: s(20),
        }}
      >
        <KitText
          accessibilityRole="header"
          style={[t.title, { fontSize: s(28), lineHeight: s(38) }]}
        >
          {title}
        </KitText>
        {children}
      </ScrollView>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
        <TabBar active={tab} onPress={onTab} />
      </View>
    </ScreenBackground>
  );
}

/** Centered note when a list is empty. */
export function EmptyNote({ title, text }: { title: string; text: string }) {
  const t = useText();
  const colors = useColors();
  const s = useKitScale();
  return (
    <View style={{ alignItems: 'center', marginTop: s(80), paddingHorizontal: s(20), gap: s(8) }}>
      <KitText
        style={{
          fontFamily: fonts.semiBold,
          fontSize: s(18),
          lineHeight: s(27),
          color: colors.heading,
          textAlign: 'center',
        }}
      >
        {title}
      </KitText>
      <KitText style={[t.sub, { fontSize: s(14), lineHeight: s(21), textAlign: 'center' }]}>
        {text}
      </KitText>
    </View>
  );
}

/** Asks before something that can't be undone (native alert; the web preview's confirm). */
export function confirmAction(title: string, message: string, action: string, onYes: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onYes();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: action, style: 'destructive', onPress: onYes },
  ]);
}

export const useText = themed((colors) =>
  StyleSheet.create({
    title: { fontFamily: fonts.bold, color: colors.white },
    sub: { fontFamily: fonts.regular, color: colors.muted },
    body: { fontFamily: fonts.regular, color: colors.white },
  }),
);
