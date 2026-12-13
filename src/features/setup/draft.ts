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

/**
 * Answers collected during setup, saved after every change so setup can resume. Setup asks only
 * the basics (explore-first onboarding, Reehan 2026-12-13); the rest is added from My profile.
 */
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

/**
 * A birthday field is complete and focus can move on: two digits, or one digit that can't start
 * a two-digit day (4-9) or month (2-9).
 */
export function birthdayPartDone(part: 'day' | 'month' | 'year', v: string) {
  if (part === 'year') return v.length === 4;
  if (v.length >= 2) return true;
  const n = Number(v);
  return v.length === 1 && (part === 'day' ? n >= 4 : n >= 2);
}

/** Why the basics can't be finished yet, or null when they can. */
export function basicsProblem(d: SetupDraft): string | null {
  if (!d.name.trim()) return 'Enter your first name.';
  const b = parseBirthday(d.birthday);
  if (!b) return 'Enter your birthday.';
  if (ageOn(b) < MIN_AGE) return 'You must be 18 or older to use Reyva.';
  if (!d.gender || !d.showMe) return 'Choose who you are and who to show you.';
  return null;
}

/** The birthday message to show while typing (only once a full year is in). */
export function birthdayProblem(d: SetupDraft): string | null {
  if (d.birthday.year.length !== 4) return null;
  const b = parseBirthday(d.birthday);
  if (!b) return 'Enter a real date.';
  return ageOn(b) >= MIN_AGE ? null : 'You must be 18 or older to use Reyva.';
}

/**
 * The profile after the basics, with sensible starting match preferences (changeable later).
 * Photos, nationality, languages and the rest start empty unless the draft has them.
 */
export function toProfile(
  uid: string,
  d: SetupDraft,
): { profile: UserProfile; birthday: { year: number; month: number; day: number } } {
  const birthday = parseBirthday(d.birthday);
  if (!birthday || !d.gender || !d.showMe || basicsProblem(d))
    throw new Error('Profile setup is not finished.');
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
