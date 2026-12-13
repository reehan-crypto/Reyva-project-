import { ProfileGate } from '@/features/setup';
import { UploadIdScreen } from '@/features/verify';

export default function VerifyUpload() {
  return <ProfileGate>{(me) => <UploadIdScreen me={me} />}</ProfileGate>;
}
