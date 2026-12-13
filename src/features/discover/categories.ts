import type { Category, CategoryId } from './types';

/** Discover categories, in the order shown. Cover photos are sample images for now. */
export const CATEGORIES: Category[] = [
  {
    id: 'community',
    label: 'Community',
    cover: require('../../../assets/discover/community-dance.jpg'),
  },
  {
    id: 'health-fitness',
    label: 'Health & Fitness',
    cover: require('../../../assets/discover/dumbbells.jpg'),
  },
  { id: 'sports', label: 'Sports', cover: require('../../../assets/discover/runner.jpg') },
  {
    id: 'helping-others',
    label: 'Helping Others',
    cover: require('../../../assets/discover/plant-coins.jpg'),
  },
];

export const categoryById = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)!;
