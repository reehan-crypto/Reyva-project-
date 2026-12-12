import { EditProfileScreen } from '@/features/myprofile';
import { ProfileGate } from '@/features/setup';

export default function Edit() {
  return <ProfileGate>{(me) => <EditProfileScreen me={me} />}</ProfileGate>;
}
