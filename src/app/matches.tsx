import { MatchesScreen } from '@/features/chat';
import { ProfileGate } from '@/features/setup';

export default function Matches() {
  return <ProfileGate>{(me) => <MatchesScreen me={me} />}</ProfileGate>;
}
