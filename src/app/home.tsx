import { Redirect, useRouter } from 'expo-router';
import { View } from 'react-native';

import { KitText, ScreenBackground } from '@/components/kit';
import { auth, useAuth } from '@/features/auth';
import { backend, useMyProfile } from '@/features/data';
import { ProfileScreen } from '@/features/profile';
import { colors, fonts } from '@/theme';

export default function Home() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { profile, loading: profileLoading } = useMyProfile(backend);
  if (loading) return null;
  if (!user) return <Redirect href="/sign-in" />;
  if (profileLoading) return <ScreenBackground blobs={false} />;
  if (!profile) {
    // Profile setup arrives in milestone 8 and will open here.
    return (
      <ScreenBackground>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
          <KitText style={{ fontFamily: fonts.medium, fontSize: 16, color: colors.muted }}>
            Profile setup is coming next.
          </KitText>
        </View>
      </ScreenBackground>
    );
  }
  return (
    <ProfileScreen
      me={profile}
      onSignOut={async () => {
        await auth.signOut();
        router.replace('/sign-in');
      }}
    />
  );
}
