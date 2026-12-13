import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  joinState,
  matchesSearch,
  spotsLeft,
  suggestionProblem,
  upcoming,
  whenLine,
} from './rules';
import type { Activity } from './types';

const base: Activity = {
  id: 'a',
  title: 'Sunset yoga',
  description: '',
  category: 'health-fitness',
  location: { name: 'Hulhumalé Beach' },
  startsAt: 1000,
  endsAt: 2000,
  joinBy: 900,
  capacity: 10,
  organiser: { name: 'Reyva Team' },
  images: [],
  featured: false,
  participantCount: 3,
};

test('join state: open, joined, full, closed, ended', () => {
  assert.equal(joinState(base, false, 500).kind, 'open');
  assert.equal(joinState(base, true, 500).kind, 'joined');
  assert.equal(joinState({ ...base, participantCount: 10 }, false, 500).kind, 'full');
  assert.equal(
    joinState({ ...base, capacity: null, participantCount: 999 }, false, 500).kind,
    'open',
  );
  assert.equal(joinState(base, false, 950).kind, 'closed');
  assert.equal(joinState(base, true, 950).kind, 'joined');
  assert.equal(joinState(base, true, 2000).kind, 'ended');
});

test('spots left never goes below zero', () => {
  assert.equal(spotsLeft(base), 7);
  assert.equal(spotsLeft({ ...base, participantCount: 12 }), 0);
  assert.equal(spotsLeft({ ...base, capacity: null }), null);
});

test('upcoming hides ended activities, filters by category, soonest first', () => {
  const list = [
    { ...base, id: 'late', startsAt: 3000, endsAt: 4000 },
    { ...base, id: 'done', startsAt: 0, endsAt: 100 },
    { ...base, id: 'soon' },
    { ...base, id: 'sport', category: 'sports' as const, startsAt: 1500, endsAt: 2500 },
  ];
  assert.deepEqual(
    upcoming(list, 500).map((a) => a.id),
    ['soon', 'sport', 'late'],
  );
  assert.deepEqual(
    upcoming(list, 500, 'sports').map((a) => a.id),
    ['sport'],
  );
});

test('search looks at title, place and organiser', () => {
  assert.ok(matchesSearch(base, 'yoga'));
  assert.ok(matchesSearch(base, 'hulhumalé'));
  assert.ok(matchesSearch(base, 'reyva'));
  assert.ok(!matchesSearch(base, 'futsal'));
  assert.ok(matchesSearch(base, '  '));
});

test('when line uses one AM/PM when both times share it', () => {
  const s = new Date(2026, 11, 19, 17, 30).getTime();
  assert.equal(
    whenLine(s, new Date(2026, 11, 19, 18, 45).getTime()),
    'Sat, 19 Dec | 5:30 to 6:45 PM',
  );
  assert.equal(
    whenLine(new Date(2026, 11, 19, 11, 0).getTime(), new Date(2026, 11, 19, 13, 0).getTime()),
    'Sat, 19 Dec | 11:00 AM to 1:00 PM',
  );
});

test('suggestions need a title and a short description', () => {
  assert.ok(suggestionProblem('', 'A long enough description'));
  assert.ok(suggestionProblem('Yoga', 'short'));
  assert.equal(suggestionProblem('Kayak trip', 'Paddle around the island together'), null);
});
