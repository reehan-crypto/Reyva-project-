import { ProfilePreview } from '@/features/profile';
import { ProfileGate } from '@/features/setup';

export default function Preview() {
  return <ProfileGate>{(me) => <ProfilePreview me={me} />}</ProfileGate>;
}
