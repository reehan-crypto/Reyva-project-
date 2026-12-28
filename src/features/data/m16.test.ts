// Milestone 16: people who like you mixed into Home, and when Chat says a plan ended.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { LIKERS_MIXED, mixLikers } from './matching';
import type { UserProfile } from './types';

const P = (uid: string, boostUntil = 0) => ({ uid, boostUntil });
const ids = (d: { uid: string }[]) => d.map((p) => p.uid);

describe('mixLikers', () => {
  const deck = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n'].map((u) =>
    P(u),
  );

  it('puts one liker in every 3 cards, from the first card', () => {
    const out = ids(mixLikers(deck, new Set(['k', 'l', 'm'])));
    assert.deepEqual(out.slice(0, 9), ['k', 'a', 'b', 'l', 'c', 'd', 'm', 'e', 'f']);
    assert.equal(out.length, deck.length);
  });

  it('mixes only the first few likers; the rest keep their place', () => {
    const likers = new Set(['h', 'i', 'j', 'k', 'l', 'm']);
    const out = ids(mixLikers(deck, likers));
    assert.deepEqual(
      [0, 3, 6, 9].map((i) => out[i]),
      ['h', 'i', 'j', 'k'],
    );
    assert.equal(LIKERS_MIXED, 4);
    // l and m were not mixed: they come after everyone they were behind.
    assert.ok(out.indexOf('l') > out.indexOf('g'));
    assert.deepEqual(out.slice(-3), ['l', 'm', 'n']);
  });

  it('keeps boosted people at the very front', () => {
    const now = 1000;
    const d = [P('boost', now + 5), ...deck.slice(0, 4)];
    assert.deepEqual(ids(mixLikers(d, new Set(['d']), now)), ['boost', 'd', 'a', 'b', 'c']);
  });

  it('changes nothing without likers, and keeps everyone', () => {
    assert.deepEqual(ids(mixLikers(deck, new Set())), ids(deck));
    assert.deepEqual(ids(mixLikers(deck.slice(0, 2), new Set(['a', 'b']))).sort(), ['a', 'b']);
  });
});

describe('plan ended', async () => {
  // PlanEnded.tsx pulls in React Native; only its plain helpers are loaded here.
  const { planEndedToShow, planEndedFor, endTime } = await import('../chat/planEndedRules');
  const H = 60 * 60 * 1000;
  const me = (quickMeet: UserProfile['quickMeet']) => ({ uid: 'me', quickMeet }) as UserProfile;
  const plan = (until: number) => ({
    plan: 'coffee' as const,
    when: 'today' as const,
    until,
    verifiedOnly: false,
  });

  it('shows for a day after the plan ran out, until closed', () => {
    const until = 10 * H;
    assert.equal(planEndedToShow(me(plan(until)), until - 1, null), false);
    assert.equal(planEndedToShow(me(plan(until)), until + H, null), true);
    assert.equal(planEndedToShow(me(plan(until)), until + H, until), false);
    assert.equal(planEndedToShow(me(plan(until)), until + 25 * H, null), false);
    assert.equal(planEndedToShow(me(null), until + H, null), false);
  });

  it('tags Quick Meet chats unless that plan is live again', () => {
    const now = 20 * H;
    assert.equal(planEndedFor(me(plan(now - H)), 'coffee', now), true);
    assert.equal(planEndedFor(me(plan(now + H)), 'coffee', now), false);
    assert.equal(planEndedFor(me(plan(now + H)), 'dinner', now), true);
    assert.equal(planEndedFor(me(plan(now + H)), undefined, now), false);
  });

  it('says the end time in Maldives time', () => {
    // 18:59 UTC is 11:59 pm in Malé.
    assert.equal(endTime(Date.UTC(2026, 11, 28, 18, 59)), '11:59 pm');
    assert.equal(endTime(Date.UTC(2026, 11, 28, 7, 5)), '12:05 pm');
  });
});
