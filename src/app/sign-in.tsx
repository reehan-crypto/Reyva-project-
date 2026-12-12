import { Redirect } from 'expo-router';

import { SignInScreen, useAuth } from '@/features/auth';

export default function SignIn() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Redirect href="/home" />;
  return <SignInScreen />;
}
