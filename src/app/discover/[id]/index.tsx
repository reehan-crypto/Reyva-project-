import { useLocalSearchParams } from 'expo-router';

import { ActivityScreen } from '@/features/discover';
import { ProfileGate } from '@/features/setup';

export default function Activity() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProfileGate>{(me) => <ActivityScreen id={id} me={me} />}</ProfileGate>;
}
