import { AppearanceScreen } from '@/features/myprofile';
import { ProfileGate } from '@/features/setup';

export default function Appearance() {
  return <ProfileGate>{() => <AppearanceScreen />}</ProfileGate>;
}
