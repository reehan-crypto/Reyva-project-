import { View } from 'react-native';

import { SocialButton } from '@/components/kit';
import { useColors, useKitScale } from '@/theme';

export default function SignInParts() {
  const colors = useColors();
  const s = useKitScale();
  return (
    <View style={{ flex: 1, backgroundColor: colors.offWhite }}>
      <View style={{ position: 'absolute', top: s(573), left: s(28), gap: s(20) }}>
        <SocialButton provider="google" />
        <SocialButton provider="facebook" />
      </View>
      <View style={{ position: 'absolute', top: s(781), left: s(59) }}>
        <SocialButton provider="phone" />
      </View>
    </View>
  );
}
