import { useLocalSearchParams } from 'expo-router';

import { CategoryScreen, type CategoryId } from '@/features/discover';
import { ProfileGate } from '@/features/setup';

export default function Category() {
  const { id } = useLocalSearchParams<{ id: CategoryId }>();
  return <ProfileGate>{() => <CategoryScreen id={id} />}</ProfileGate>;
}
