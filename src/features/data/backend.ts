import type { NotificationPrefs } from '@/features/notifications/types';

import type {
  BoostStatus,
  ChatMessage,
  LikesYou,
  QuickMeet,
  QuickMeetPerson,
  SwipeExtras,
  DeckProfile,
  IdType,
  Match,
  SwipeAction,
  UserProfile,
  Verification,
} from './types';

export type ReportReason =
  'fake' | 'inappropriate-photos' | 'harassment' | 'scam' | 'underage' | 'other';

/**
 * Everything the app reads and writes. Two implementations: Firebase (phones built with the
 * Firebase config) and the demo backend (web preview and builds before Firebase is set up).
 */
export interface Backend {
  mode: 'demo' | 'firebase';
  /** The person's own profile, or null before profile setup. */
  getProfile(uid: string): Promise<UserProfile | null>;
  /** Creates or updates the person's own profile (and their private birthday). */
  saveProfile(
    profile: UserProfile,
    birthday?: { year: number; month: number; day: number },
  ): Promise<void>;
  /** Uploads a photo from the device and returns its URL. */
  uploadPhoto(uid: string, localUri: string): Promise<string>;
  /** People for Home, in order (see matching.ts). */
  loadDeck(me: UserProfile): Promise<DeckProfile[]>;
  /**
   * Saves a like, pass or super like. A like back turns into a match on the server. A like can
   * carry a note (counted against the plan's notes a day) and the Quick Meet plan it came from.
   */
  swipe(from: string, to: string, action: SwipeAction, extras?: SwipeExtras): Promise<void>;
  /**
   * Rewind (Standard and above): takes back this person's last swipe (to `to`) so the card can
   * come back. Refused on Free, for anything but the newest swipe, and once it made a match.
   */
  rewind(from: string, to: string): Promise<void>;
  /** Likes you: people if the plan sees who likes you, otherwise count, blurred faces, notes. */
  likesYou(me: UserProfile): Promise<LikesYou>;
  /** Everyone in Quick Meet this person can see, people who like them first (server-ordered). */
  quickMeet(me: UserProfile): Promise<QuickMeetPerson[]>;
  /** Joins Quick Meet, changes the plan, or leaves (null). */
  setQuickMeet(me: UserProfile, quickMeet: QuickMeet | null): Promise<void>;
  /** Boost (Professional): starts 30 minutes at the front of decks nearby. */
  startBoost(uid: string): Promise<BoostStatus>;
  boostStatus(uid: string): Promise<BoostStatus>;
  /** Live list of the person's matches (people they hid left out), newest first. */
  onMatches(uid: string, cb: (matches: Match[]) => void): () => void;
  /** Live messages of one chat, oldest first. */
  onMessages(matchId: string, cb: (messages: ChatMessage[]) => void): () => void;
  sendMessage(matchId: string, from: string, text: string): Promise<void>;
  /** Clears the person's unread count and marks the chat seen. */
  markRead(matchId: string, uid: string): Promise<void>;
  /** Ends the match and deletes its chat for both people. */
  unmatch(matchId: string): Promise<void>;
  /** Hides someone from this person only (Home, Matches, Chat). The other person isn't told. */
  hide(from: string, to: string): Promise<void>;
  /** Hides both people from each other for good and ends their match. */
  block(from: string, to: string): Promise<void>;
  unblock(from: string, to: string): Promise<void>;
  /** People this person blocked, newest first. */
  blocked(uid: string): Promise<string[]>;
  /** My profile → Notifications (kept private, with the phone's push token). */
  getNotificationPrefs(uid: string): Promise<NotificationPrefs>;
  saveNotificationPrefs(uid: string, prefs: NotificationPrefs): Promise<void>;
  /** Remembers this phone so the server can send it new-match and message notifications. */
  savePushToken(uid: string, token: string): Promise<void>;
  report(from: string, to: string, reason: ReportReason, details?: string): Promise<void>;
  /** Live ID verification request of this person (null before they ever submit). */
  onVerification(uid: string, cb: (v: Verification | null) => void): () => void;
  /** Uploads the ID photos (front, then back) privately and asks the team to review them. */
  submitVerification(uid: string, idType: IdType, localUris: string[]): Promise<void>;
  /**
   * Removes the person's data before their sign-in account is deleted. Firebase does this on the
   * server when the account is deleted (onUserDeleted), so only the demo backend needs it.
   */
  deleteAccountData?(uid: string): Promise<void>;
  /** Demo only: forget swipes so the preview can be tried again. */
  resetDemo?(uid: string): Promise<void>;
}
