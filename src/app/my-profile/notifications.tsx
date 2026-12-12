import { NotificationsScreen } from '@/features/notifications';
import { ProfileGate } from '@/features/setup';

export default function Notifications() {
  return <ProfileGate>{(me) => <NotificationsScreen me={me} />}</ProfileGate>;
}
