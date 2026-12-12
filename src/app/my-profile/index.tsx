import { useRouter } from 'expo-router';

import { MyProfileScreen } from '@/features/myprofile';
import { ProfileGate } from '@/features/setup';

export default function MyProfile() {
  const router = useRouter();
  return (
    <ProfileGate>
      {(me) => (
        <MyProfileScreen me={me} onTab={(tab) => tab === 'home' && router.replace('/home')} />
      )}
    </ProfileGate>
  );
}
