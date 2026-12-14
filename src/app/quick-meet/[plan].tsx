import { Redirect, useLocalSearchParams } from 'expo-router';

import {
  QUICK_MEET_PLANS,
  QUICK_MEET_WHEN,
  type QuickMeetPlan,
  type QuickMeetWhen,
} from '@/features/data';
import { PlanListScreen } from '@/features/quickmeet/PlanListScreen';
import { ProfileGate } from '@/features/setup';

export default function QuickMeetPlanList() {
  const { plan, when } = useLocalSearchParams<{ plan: string; when?: string }>();
  if (!QUICK_MEET_PLANS.includes(plan as QuickMeetPlan)) return <Redirect href="/quick-meet" />;
  const w = QUICK_MEET_WHEN.includes(when as QuickMeetWhen) ? (when as QuickMeetWhen) : undefined;
  return (
    <ProfileGate>
      {(me) => <PlanListScreen me={me} plan={plan as QuickMeetPlan} when={w} />}
    </ProfileGate>
  );
}
