import { Stack } from 'expo-router';

import { SetupProvider } from '@/features/setup';
import { colors } from '@/theme';

export default function SetupLayout() {
  return (
    <SetupProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: colors.night },
        }}
      />
    </SetupProvider>
  );
}
