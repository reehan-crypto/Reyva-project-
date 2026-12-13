import { View } from 'react-native';

import { Hint, Label, Option, SettingsFrame } from '@/features/setup';
import { APPEARANCES, useKitScale, useTheme } from '@/theme';

/** My profile → Appearance: Light, Dark or Same as phone. Kept on this phone, applied at once. */
export function AppearanceScreen() {
  const s = useKitScale();
  const { appearance, setAppearance } = useTheme();
  return (
    <SettingsFrame title="Appearance">
      <Label>Theme</Label>
      <View style={{ gap: s(10) }} accessibilityRole="radiogroup">
        {APPEARANCES.map((a) => (
          <Option
            key={a.value}
            label={a.label}
            selected={appearance === a.value}
            onPress={() => setAppearance(a.value)}
          />
        ))}
      </View>
      <Hint>{"Same as phone follows your phone's light or dark setting."}</Hint>
    </SettingsFrame>
  );
}
