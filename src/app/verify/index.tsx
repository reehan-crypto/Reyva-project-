import { ProfileGate } from '@/features/setup';
import { GetVerifiedScreen } from '@/features/verify';

export default function Verify() {
  return <ProfileGate>{() => <GetVerifiedScreen />}</ProfileGate>;
}
