import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  allowance,
  currentPlan,
  DEFAULT_SETTINGS,
  formatPrice,
  maldivesDay,
  nextUsage,
  planWith,
  untilMidnight,
} from './plans';
import type { Subscription } from './types';

const now = Date.UTC(2026, 11, 13, 7, 0); // 12:00 in Malé
const DAY = 86_400_000;
const sub = (extra: Partial<Subscription> = {}): Subscription => ({
  plan: 'advanced',
  status: 'active',
  source: 'app_store',
  currency: 'USD',
  amount: 15.99,
  startedAt: now - DAY,
  periodEnd: now + DAY,
  accessUntil: now + DAY,
  ...extra,
});

describe('billing plans', () => {
  it('perks follow the numbers the team set', () => {
    assert.deepEqual(planWith('free', DEFAULT_SETTINGS.limits).perks, [
      '30 swipes a day',
      '1 Super Like a day',
      'Matching and chat, always free',
    ]);
    const limits = {
      ...DEFAULT_SETTINGS.limits,
      free: { swipesPerDay: 40, superLikesPerDay: 2, notesPerDay: 0 },
    };
    assert.equal(planWith('free', limits).perks[0], '40 swipes a day');
    assert.equal(planWith('free', limits).perks[1], '2 Super Likes a day');
    assert.equal(planWith('standard', limits).perks[0], 'Unlimited swipes');
    assert.equal(planWith('professional', limits).limits.priority, true);
  });
  it('a plan applies until its access ends, then Free', () => {
    assert.equal(currentPlan(null, now), 'free');
    assert.equal(currentPlan(sub(), now), 'advanced');
    assert.equal(currentPlan(sub({ status: 'canceling' }), now), 'advanced');
    assert.equal(currentPlan(sub({ accessUntil: now - 1 }), now), 'free');
    assert.equal(currentPlan(sub({ status: 'expired' }), now), 'free');
  });
  it('counts today in Maldives time, and refills at Maldives midnight', () => {
    const limits = DEFAULT_SETTINGS.limits.free;
    let u = nextUsage(null, false, now);
    u = nextUsage(u, true, now);
    assert.deepEqual(u, { day: 20261213, swipes: 2, stars: 1, notes: 0 });
    assert.deepEqual(allowance(u, limits, now), { swipesLeft: 28, starsLeft: 0, notesLeft: 0 });
    assert.deepEqual(allowance(u, limits, now + DAY), {
      swipesLeft: 30,
      starsLeft: 1,
      notesLeft: 0,
    });
    assert.equal(allowance(u, DEFAULT_SETTINGS.limits.standard, now).swipesLeft, null);
    assert.equal(maldivesDay(Date.UTC(2026, 11, 13, 19, 0)), 20261214);
    assert.equal(untilMidnight(now), '12 h 0 m');
  });
  it('shows prices in MVR or USD', () => {
    assert.equal(formatPrice(150, 'MVR'), 'MVR 150');
    assert.equal(formatPrice(9.99, 'USD'), '$9.99');
  });
});
