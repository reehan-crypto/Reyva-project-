import { useTabNav } from '@/features/chat';
import { MyProfileScreen } from '@/features/myprofile';
import { ProfileGate } from '@/features/setup';

export default function MyProfile() {
  const onTab = useTabNav();
  return <ProfileGate>{(me) => <MyProfileScreen me={me} onTab={onTab} />}</ProfileGate>;
}
