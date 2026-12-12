import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { CtaButton, KitText, ScreenBackground } from '@/components/kit';
import { ctaArrowSvg } from '@/components/kit/icons';
import { colors, fonts, useKitScale } from '@/theme';

import { useAuth } from './AuthProvider';
import { LEGAL, type LegalDoc } from './legalText';
import { BackButton, ErrorText, FormScreen } from './parts';
import { auth } from './service';
import { SignInCancelled } from './types';

/** Scrollable in-app Terms & Conditions or Privacy Policy (no browser). */
export function LegalScreen({ doc }: { doc: LegalDoc }) {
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

/** Shown once, before a new user's first sign-in: open either document, then I Agree. */
export function ConsentScreen() {
  const s = useKitScale();
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { acceptTerms } = useAuth();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Accept, then carry on with the sign-in option the user picked.
  const agree = async () => {
    await acceptTerms();
    if (next === 'phone') {
      router.replace('/phone');
      return;
    }
    if (next !== 'google' && next !== 'facebook') {
      router.back();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (next === 'google') await auth.signInWithGoogle();
      else await auth.signInWithFacebook();
      router.dismissAll();
      router.replace('/home');
    } catch (e) {
      if (e instanceof SignInCancelled) router.back();
      else setError(e instanceof Error ? e.message : 'Sign-in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormScreen
      title="Before you start"
      subtitle="Please read and accept our Terms & Conditions and Privacy Policy to create your Reyva account."
      footer={
        <>
          <CtaButton label={busy ? 'Signing in…' : 'I Agree'} disabled={busy} onPress={agree} />
          <KitText
            style={{
              textAlign: 'center',
              fontFamily: fonts.regular,
              fontSize: s(12),
              color: colors.muted,
            }}
          >
            By tapping I Agree, you accept both documents.
          </KitText>
        </>
      }
    >
      <View style={{ gap: s(12) }}>
        <DocRow label="Terms & Conditions" href="/legal/terms" />
        <DocRow label="Privacy Policy" href="/legal/privacy" />
      </View>
      <ErrorText>{error}</ErrorText>
    </FormScreen>
  );
}

function DocRow({ label, href }: { label: string; href: Href }) {
  const s = useKitScale();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push(href)}
      style={({ pressed }) => ({
        height: s(66),
        borderRadius: s(24),
        backgroundColor: colors.surface,
        borderWidth: 2,
        borderColor: colors.border,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: s(20),
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <KitText style={{ flex: 1, fontFamily: fonts.medium, fontSize: s(16), color: colors.white }}>
        {label}
      </KitText>
      <SvgXml xml={ctaArrowSvg} width={s(16)} height={s(14.7279)} />
    </Pressable>
  );
}
