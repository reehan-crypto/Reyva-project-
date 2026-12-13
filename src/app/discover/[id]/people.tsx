import { useLocalSearchParams } from 'expo-router';

import { PeopleScreen } from '@/features/discover';
import { ProfileGate } from '@/features/setup';

export default function People() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProfileGate>{(me) => <PeopleScreen id={id} myUid={me.uid} />}</ProfileGate>;
}
