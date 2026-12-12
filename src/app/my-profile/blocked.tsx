import { BlockedScreen } from '@/features/chat';
import { ProfileGate } from '@/features/setup';

export default function Blocked() {
  return <ProfileGate>{(me) => <BlockedScreen me={me} />}</ProfileGate>;
}
