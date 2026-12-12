import { useLocalSearchParams } from 'expo-router';

import { MatchScreen } from '@/features/chat';
import { ProfileGate } from '@/features/setup';

export default function ItsAMatch() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProfileGate>{(me) => <MatchScreen me={me} matchId={id} />}</ProfileGate>;
}
