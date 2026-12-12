import { Redirect, Stack } from 'expo-router';

// Development-only previews of the kit components, laid out at the kit's own
// coordinates so they can be compared with the kit images. Not reachable in release builds.
export default function DevLayout() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
