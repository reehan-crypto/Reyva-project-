import { Stack } from 'expo-router';

import { SetupProvider } from '@/features/setup';
import { useColors } from '@/theme';

export default function SetupLayout() {
  const colors = useColors();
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
