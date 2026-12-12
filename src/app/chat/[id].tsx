import { useLocalSearchParams } from 'expo-router';

import { ConversationScreen } from '@/features/chat';
import { ProfileGate } from '@/features/setup';

export default function Conversation() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProfileGate>{(me) => <ConversationScreen key={id} me={me} matchId={id} />}</ProfileGate>;
}
