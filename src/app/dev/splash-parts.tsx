import { View } from 'react-native';

import { CtaButton, ScreenBackground } from '@/components/kit';
import { useKitScale } from '@/theme';

export default function SplashParts() {
  const s = useKitScale();
  return (
    <ScreenBackground>
      <View style={{ position: 'absolute', top: s(773), left: s(86) }}>
        <CtaButton label="Start Matching" />
      </View>
    </ScreenBackground>
  );
}
