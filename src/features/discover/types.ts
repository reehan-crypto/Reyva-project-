import type { PhotoSource } from '@/features/data';

/** Discover categories (Reehan, 2026-12-13). Admins pick one per activity. */
export type CategoryId = 'community' | 'health-fitness' | 'sports' | 'helping-others';

export type Category = { id: CategoryId; label: string; cover: PhotoSource };

/** One cover image: the full size for the details screen, a small one for lists. */
export type ActivityImage = { full: PhotoSource; thumb: PhotoSource };

export type Organiser = { name: string; about?: string; photo?: PhotoSource };

/** An activity as people see it. Only admins create, edit, publish and remove activities. */
export type Activity = {
  id: string;
  title: string;
  description: string;
  category: CategoryId;
  /** Place name, then a short address line. */
  location: { name: string; address?: string };
  /** Start and end, in ms since 1970. */
  startsAt: number;
  endsAt: number;
  /** Last moment to join, in ms. */
  joinBy: number;
  /** Most people who can join, or null for no limit. */
  capacity: number | null;
  organiser: Organiser;
  /** 1 to 3 cover images. */
  images: ActivityImage[];
  featured: boolean;
  /** Live count kept by the server. */
  participantCount: number;
};

/** Someone who joined, as shown in "Who's going" (copied from their profile when they join). */
export type Participant = {
  uid: string;
  name: string;
  age: number;
  photo?: PhotoSource;
  verified?: boolean;
  joinedAt: number;
};

export type Suggestion = {
  title: string;
  description: string;
  category: CategoryId | null;
  whenWhere: string;
};
