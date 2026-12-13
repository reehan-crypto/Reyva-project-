import { CancelScreen } from '@/features/billing';
import { ProfileGate } from '@/features/setup';

export default function Cancel() {
  return <ProfileGate>{(me) => <CancelScreen me={me} />}</ProfileGate>;
}
