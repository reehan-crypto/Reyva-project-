import { SuggestScreen } from '@/features/discover';
import { ProfileGate } from '@/features/setup';

export default function Suggest() {
  return <ProfileGate>{(me) => <SuggestScreen uid={me.uid} />}</ProfileGate>;
}
