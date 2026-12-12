import { useLocalSearchParams } from 'expo-router';

import { PersonScreen } from '@/features/chat';
import { ProfileGate } from '@/features/setup';

/** A match's profile; `id` is the match id. */
export default function Person() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProfileGate>{(me) => <PersonScreen me={me} matchId={id} />}</ProfileGate>;
}
