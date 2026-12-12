import { Image } from 'expo-image';
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { GradientView, KitText, ScreenBackground, SocialButton } from '@/components/kit';
import { colors, fonts, gradients, KIT_HEIGHT, useKitScale } from '@/theme';

import { useAuth } from './AuthProvider';
import { auth } from './service';
import { SignInCancelled } from './types';

// The kit's sign-in screen (Figma "sign in screen"), in kit units (412 × 917).
const PANEL_GAP = KIT_HEIGHT - 753; // panel bottom → screen bottom
const LOGO_WIDTH = 220;
const LOGO_HEIGHT = (LOGO_WIDTH * 278) / 900;
const LOGO_CENTER_Y = (120 + 263) / 2; // the kit's mark + "App name" block
// Kit box is 327 wide; drawn wider so the two kit lines never re-wrap with font metrics.
const TAGLINE = { width: 400, height: 125, fontSize: 48 };

// Rotated photo cards: container top-left in the kit (248.108 × 287.722 boxes),
// card 180 × 243, radius 20, rotated 18.6°. Listed in the kit's paint order.
const CARD = { w: 180, h: 243, boxW: 248.108, boxH: 287.722 };
const PHOTOS = [
  { x: 165.4, y: -29.8, src: require('../../../assets/kit/signin-photo-1.jpg') },
  { x: 83.11, y: 214.72, src: require('../../../assets/kit/signin-photo-2.jpg') },
  { x: 0.81, y: 459.25, src: require('../../../assets/kit/signin-photo-3.jpg') },
  { x: -19.41, y: -92, src: require('../../../assets/kit/signin-photo-4.jpg') },
  { x: 350.22, y: 32.4, src: require('../../../assets/kit/signin-photo-2.jpg') },
  { x: -101.7, y: 152.52, src: require('../../../assets/kit/signin-photo-5.jpg') },
  { x: -184, y: 397.05, src: require('../../../assets/kit/signin-photo-6.jpg') },
  { x: 267.92, y: 276.92, src: require('../../../assets/kit/signin-photo-7.jpg') },
  { x: 185.63, y: 521.45, src: require('../../../assets/kit/signin-photo-8.jpg') },
];

type Provider = 'google' | 'facebook' | 'phone';

export function SignInScreen() {
  const s = useKitScale();
  const router = useRouter();
  const { height } = useWindowDimensions();
  const { termsAccepted } = useAuth();
  const [busy, setBusy] = useState<Provider | null>(null);

  // Screen height in kit units. The bottom block (buttons, legal line) is anchored to the
  // bottom edge, the logo to the top; the tagline sits between them as in the kit.
  const hk = height / s(1);
  const panelBottom = hk - PANEL_GAP;
  const googleTop = panelBottom - (753 - 573);
  const logoBottom = 263;
  const taglineTop = logoBottom + Math.max(0, googleTop - logoBottom - TAGLINE.height) * 0.47;

  const start = async (provider: Provider) => {
    // New users accept the Terms and Privacy Policy before registering.
    if (!termsAccepted) {
      router.push({ pathname: '/consent', params: { next: provider } } as Href);
      return;
    }
    if (provider === 'phone') {
      router.push('/phone');
      return;
    }
    setBusy(provider);
    try {
      if (provider === 'google') await auth.signInWithGoogle();
      else await auth.signInWithFacebook();
      router.replace('/home');
    } catch (e) {
      if (!(e instanceof SignInCancelled)) {
        const msg = e instanceof Error ? e.message : 'Please try again.';
        if (Platform.OS === 'web') console.warn(msg);
        else Alert.alert('Sign-in failed', msg);
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <ScreenBackground blobs={false}>
      {/* Photo panel: 412 wide, rounded bottom corners, 4pt frame on the sides and bottom. */}
      <View
        style={[
          styles.panel,
          {
            height: s(panelBottom),
            borderBottomLeftRadius: s(30),
            borderBottomRightRadius: s(30),
            borderWidth: s(4),
            borderTopWidth: 0,
            boxShadow: `0px ${s(8)}px ${s(24)}px 0px #0000001F`,
          },
        ]}
      >
        <View
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: s(412),
            height: s(582),
            borderRadius: s(22),
            backgroundColor: colors.surface,
          }}
        />
        {PHOTOS.map((p, i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: s(p.x + (CARD.boxW - CARD.w) / 2),
              top: s(p.y + (CARD.boxH - CARD.h) / 2),
              width: s(CARD.w),
              height: s(CARD.h),
              borderRadius: s(20),
              overflow: 'hidden',
              backgroundColor: '#7D7878',
              transform: [{ rotate: '18.6deg' }],
            }}
          >
            <Image source={p.src} contentFit="cover" style={StyleSheet.absoluteFill} />
          </View>
        ))}
        <GradientView
          gradient={gradients.signInPhotoFade}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: s(412),
            height: s(panelBottom + 5),
          }}
        />

        <Image
          source={require('../../../assets/brand/reyva-logo.png')}
          accessibilityLabel="Reyva"
          style={{
            position: 'absolute',
            left: s(206 - LOGO_WIDTH / 2),
            top: s(LOGO_CENTER_Y - LOGO_HEIGHT / 2),
            width: s(LOGO_WIDTH),
            height: s(LOGO_HEIGHT),
          }}
        />
        <KitText
          accessibilityRole="header"
          style={{
            position: 'absolute',
            left: s(206.5 - TAGLINE.width / 2),
            top: s(taglineTop),
            width: s(TAGLINE.width),
            fontFamily: fonts.black,
            fontSize: s(TAGLINE.fontSize),
            lineHeight: s(TAGLINE.fontSize * 1.3),
            letterSpacing: s(2),
            textAlign: 'center',
            color: colors.yellow,
          }}
        >
          {'Swipe Right\nMatch Vibe!'}
        </KitText>

        <View style={{ position: 'absolute', left: s(28), top: s(googleTop), gap: s(20) }}>
          <SocialButton
            provider="google"
            disabled={busy !== null}
            onPress={() => start('google')}
          />
          <SocialButton
            provider="facebook"
            disabled={busy !== null}
            onPress={() => start('facebook')}
          />
        </View>
        {busy && (
          <ActivityIndicator
            color={colors.white}
            style={{ position: 'absolute', alignSelf: 'center', top: s(googleTop - 44) }}
          />
        )}
      </View>

      <View style={{ position: 'absolute', left: s(58.5), bottom: s(KIT_HEIGHT - 781 - 56) }}>
        <SocialButton provider="phone" disabled={busy !== null} onPress={() => start('phone')} />
      </View>

      <KitText
        style={{
          position: 'absolute',
          left: s(206 - 186),
          width: s(372),
          bottom: s(KIT_HEIGHT - 861 - 24),
          fontFamily: fonts.medium,
          fontSize: s(8),
          lineHeight: s(12),
          textAlign: 'center',
          color: colors.legalText,
        }}
      >
        By signing up, you agree to our{' '}
        <KitText
          accessibilityRole="link"
          onPress={() => router.push('/legal/terms')}
          style={styles.link}
        >
          Terms
        </KitText>
        . See how we use your data in our{' '}
        <KitText
          accessibilityRole="link"
          onPress={() => router.push('/legal/privacy')}
          style={styles.link}
        >
          Privacy Policy
        </KitText>
        .{'\n'}We never post to Facebook
      </KitText>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    overflow: 'hidden',
    borderTopWidth: 0,
    borderColor: colors.border,
  },
  link: { textDecorationLine: 'underline' },
});
