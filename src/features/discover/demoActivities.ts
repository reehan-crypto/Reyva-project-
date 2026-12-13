import { DEMO_PEOPLE } from '@/features/data/demoData';

import type { Activity, ActivityImage, Participant } from './types';

// Sample activities for the web preview and demo builds. Photos are placeholders from the design
// reference; admins upload the real ones.
const img = (p: number): ActivityImage => ({ full: p, thumb: p });
const a = {
  dance: require('../../../assets/discover/community-dance.jpg'),
  gym: require('../../../assets/discover/gym-crowd.jpg'),
  runner: require('../../../assets/discover/runner.jpg'),
  shoe: require('../../../assets/discover/runner-shoe.jpg'),
  pier: require('../../../assets/discover/pier-sunset.jpg'),
  meditate: require('../../../assets/discover/meditate-sunset.jpg'),
  yoga: require('../../../assets/discover/yoga-beach.jpg'),
  bootcamp: require('../../../assets/discover/bootcamp.jpg'),
  pullups: require('../../../assets/discover/pullups.jpg'),
  beach: require('../../../assets/discover/stones-beach.jpg'),
  plant: require('../../../assets/discover/plant-coins.jpg'),
  food: require('../../../assets/discover/food.jpg'),
};

const DAY = 86_400_000;
const HOUR = 3_600_000;
/** Midnight today (local), so sample dates stay in the future. */
const today = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

export function demoActivities(): Activity[] {
  const t = today();
  const at = (days: number, hour: number, minutes = 0) =>
    t + days * DAY + hour * HOUR + minutes * 60_000;
  return [
    {
      id: 'sunset-yoga',
      title: 'Sunset yoga on the beach',
      description:
        'Unwind with an easy-going yoga flow as the sun goes down. All levels welcome, mats provided. Stay after for fresh coconut water and a chat with the group.',
      category: 'health-fitness',
      location: { name: 'Hulhumalé Beach', address: 'Near the Central Park entrance' },
      startsAt: at(2, 17, 30),
      endsAt: at(2, 18, 45),
      joinBy: at(2, 12),
      capacity: 25,
      organiser: {
        name: 'Reyva Community Team',
        about: 'We bring people together around things they love.',
      },
      images: [img(a.pier), img(a.meditate), img(a.yoga)],
      featured: true,
      participantCount: 17,
    },
    {
      id: 'run-club',
      title: 'Sunday 5K run club',
      description:
        'A friendly 5K along the seafront at your own pace. Pacers for 25, 30 and 35 minutes, then breakfast together. New runners are very welcome.',
      category: 'sports',
      location: { name: 'Malé Seafront', address: 'Meet at the Artificial Beach' },
      startsAt: at(4, 6, 30),
      endsAt: at(4, 8),
      joinBy: at(3, 21),
      capacity: null,
      organiser: { name: 'Malé Runners', about: 'Weekly social runs for every pace.' },
      images: [img(a.runner), img(a.shoe)],
      featured: true,
      participantCount: 42,
    },
    {
      id: 'beach-cleanup',
      title: 'Beach clean-up morning',
      description:
        'Give back to the island. We supply gloves, bags and refreshments; you bring the energy. A great way to meet kind people and keep our beaches beautiful.',
      category: 'helping-others',
      location: { name: 'Villingili Beach', address: 'Ferry terminal side' },
      startsAt: at(6, 8),
      endsAt: at(6, 10, 30),
      joinBy: at(5, 20),
      capacity: 40,
      organiser: {
        name: 'Blue Island Volunteers',
        about: 'Ocean lovers looking after our coastline.',
      },
      images: [img(a.beach)],
      featured: false,
      participantCount: 28,
    },
    {
      id: 'food-night',
      title: 'Food & culture potluck',
      description:
        'Bring a dish from home or from your culture and share the story behind it. Music, games and plenty of food. Perfect for meeting new people.',
      category: 'community',
      location: { name: 'Rasfannu Pavilion', address: 'Malé' },
      startsAt: at(3, 19),
      endsAt: at(3, 22),
      joinBy: at(3, 12),
      capacity: 30,
      organiser: {
        name: 'Reyva Community Team',
        about: 'We bring people together around things they love.',
      },
      images: [img(a.food), img(a.dance)],
      featured: true,
      participantCount: 30,
    },
    {
      id: 'bootcamp',
      title: 'Outdoor bootcamp',
      description:
        'A fun 45-minute circuit with a certified trainer: squats, lunges, sprints and core. Scaled for every fitness level. Bring water and a towel.',
      category: 'health-fitness',
      location: { name: 'Hulhumalé Central Park' },
      startsAt: at(5, 7),
      endsAt: at(5, 7, 45),
      joinBy: at(4, 22),
      capacity: 20,
      organiser: {
        name: 'FitMV Coaches',
        about: 'Certified trainers running free community sessions.',
      },
      images: [img(a.bootcamp), img(a.pullups)],
      featured: false,
      participantCount: 9,
    },
    {
      id: 'dance-night',
      title: 'Community dance night',
      description:
        'Learn a few easy moves, then dance the night away. No experience needed and no partner needed. Good vibes only.',
      category: 'community',
      location: { name: 'Social Center Hall', address: 'Hulhumalé Phase 2' },
      startsAt: at(9, 20),
      endsAt: at(9, 23),
      joinBy: at(9, 12),
      capacity: 80,
      organiser: {
        name: 'Reyva Community Team',
        about: 'We bring people together around things they love.',
      },
      images: [img(a.dance), img(a.gym)],
      featured: false,
      participantCount: 51,
    },
    {
      id: 'futsal',
      title: 'Friday futsal friendlies',
      description:
        'Mixed teams, short games, lots of fun. We split players into teams on the night, so come solo or with friends.',
      category: 'sports',
      location: { name: 'Henveiru Futsal Ground' },
      startsAt: at(8, 20, 30),
      endsAt: at(8, 22, 30),
      joinBy: at(8, 18),
      capacity: 24,
      organiser: { name: 'Malé Futsal Club', about: 'Casual games every week.' },
      images: [img(a.gym)],
      featured: false,
      participantCount: 14,
    },
    {
      id: 'food-drive',
      title: 'Community food drive',
      description:
        'Help us pack and deliver food parcels to families who need them. Two-hour shifts, training on the day. Every pair of hands matters.',
      category: 'helping-others',
      location: { name: 'Maafannu Community Hall' },
      startsAt: at(11, 9),
      endsAt: at(11, 13),
      joinBy: at(10, 20),
      capacity: 30,
      organiser: { name: 'Hands Together MV', about: 'Neighbours helping neighbours.' },
      images: [img(a.plant)],
      featured: false,
      participantCount: 12,
    },
  ];
}

/** Sample people going to each activity (from the demo profiles). */
export function demoParticipants(activity: Activity): Participant[] {
  const n = Math.min(activity.participantCount, DEMO_PEOPLE.length);
  const offset = activity.id.length % DEMO_PEOPLE.length;
  return Array.from({ length: n }, (_, i) => {
    const p = DEMO_PEOPLE[(i + offset) % DEMO_PEOPLE.length];
    return {
      uid: p.uid,
      name: p.name,
      age: p.age,
      photo: p.photos[0],
      verified: p.verified,
      joinedAt: activity.startsAt - (i + 1) * 3_600_000,
    };
  });
}
