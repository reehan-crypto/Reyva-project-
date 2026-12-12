// Profile setup answers and rules. No React Native imports, so it is unit tested (draft.test.ts).
import { ageOn } from '../data/matching';
import {
  type CoarseLocation,
  type Gender,
  MIN_AGE,
  type NationalityPreference,
  type PhotoSource,
  type ShowMe,
  type UserProfile,
} from '../data/types';

/** Answers collected during profile setup, saved after every step so setup can resume. */
export type SetupDraft = {
  name: string;
  birthday: { day: string; month: string; year: string };
  gender: Gender | null;
  showMe: ShowMe | null;
  nationalities: string[];
  languages: string[];
  photos: PhotoSource[];
  interests: string[];
  bio: string;
  heightCm: string;
  aboutMe: string[];
  lookingFor: string[];
  nationalityPref: NationalityPreference;
  location: CoarseLocation | null;
};

export const EMPTY_DRAFT: SetupDraft = {
  name: '',
  birthday: { day: '', month: '', year: '' },
  gender: null,
  showMe: null,
  nationalities: [],
  languages: [],
  photos: [],
  interests: [],
  bio: '',
  heightCm: '',
  aboutMe: [],
  lookingFor: [],
  nationalityPref: { mode: 'all' },
  location: null,
};

export const STEPS = [
  'name',
  'birthday',
  'about',
  'nationality',
  'languages',
  'photos',
  'interests',
  'more',
  'meet',
  'location',
] as const;
export type StepKey = (typeof STEPS)[number];

export const MIN_PHOTOS = 2;
export const MAX_PHOTOS = 6;
export const MAX_INTERESTS = 5;

export function parseBirthday(b: SetupDraft['birthday']) {
  const day = Number(b.day);
  const month = Number(b.month);
  const year = Number(b.year);
  if (!Number.isInteger(day) || !Number.isInteger(month) || !Number.isInteger(year)) return null;
  if (b.year.length !== 4 || year < 1900) return null;
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day)
    return null;
  if (date > new Date()) return null;
  return { year, month, day };
}

/** Why a step can't be finished yet, or null when it can. Optional steps always pass. */
export function stepProblem(step: StepKey, d: SetupDraft): string | null {
  switch (step) {
    case 'name':
      return d.name.trim().length >= 1 ? null : 'Enter your first name.';
    case 'birthday': {
      const b = parseBirthday(d.birthday);
      if (!b) return 'Enter a real date.';
      return ageOn(b) >= MIN_AGE ? null : 'You must be 18 or older to use Reyva.';
    }
    case 'about':
      return d.gender && d.showMe ? null : 'Choose both.';
    case 'nationality':
      return d.nationalities.length ? null : 'Pick at least one.';
    case 'languages':
      return d.languages.length ? null : 'Pick at least one.';
    case 'photos':
      return d.photos.length >= MIN_PHOTOS ? null : `Add at least ${MIN_PHOTOS} photos.`;
    case 'interests':
      return d.interests.length ? null : 'Pick at least one.';
    case 'meet':
      return d.nationalityPref.mode === 'all' || d.nationalityPref.nationalities.length
        ? null
        : 'Pick at least one nationality, or choose Open to all.';
    default:
      return null;
  }
}

/** The first step that still needs an answer (the location step once the rest are done). */
export function resumeStep(d: SetupDraft, saved?: StepKey): StepKey {
  const missing = STEPS.find((s) => stepProblem(s, d) !== null);
  if (missing) return saved && STEPS.indexOf(saved) < STEPS.indexOf(missing) ? saved : missing;
  return saved ?? 'location';
}

/** The finished profile, with sensible starting match preferences (changeable later). */
export function toProfile(
  uid: string,
  d: SetupDraft,
): { profile: UserProfile; birthday: { year: number; month: number; day: number } } {
  const birthday = parseBirthday(d.birthday);
  if (!birthday || !d.gender || !d.showMe) throw new Error('Profile setup is not finished.');
  const age = ageOn(birthday);
  const height = Number(d.heightCm);
  const aboutMe = [
    ...(height >= 100 && height <= 250 ? [`height ${Math.round(height)} cm`] : []),
    ...d.aboutMe,
  ];
  return {
    birthday,
    profile: {
      uid,
      name: d.name.trim(),
      age,
      gender: d.gender,
      nationalities: d.nationalities,
      languages: d.languages,
      photos: d.photos,
      bio: d.bio.trim(),
      bioTags: d.interests.slice(0, 3),
      interests: d.interests,
      aboutMe,
      lookingFor: d.lookingFor,
      location: d.location,
      showMe: d.showMe,
      ageMin: Math.max(MIN_AGE, age - 7),
      ageMax: Math.min(99, age + 7),
      maxDistanceKm: 50,
      nationalityPref: d.nationalityPref,
      setupComplete: true,
    },
  };
}
