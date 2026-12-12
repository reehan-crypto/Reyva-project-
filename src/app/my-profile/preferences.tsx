import { MatchPreferencesScreen } from '@/features/myprofile';
import { ProfileGate } from '@/features/setup';

export default function Preferences() {
  return <ProfileGate>{(me) => <MatchPreferencesScreen me={me} />}</ProfileGate>;
}
