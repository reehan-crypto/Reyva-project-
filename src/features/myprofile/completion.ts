// "Complete your profile" on My profile: what is still missing after the basics. Pure, so it
// is unit tested (completion.test.ts).
import type { UserProfile } from '@/features/data/types';

export type CompletionItem =
  'photos' | 'nationality' | 'languages' | 'interests' | 'bio' | 'location';

/** Where each item is filled in. */
export const COMPLETION_TARGET: Record<CompletionItem, 'edit' | 'preferences' | 'location'> = {
  photos: 'edit',
  nationality: 'edit',
  languages: 'preferences',
  interests: 'edit',
  bio: 'edit',
  location: 'location',
};

const NAMES: Record<CompletionItem, string> = {
  photos: 'photos',
  nationality: 'nationality',
  languages: 'languages',
  interests: 'interests',
  bio: 'bio',
  location: 'location',
};

/** At least this many photos count as done (one is enough to be seen). */
export const GOOD_PHOTOS = 2;

export function completion(p: UserProfile) {
  const done: Record<CompletionItem, boolean> = {
    photos: p.photos.length >= GOOD_PHOTOS,
    nationality: p.nationalities.length > 0,
    languages: p.languages.length > 0,
    interests: p.interests.length > 0,
    bio: p.bio.trim().length > 0,
    location: !!p.location,
  };
  const items = Object.keys(done) as CompletionItem[];
  const missing = items.filter((i) => !done[i]);
  return {
    percent: Math.round(((items.length - missing.length) / items.length) * 100),
    missing,
    /** One line for the card, naming up to three missing things. */
    hint: hintFor(p, missing),
  };
}

function hintFor(p: UserProfile, missing: CompletionItem[]) {
  if (!p.photos.length) return 'Add a photo so people can see you and like you back.';
  const names = missing
    .slice(0, 3)
    .map((i) => (i === 'photos' && p.photos.length ? 'more photos' : NAMES[i]));
  const list =
    names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  return `Add your ${list} to get better matches.`;
}
