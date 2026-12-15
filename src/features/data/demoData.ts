// Sample people for the demo backend (web preview and builds without Firebase). Photos are the
// kit's own pictures, so one sample person's photos show different people.
import { untilFor } from './quickMeet';
import type { CoarseLocation, QuickMeetPlan, QuickMeetWhen, UserProfile } from './types';

const kit = {
  tanisha: require('../../../assets/kit/profile-photo-1.jpg'),
  p1: require('../../../assets/kit/signin-photo-1.jpg'),
  p2: require('../../../assets/kit/signin-photo-2.jpg'),
  p3: require('../../../assets/kit/signin-photo-3.jpg'),
  p4: require('../../../assets/kit/signin-photo-4.jpg'),
  p5: require('../../../assets/kit/signin-photo-5.jpg'),
  p6: require('../../../assets/kit/signin-photo-6.jpg'),
  p7: require('../../../assets/kit/signin-photo-7.jpg'),
  p8: require('../../../assets/kit/signin-photo-8.jpg'),
};

/** The demo user lives in Malé. */
export const DEMO_HOME: CoarseLocation = { lat: 4.1755, lng: 73.5093, place: 'Malé' };

/** A point `km` north-east of the demo user's home (demo data only). */
function near(km: number, place: string): CoarseLocation {
  const d = km / 111.2 / Math.SQRT2;
  return {
    lat: DEMO_HOME.lat + d,
    lng: DEMO_HOME.lng + d / Math.cos((DEMO_HOME.lat * Math.PI) / 180),
    place,
  };
}

const base: Pick<
  UserProfile,
  | 'showMe'
  | 'ageMin'
  | 'ageMax'
  | 'maxDistanceKm'
  | 'nationalityPref'
  | 'setupComplete'
  | 'lookingFor'
> = {
  // Preview sample people are open to everyone, so whoever tries the preview (any gender,
  // Show me choice or age) has people to see. The two-way rules still apply to their choices.
  showMe: 'everyone',
  ageMin: 18,
  ageMax: 99,
  maxDistanceKm: 200,
  nationalityPref: { mode: 'all' },
  setupComplete: true,
  lookingFor: ['Long-term Relationship', 'Kindness'],
};

export const DEMO_PEOPLE: UserProfile[] = [
  {
    ...base,
    // The kit's own profile, word for word ("Delhi, 11km").
    uid: 'tanisha',
    verified: true,
    name: 'Tanisha Agrawal',
    age: 24,
    gender: 'woman',
    nationalities: ['IN'],
    languages: ['en', 'gu'],
    photos: [kit.tanisha, kit.p1, kit.p7],
    bio: 'Lover of cold coffee, deep convos, and spontaneous weekend trips, If you can beat me at Uno, you win my heart',
    bioTags: ['coffee', 'cats', 'R&B'],
    interests: ['coffee', 'Dogs', 'Cats', 'Cafe hopping', 'Arts & Crafts', 'R&B', 'Traveling'],
    aboutMe: ['height 162 cm', 'In college', 'No smoking', 'Woman', 'No Drinking'],
    lookingFor: ['Long-term Relationship', 'Loyalty', 'Kindness', 'Emotional Intelligence'],
    location: near(11, 'Delhi'),
  },
  {
    ...base,
    uid: 'aisha',
    verified: true,
    name: 'Aisha Naseem',
    age: 23,
    gender: 'woman',
    nationalities: ['MV'],
    languages: ['dv', 'en'],
    photos: [kit.p2, kit.p6, kit.p3],
    bio: 'Sunsets on the beach, snorkelling on weekends and too many cups of tea. Looking for someone who laughs easily.',
    bioTags: ['beach', 'tea', 'snorkelling'],
    interests: ['Snorkelling', 'coffee', 'Photography', 'Traveling', 'Cooking'],
    aboutMe: ['height 158 cm', 'Working', 'No smoking', 'Woman'],
    location: near(3, 'Hulhumalé'),
  },
  {
    ...base,
    uid: 'mariyam',
    name: 'Mariyam Shifa',
    age: 31,
    gender: 'woman',
    nationalities: ['MV'],
    languages: ['dv', 'en', 'ar'],
    photos: [kit.p3, kit.p8],
    bio: 'Nurse, night owl and weekend fisher. Best mas huni in town, ask anyone.',
    bioTags: ['fishing', 'cooking', 'movies'],
    interests: ['Cooking', 'Movies', 'Beach', 'Reading'],
    aboutMe: ['height 160 cm', 'Working', 'No smoking', 'Woman'],
    location: near(2, 'Villimalé'),
  },
  {
    ...base,
    uid: 'hawwa',
    name: 'Hawwa Liusha',
    age: 22,
    gender: 'woman',
    nationalities: ['MV'],
    languages: ['dv'],
    photos: [kit.p6, kit.p1],
    bio: 'Marine biology student. I will talk about turtles for hours.',
    bioTags: ['turtles', 'diving', 'books'],
    interests: ['Snorkelling', 'Reading', 'Hiking', 'Cats'],
    aboutMe: ['height 155 cm', 'In college', 'Woman'],
    location: near(5, 'Hulhumalé'),
  },
  {
    ...base,
    uid: 'fathimath',
    name: 'Fathimath Raya',
    age: 34,
    gender: 'woman',
    nationalities: ['MV', 'LK'],
    languages: ['dv', 'en', 'si'],
    photos: [kit.p8, kit.p4],
    bio: 'Half Malé, half Colombo. Architect who still sketches on napkins.',
    bioTags: ['design', 'coffee', 'travel'],
    interests: ['Arts & Crafts', 'coffee', 'Traveling', 'Photography'],
    aboutMe: ['height 164 cm', 'Working', 'No smoking', 'Woman'],
    location: near(1, 'Malé'),
  },
  {
    ...base,
    uid: 'nusrat',
    name: 'Nusrat Jahan',
    age: 25,
    gender: 'woman',
    nationalities: ['BD'],
    languages: ['bn', 'en'],
    photos: [kit.p7, kit.p2],
    bio: 'Teacher by day, singer by night. Will make you try every kind of pitha.',
    bioTags: ['music', 'teaching', 'food'],
    interests: ['Dancing', 'Cooking', 'R&B', 'Movies'],
    aboutMe: ['height 157 cm', 'Working', 'No smoking', 'Woman'],
    location: near(4, 'Hulhumalé'),
  },
  {
    ...base,
    uid: 'sita',
    name: 'Sita Gurung',
    age: 38,
    gender: 'woman',
    nationalities: ['NP'],
    languages: ['ne', 'en', 'hi'],
    photos: [kit.p4, kit.p6],
    bio: 'From the mountains to the ocean. Resort chef, hiker, momo expert.',
    bioTags: ['hiking', 'cooking', 'momo'],
    interests: ['Hiking', 'Cooking', 'Traveling', 'Fitness'],
    aboutMe: ['height 159 cm', 'Working', 'Woman', 'No Drinking'],
    location: near(27, 'Maafushi'),
  },
  {
    ...base,
    uid: 'putri',
    name: 'Putri Lestari',
    age: 28,
    gender: 'woman',
    nationalities: ['ID'],
    languages: ['id', 'en', 'ms'],
    photos: [kit.p1, kit.p3],
    bio: 'Dive instructor from Bali. Sunrise swims and late-night nasi goreng.',
    bioTags: ['diving', 'yoga', 'sunrise'],
    interests: ['Snorkelling', 'Fitness', 'Beach', 'Photography'],
    aboutMe: ['height 156 cm', 'Working', 'No smoking', 'Woman'],
    location: near(9, 'Thulusdhoo'),
  },
  {
    ...base,
    uid: 'riya',
    name: 'Riya Sharma',
    age: 33,
    gender: 'woman',
    nationalities: ['IN'],
    languages: ['hi', 'en', 'mr'],
    photos: [kit.p5, kit.p8, kit.p1],
    bio: 'Designer by day, dancer by night. Ask me about my playlist and I will send you three hours of R&B.',
    bioTags: ['dance', 'design', 'R&B'],
    interests: ['Dancing', 'R&B', 'Arts & Crafts', 'Cafe hopping'],
    aboutMe: ['height 165 cm', 'Working', 'Woman', 'No Drinking'],
    location: near(6, 'Hulhumalé'),
  },
  {
    ...base,
    uid: 'sara',
    name: 'Sara Perera',
    age: 25,
    gender: 'woman',
    nationalities: ['LK'],
    languages: ['si', 'en', 'ta'],
    photos: [kit.p7, kit.p3, kit.p6],
    bio: 'Bookshop wanderer and weekend hiker. I make a great curry and an even better playlist.',
    bioTags: ['books', 'hiking', 'cats'],
    interests: ['Reading', 'Cats', 'Hiking', 'Traveling', 'Cooking'],
    aboutMe: ['height 160 cm', 'In college', 'No smoking', 'Woman'],
    location: near(3, 'Malé'),
  },
  {
    ...base,
    uid: 'angel',
    name: 'Angel Reyes',
    age: 41,
    gender: 'woman',
    nationalities: ['PH'],
    languages: ['tl', 'en'],
    photos: [kit.p2, kit.p5],
    bio: 'Hospital pharmacist, karaoke champion, basketball on Sundays.',
    bioTags: ['karaoke', 'basketball', 'movies'],
    interests: ['Movies', 'Football', 'Dancing', 'Cooking'],
    aboutMe: ['height 154 cm', 'Working', 'No smoking', 'Woman'],
    location: near(2, 'Malé'),
  },
  {
    ...base,
    uid: 'nurul',
    name: 'Nurul Aina',
    age: 30,
    gender: 'woman',
    nationalities: ['MY'],
    languages: ['ms', 'en'],
    photos: [kit.p5, kit.p7],
    bio: 'Resort marketing, amateur baker, always planning the next trip.',
    bioTags: ['baking', 'travel', 'cats'],
    interests: ['Cooking', 'Traveling', 'Cats', 'Cafe hopping'],
    aboutMe: ['height 158 cm', 'Working', 'Woman'],
    // Only open to some nationalities: shows the two-way filter in the preview.
    nationalityPref: { mode: 'only', nationalities: ['MY', 'ID', 'MV'] },
    location: near(8, 'Hulhumalé'),
  },
  {
    ...base,
    uid: 'ibrahim',
    verified: true,
    name: 'Ibrahim Shareef',
    age: 30,
    gender: 'man',
    nationalities: ['MV'],
    languages: ['dv', 'en'],
    photos: [kit.p6],
    bio: 'Dive instructor by day, guitarist by night. Ask me about manta season.',
    bioTags: ['diving', 'music', 'travel'],
    interests: ['Snorkelling', 'Music', 'Traveling', 'Football'],
    aboutMe: ['height 178 cm', 'Working', 'No smoking', 'Man'],
    location: near(5, 'Hulhumalé'),
  },
];

/** People who already liked every demo user, so liking them back makes a match in the preview. */
export const DEMO_LIKES_YOU = new Set(['aisha', 'sara', 'putri', 'tanisha', 'ibrahim']);

/** Notes some of them sent with their like (Like with a note). */
export const DEMO_NOTES: Record<string, string> = {
  ibrahim: 'Your beach photo is amazing. Is that Hulhumalé? I know a quiet café nearby.',
  aisha: 'Your bio made me laugh. Coffee this week?',
};

/** Sample people in Quick Meet, so the preview's Quick Meet has people in each plan. */
const DEMO_QUICK_MEET: [string, QuickMeetPlan, QuickMeetWhen][] = [
  ['aisha', 'coffee', 'tonight'],
  ['ibrahim', 'coffee', 'tonight'],
  ['riya', 'coffee', 'today'],
  ['mariyam', 'dinner', 'weekend'],
  ['putri', 'dinner', 'tonight'],
  ['hawwa', 'quick', 'today'],
  ['sita', 'quick', 'today'],
  ['sara', 'casual', 'tonight'],
  ['nusrat', 'casual', 'weekend'],
  ['angel', 'casual', 'tonight'],
];
for (const [uid, plan, when] of DEMO_QUICK_MEET) {
  const p = DEMO_PEOPLE.find((x) => x.uid === uid);
  if (p) p.quickMeet = { plan, when, until: untilFor(when, Date.now()), verifiedOnly: false };
}
