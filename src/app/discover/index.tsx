import { DiscoverScreen } from '@/features/discover';
import { ProfileGate } from '@/features/setup';

export default function Discover() {
  return <ProfileGate>{() => <DiscoverScreen />}</ProfileGate>;
}
