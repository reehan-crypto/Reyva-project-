import type { ImageSource } from 'expo-image';

export type Profile = {
  id: string;
  name: string;
  age: number;
  place: string;
  distanceKm: number;
  photos: (number | ImageSource)[];
  bio: string;
  bioTags: string[];
  /** Interests; the ones shared with the viewer are highlighted. */
  interests: { label: string; shared?: boolean }[];
  aboutMe: string[];
  lookingFor: string[];
  languages: string[];
};

// Sample profiles for the preview until real profiles come from the backend (phase 2).
// Photos are the kit's own pictures, so the photos within one sample profile are of
// different people.
const kit = {
  tanisha: require('../../../assets/kit/profile-photo-1.jpg'),
  p1: require('../../../assets/kit/signin-photo-1.jpg'),
  p2: require('../../../assets/kit/signin-photo-2.jpg'),
  p3: require('../../../assets/kit/signin-photo-3.jpg'),
  p4: require('../../../assets/kit/signin-photo-4.jpg'),
  p6: require('../../../assets/kit/signin-photo-6.jpg'),
  p7: require('../../../assets/kit/signin-photo-7.jpg'),
  p8: require('../../../assets/kit/signin-photo-8.jpg'),
};

export const SAMPLE_PROFILES: Profile[] = [
  {
    // The kit's own profile, word for word.
    id: 'tanisha',
    name: 'Tanisha Agrawal',
    age: 24,
    place: 'Delhi',
    distanceKm: 11,
    photos: [kit.tanisha, kit.p1, kit.p7],
    bio: 'Lover of cold coffee, deep convos, and spontaneous weekend trips, If you can beat me at Uno, you win my heart',
    bioTags: ['coffee', 'cats', 'R&B'],
    interests: [
      { label: 'coffee', shared: true },
      { label: 'Dogs' },
      { label: 'Cats', shared: true },
      { label: 'Cafe hopping' },
      { label: 'Arts & Crafts' },
      { label: 'R&B', shared: true },
      { label: 'Traveling' },
    ],
    aboutMe: ['height 162 cm', 'In college', 'No smoking', 'Woman', 'No Drinking'],
    lookingFor: ['Long-term Relationship', 'Loyalty', 'Kindness', 'Emotional Intelligence'],
    languages: ['English', 'Gujarati'],
  },
  {
    id: 'aisha',
    name: 'Aisha Naseem',
    age: 23,
    place: 'Malé',
    distanceKm: 3,
    photos: [kit.p2, kit.p6, kit.p3],
    bio: 'Sunsets on the beach, snorkelling on weekends and too many cups of tea. Looking for someone who laughs easily.',
    bioTags: ['beach', 'tea', 'snorkelling'],
    interests: [
      { label: 'Snorkelling' },
      { label: 'coffee', shared: true },
      { label: 'Photography' },
      { label: 'Traveling', shared: true },
      { label: 'Cooking' },
    ],
    aboutMe: ['height 158 cm', 'Working', 'No smoking', 'Woman'],
    lookingFor: ['Long-term Relationship', 'Honesty', 'Kindness'],
    languages: ['English', 'Dhivehi'],
  },
  {
    id: 'riya',
    name: 'Riya Sharma',
    age: 26,
    place: 'Mumbai',
    distanceKm: 8,
    photos: [kit.p4, kit.p8, kit.p1],
    bio: 'Designer by day, dancer by night. Ask me about my playlist and I will send you three hours of R&B.',
    bioTags: ['dance', 'design', 'R&B'],
    interests: [
      { label: 'Dancing' },
      { label: 'R&B', shared: true },
      { label: 'Arts & Crafts' },
      { label: 'Cafe hopping', shared: true },
    ],
    aboutMe: ['height 165 cm', 'Working', 'Woman', 'No Drinking'],
    lookingFor: ['Long-term Relationship', 'Loyalty', 'Humour'],
    languages: ['English', 'Hindi', 'Marathi'],
  },
  {
    id: 'sara',
    name: 'Sara Perera',
    age: 25,
    place: 'Colombo',
    distanceKm: 12,
    photos: [kit.p7, kit.p3, kit.p6],
    bio: 'Bookshop wanderer and weekend hiker. I make a great curry and an even better playlist.',
    bioTags: ['books', 'hiking', 'cats'],
    interests: [
      { label: 'Reading' },
      { label: 'Cats', shared: true },
      { label: 'Hiking' },
      { label: 'Traveling', shared: true },
      { label: 'Cooking' },
    ],
    aboutMe: ['height 160 cm', 'In college', 'No smoking', 'Woman'],
    lookingFor: ['Long-term Relationship', 'Kindness', 'Emotional Intelligence'],
    languages: ['English', 'Sinhala'],
  },
];
