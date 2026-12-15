import { useLocalSearchParams } from 'expo-router';

import { QUICK_MEET_PLANS, type QuickMeetPlan } from '@/features/data';
import { QuickMeetPersonScreen } from '@/features/quickmeet/PersonScreen';
import { ProfileGate } from '@/features/setup';

export default function QuickMeetPerson() {
  const { uid, plan } = useLocalSearchParams<{ uid: string; plan?: string }>();
  const p = QUICK_MEET_PLANS.includes(plan as QuickMeetPlan) ? (plan as QuickMeetPlan) : undefined;
  return <ProfileGate>{(me) => <QuickMeetPersonScreen me={me} uid={uid} plan={p} />}</ProfileGate>;
}
