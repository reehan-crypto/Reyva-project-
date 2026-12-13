// Verification wording and checks. No React Native imports, so it is unit tested.
import type { IdType, RejectReason, UserProfile, Verification } from '@/features/data/types';

export const ID_TYPES: { key: IdType; label: string }[] = [
  { key: 'passport', label: 'Passport' },
  { key: 'national-id', label: 'National ID card' },
  { key: 'driving-licence', label: 'Driving licence' },
];

/** Mirrors REASONS in functions/src/verify.ts. */
export const REASON_TEXT: Record<RejectReason, string> = {
  blurry: 'The photo was too blurry to read.',
  expired: 'The ID has expired.',
  'not-government-id': "That isn't a government-issued ID.",
  'details-mismatch': "The name or date of birth doesn't match your profile.",
  'face-mismatch': "The face on the ID doesn't match your photos.",
  other: "We couldn't check your ID.",
};

/** A passport needs its photo page only; cards need front and back. */
export const needsBack = (idType: IdType) => idType !== 'passport';

export function canSubmit(idType: IdType | null, front: string | null, back: string | null) {
  return !!idType && !!front && (!needsBack(idType) || !!back);
}

export type VerifyCardState = 'hidden' | 'invite' | 'pending' | 'rejected' | 'expired';

/** Which card My profile shows. Verification needs a profile photo to compare the ID with. */
export function cardState(me: UserProfile, v: Verification | null): VerifyCardState {
  if (me.verified || !me.photos.length) return 'hidden';
  if (v?.status === 'pending') return 'pending';
  if (v?.status === 'rejected') return 'rejected';
  if (v?.status === 'expired') return 'expired';
  // Never asked, or approved before a change of first name removed the tick.
  return 'invite';
}

/** Saving the profile keeps the tick only if the first name stays the same. */
export function keepsTick(before: UserProfile, name: string) {
  return !!before.verified && name.trim() === before.name;
}
