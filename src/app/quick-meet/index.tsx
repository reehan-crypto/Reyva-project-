import { QuickMeetScreen } from '@/features/quickmeet/QuickMeetScreen';
import { ProfileGate } from '@/features/setup';

export default function QuickMeet() {
  return <ProfileGate>{(me) => <QuickMeetScreen me={me} />}</ProfileGate>;
}
