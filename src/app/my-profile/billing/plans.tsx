import { PlansScreen } from '@/features/billing';
import { ProfileGate } from '@/features/setup';

export default function Plans() {
  return <ProfileGate>{(me) => <PlansScreen me={me} />}</ProfileGate>;
}
