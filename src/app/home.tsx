import { useRouter } from 'expo-router';

import { ProfileScreen } from '@/features/profile';
import { ProfileGate } from '@/features/setup';

export default function Home() {
  const router = useRouter();
  return (
    <ProfileGate>
      {(me) => (
        <ProfileScreen
          me={me}
          onTab={(tab) => tab === 'profile' && router.replace('/my-profile')}
        />
      )}
    </ProfileGate>
  );
}
