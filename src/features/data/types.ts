// Reyva's data model, shared by the Firebase backend, the demo backend and the matching rules.

export type Gender = 'woman' | 'man' | 'nonbinary';
export type ShowMe = 'women' | 'men' | 'everyone';

/** A photo is a download URL (Firebase Storage) or a bundled image (demo profiles). */
export type PhotoSource = string | number;

/** Which nationalities someone wants to be matched with (Reehan, 2026-12-12). */
export type NationalityPreference = { mode: 'all' } | { mode: 'only'; nationalities: string[] };

/** Coarse location: about 1 km precision, never the exact spot. */
export type CoarseLocation = { lat: number; lng: number; place: string };

/** Public profile: `users/{uid}`. The birthday lives in `users/{uid}/private/info`. */
export type UserProfile = {
  uid: string;
  name: string;
  age: number;
  gender: Gender;
  /** ISO 3166-1 alpha-2 codes; empty until added in My profile. */
  nationalities: string[];
  /** ISO 639-1 codes of the languages they want to chat in; empty until added. */
  languages: string[];
  photos: PhotoSource[];
  bio: string;
  /** The three chips in the Bio card. */
  bioTags: string[];
  interests: string[];
  aboutMe: string[];
  lookingFor: string[];
  location: CoarseLocation | null;
  /** Match preferences (editable later in My profile → Match preferences). */
  showMe: ShowMe;
  ageMin: number;
  ageMax: number;
  maxDistanceKm: number;
  nationalityPref: NationalityPreference;
  /** The basics are done (name, birthday, I am, Show me). Everything else can be added later. */
  setupComplete: boolean;
  /** ID checked by the Reyva team (set by the server only; a new first name removes it). */
  verified?: boolean;
  /** Professional plan: shown earlier on Home. Set by the server only. */
  priority?: boolean;
  /** Boost: at the front of decks nearby until then (ms). Set by the server only. */
  boostUntil?: number;
  /** Quick Meet plan, or null when not in Quick Meet. Ends by itself at `until`. */
  quickMeet?: QuickMeet | null;
};

/** Quick Meet (Reehan, 2026-12-14): an extra way to find people up for the same plan soon. */
export type QuickMeetPlan = 'quick' | 'casual' | 'coffee' | 'dinner';
export type QuickMeetWhen = 'today' | 'tonight' | 'weekend';
export type QuickMeet = {
  plan: QuickMeetPlan;
  when: QuickMeetWhen;
  /** When it ends by itself (ms). */
  until: number;
  /** Only people with the verified tick see you in Quick Meet. */
  verifiedOnly: boolean;
};

export type IdType = 'passport' | 'national-id' | 'driving-licence';
export type VerificationStatus = 'pending' | 'approved' | 'rejected' | 'expired';
export type RejectReason =
  'blurry' | 'expired' | 'not-government-id' | 'details-mismatch' | 'face-mismatch' | 'other';

/** `verifications/{uid}`: the person's ID verification request and its outcome. */
export type Verification = {
  status: VerificationStatus;
  idType: IdType;
  submittedAt: number;
  reason?: RejectReason;
};

export type SwipeAction = 'like' | 'pass' | 'star';

/** `swipes/{from}_{to}`; private to `from`. */
export type Swipe = { from: string; to: string; action: SwipeAction } & SwipeExtras;

/** Optional parts of a like: a short note (paid plans) and the Quick Meet plan it came from. */
export type SwipeExtras = { note?: string; quickMeet?: QuickMeetPlan };
export const MAX_NOTE_LENGTH = 140;

/** The newest message of a chat, kept on the match for the Chat list. */
export type LastMessage = { from: string; text: string; at: number };

/**
 * `matches/{a}_{b}` with the two ids sorted; only the match function creates these. The server
 * keeps `lastMessage` and the unread counts; each person may reset their own count and mark the
 * chat seen.
 */
export type Match = {
  id: string;
  users: [string, string];
  createdAt: number;
  lastMessage: LastMessage | null;
  /** Unread messages per person. */
  unread: Record<string, number>;
  /** When each person last opened the chat (for "Seen"). */
  seen: Record<string, number>;
  /** The Quick Meet plan the like came from (chat shows it with safety tips). */
  quickMeet?: QuickMeetPlan;
};

/** `matches/{id}/messages/{messageId}`: only the two matched people read and write. */
export type ChatMessage = { id: string; from: string; text: string; at: number };

/** A profile ready for the card: the person plus how far away they are. */
export type DeckProfile = UserProfile & { distanceKm: number | null; sharesLanguage: boolean };

/** Someone in Quick Meet. `likesYou` is only told to plans that see who likes them. */
export type QuickMeetPerson = DeckProfile & { quickMeet: QuickMeet; likesYou?: boolean };

/**
 * Likes you: people who liked this person and haven't been answered. Plans with See who likes
 * you get the people; others get the count, blurred faces and any notes (notes are for everyone).
 */
export type LikesYou = {
  count: number;
  full: boolean;
  people: { profile?: UserProfile; face?: PhotoSource; note?: string }[];
};

/** Boost (Professional): until when it runs, how many are left this week, who swiped meanwhile. */
export type BoostStatus = { until: number; left: number; seen: number };

export const MIN_AGE = 18;
export const MAX_MESSAGE_LENGTH = 1000;
