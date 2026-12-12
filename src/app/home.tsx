import { Redirect, useRouter } from 'expo-router';

import { auth, useAuth } from '@/features/auth';
import { ProfileScreen } from '@/features/profile';

export default function Home() {
  const router = useRouter();
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Redirect href="/sign-in" />;
  return (
    <ProfileScreen
      onSignOut={async () => {
        await auth.signOut();
        router.replace('/sign-in');
      }}
    />
  );
}
