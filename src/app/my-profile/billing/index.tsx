import { BillingScreen } from '@/features/billing';
import { ProfileGate } from '@/features/setup';

export default function Billing() {
  return <ProfileGate>{(me) => <BillingScreen me={me} />}</ProfileGate>;
}
