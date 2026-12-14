import { LikesScreen } from '@/features/foryou/LikesScreen';
import { ProfileGate } from '@/features/setup';

export default function Likes() {
  return <ProfileGate>{(me) => <LikesScreen me={me} />}</ProfileGate>;
}
