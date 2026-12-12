import { Redirect } from 'expo-router';

import { ScreenBackground } from '@/components/kit';
import { useAuth } from '@/features/auth';
import { type UserProfile, useProfile } from '@/features/data';

/**
 * Wraps every screen of the main app: signed-out people go to sign-in, and anyone who hasn't
 * finished profile setup goes to setup (mandatory onboarding, Reehan 2026-12-12).
 */
export function ProfileGate({ children }: { children: (profile: UserProfile) => React.ReactNode }) {
  const { user, loading } = useAuth();
  const { profile, loading: profileLoading } = useProfile();
  if (loading) return null;
  if (!user) return <Redirect href="/sign-in" />;
  if (profileLoading) return <ScreenBackground blobs={false} />;
  if (!profile?.setupComplete) return <Redirect href="/setup" />;
  return <>{children(profile)}</>;
}
