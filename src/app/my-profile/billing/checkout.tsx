import { useLocalSearchParams } from 'expo-router';

import { CheckoutScreen, type PaidPlanId } from '@/features/billing';
import { ProfileGate } from '@/features/setup';

export default function Checkout() {
  const { plan } = useLocalSearchParams<{ plan: PaidPlanId }>();
  return <ProfileGate>{(me) => <CheckoutScreen me={me} planId={plan} />}</ProfileGate>;
}
