import { useTabNav } from '@/features/chat';
import { ProfileScreen } from '@/features/profile';
import { ProfileGate } from '@/features/setup';

export default function Home() {
  const onTab = useTabNav();
  return <ProfileGate>{(me) => <ProfileScreen me={me} onTab={onTab} />}</ProfileGate>;
}
