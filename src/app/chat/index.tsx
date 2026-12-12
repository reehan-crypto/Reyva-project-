import { ChatListScreen } from '@/features/chat';
import { ProfileGate } from '@/features/setup';

export default function Chats() {
  return <ProfileGate>{(me) => <ChatListScreen me={me} />}</ProfileGate>;
}
