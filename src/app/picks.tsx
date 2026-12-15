import { PicksScreen } from '@/features/foryou/PicksScreen';
import { ProfileGate } from '@/features/setup';

export default function Picks() {
  return <ProfileGate>{(me) => <PicksScreen me={me} />}</ProfileGate>;
}
