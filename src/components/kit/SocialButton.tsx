import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { fonts, useColors, useKitScale } from '@/theme';

import { facebookSvg, phoneCircleSvg, phoneIconSvg } from './icons';
import { KitText } from './KitText';

type Provider = 'google' | 'facebook' | 'phone';

const LABELS: Record<Provider, string> = {
  google: 'Login with Google',
  facebook: 'Login with Facebook',
  phone: 'Login with Phone',
};

/** The three sign-in buttons from the kit's sign-in screen. */
export function SocialButton({
  provider,
  onPress,
  disabled = false,
}: {
  provider: Provider;
  onPress?: () => void;
  disabled?: boolean;
}) {
  const colors = useColors();
  const s = useKitScale();
  const label = LABELS[provider];
  const text = {
    fontFamily: fonts.medium,
    fontSize: s(16),
    lineHeight: s(24),
  };

  if (provider === 'phone') {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        disabled={disabled}
        accessibilityState={{ disabled }}
        style={({ pressed }) => ({
          width: s(295),
          height: s(56),
          borderRadius: s(32),
          backgroundColor: colors.purple,
          opacity: disabled ? 0.6 : pressed ? 0.9 : 1,
        })}
      >
        <SvgXml
          xml={phoneCircleSvg}
          width={s(40)}
          height={s(40)}
          style={{ position: 'absolute', left: s(8), top: s(8) }}
        />
        <SvgXml
          xml={phoneIconSvg}
          width={s(20)}
          height={s(20)}
          style={{ position: 'absolute', left: s(18), top: s(18) }}
        />
        <KitText
          style={[
            text,
            {
              position: 'absolute',
              left: 0,
              width: s(294),
              top: s(16),
              textAlign: 'center',
              color: colors.white,
            },
          ]}
        >
          {label}
        </KitText>
      </Pressable>
    );
  }

  const google = provider === 'google';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        {
          width: s(357),
          height: s(66),
          borderRadius: s(24),
          backgroundColor: google ? colors.offWhite : colors.facebook,
          boxShadow: `${s(4)}px ${s(8)}px ${s(24)}px 0px #00000029`,
          opacity: disabled ? 0.6 : pressed ? 0.9 : 1,
        },
      ]}
    >
      {google ? (
        <>
          {/* Badge export includes its drop shadow: 90 × 90 around a 40 × 40 circle. */}
          <View style={{ position: 'absolute', left: s(-15), top: s(-4) }} pointerEvents="none">
            <Image
              source={require('../../../assets/kit/kit-google-badge.png')}
              style={{ width: s(90), height: s(90) }}
            />
          </View>
          <KitText
            style={[
              text,
              { position: 'absolute', left: s(107), top: s(21), color: colors.googleText },
            ]}
          >
            {label}
          </KitText>
        </>
      ) : (
        <>
          <SvgXml
            xml={facebookSvg}
            width={s(48)}
            height={s(48)}
            style={{ position: 'absolute', left: s(7), top: s(9) }}
          />
          <KitText
            style={[
              text,
              {
                position: 'absolute',
                left: 0,
                width: s(356),
                top: s(21),
                textAlign: 'center',
                color: colors.offWhite,
              },
            ]}
          >
            {label}
          </KitText>
        </>
      )}
    </Pressable>
  );
}
