import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider } from '@/features/auth';
import { backend, ProfileProvider } from '@/features/data';
import { PushRegistration } from '@/features/notifications';
import { PendingLikes } from '@/features/profile/PendingLikes';
import { fontFiles, ThemeProvider, useTheme } from '@/theme';

export default function RootLayout() {
  // iOS and Android get Poppins embedded at build time (expo-font config plugin);
  // only web needs to load the files at runtime.
  const [loaded] = useFonts(Platform.OS === 'web' ? fontFiles : {});
  if (!loaded) return null;

  return (
    <ThemeProvider>
      <Screens />
    </ThemeProvider>
  );
}

function Screens() {
  const { colors, scheme } = useTheme();
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.night }}>
      <SafeAreaProvider>
        <AuthProvider>
          <ProfileProvider backend={backend}>
            <StatusBar style={scheme === 'light' ? 'dark' : 'light'} />
            <PushRegistration />
            <PendingLikes />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.night },
              }}
            >
              {/* Splash → sign-in: a soft cross-fade; the sign-in screen runs its own entrance. */}
              <Stack.Screen
                name="sign-in"
                options={{ animation: 'fade', animationDuration: 460 }}
              />
              <Stack.Screen name="home" options={{ animation: 'fade', animationDuration: 460 }} />
              <Stack.Screen name="my-profile" options={{ animation: 'none' }} />
              {/* Tabs switch without a transition, like the kit's tab bar. */}
              <Stack.Screen name="matches" options={{ animation: 'none' }} />
              <Stack.Screen name="chat/index" options={{ animation: 'none' }} />
              <Stack.Screen
                name="match/[id]"
                options={{ animation: 'fade', animationDuration: 460 }}
              />
              <Stack.Screen name="setup" options={{ animation: 'fade' }} />
            </Stack>
          </ProfileProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
