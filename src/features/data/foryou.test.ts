// Daily Picks and Quick Meet helpers. Run with `npm test`.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildDeck } from './matching';
import { dailyPicks, reasonsFor } from './picks';
import { endsLabel, isLive, quickMeetPeople, untilFor } from './quickMeet';
import type { DeckProfile, QuickMeet, UserProfile } from './types';

const MALE = { lat: 4.1755, lng: 73.5093, place: 'Malé' };

function person(uid: string, extra: Partial<UserProfile> = {}): UserProfile {
  return {
    uid,
    name: uid,
    age: 25,
    gender: 'woman',
    nationalities: ['MV'],
    languages: ['en'],
    photos: ['p1'],
    bio: '',
    bioTags: [],
    interests: [],
    aboutMe: [],
    lookingFor: [],
    location: MALE,
    showMe: 'men',
    ageMin: 18,
    ageMax: 40,
    maxDistanceKm: 50,
    nationalityPref: { mode: 'all' },
    setupComplete: true,
    ...extra,
  };
}
const deckOf = (p: UserProfile): DeckProfile => ({ ...p, distanceKm: 2, sharesLanguage: true });

const me = person('me', {
  gender: 'man',
  showMe: 'women',
  languages: ['en', 'dv'],
  interests: ['Diving', 'Coffee'],
});

// 2026-12-14 10:00 Maldives time (a Monday).
const MON_10AM = Date.UTC(2026, 11, 14, 5, 0);

describe('Daily Picks', () => {
  const deck = [
    deckOf(person('a', { languages: ['dv'], interests: ['Diving', 'Coffee'] })),
    deckOf(person('b')),
    deckOf(person('c', { interests: ['Coffee'] })),
    deckOf(person('d')),
    deckOf(person('e')),
    deckOf(person('f')),
  ];
  it('puts the best fit first and stops at the count', () => {
    const picks = dailyPicks(me, deck, 5, 20261214);
    assert.equal(picks.length, 5);
    assert.equal(picks[0].profile.uid, 'a');
    assert.equal(picks[1].profile.uid, 'c');
  });
  it('is the same all day', () => {
    const one = dailyPicks(me, deck, 5, 20261214).map((p) => p.profile.uid);
    const two = dailyPicks(me, [...deck].reverse(), 5, 20261214).map((p) => p.profile.uid);
    assert.deepEqual(one, two);
  });
  it('explains a pick in at most two reasons', () => {
    const r = reasonsFor(me, deck[0]);
    assert.deepEqual(r, ['Both speak Dhivehi', '2 shared interests']);
  });
});

describe('Boost', () => {
  it('puts boosted people at the front of the deck', () => {
    const now = Date.now();
    const deck = buildDeck(
      me,
      [
        person('x'),
        person('y', { boostUntil: now + 60_000 }),
        person('z', { boostUntil: now - 1 }),
      ],
      new Set(),
      now,
    );
    assert.equal(deck[0].uid, 'y');
  });
});

describe('Quick Meet', () => {
  it('ends today and tonight at 11:59 pm, the weekend on Saturday', () => {
    const local = (t: number) => new Date(t + 5 * 3_600_000).toISOString().slice(0, 16);
    assert.equal(local(untilFor('tonight', MON_10AM)), '2026-12-14T23:59');
    assert.equal(local(untilFor('weekend', MON_10AM)), '2026-12-19T23:59');
  });
  it('shows "until" labels', () => {
    const q: QuickMeet = {
      plan: 'coffee',
      when: 'weekend',
      until: untilFor('weekend', MON_10AM),
      verifiedOnly: false,
    };
    assert.equal(endsLabel(q, MON_10AM), 'until Sat 11:59 pm');
    assert.equal(isLive(q, q.until + 1), false);
  });
  const plan = (p: QuickMeet['plan'], extra: Partial<QuickMeet> = {}): QuickMeet => ({
    plan: p,
    when: 'tonight',
    until: MON_10AM + 3_600_000,
    verifiedOnly: false,
    ...extra,
  });
  const people = [
    person('ended', { quickMeet: plan('coffee', { until: MON_10AM - 1 }) }),
    person('off'),
    person('far', { quickMeet: plan('coffee'), languages: ['fr'] }),
    person('near', { quickMeet: plan('dinner') }),
    person('liker', { quickMeet: plan('coffee'), languages: ['fr'] }),
    person('strict', { quickMeet: plan('casual', { verifiedOnly: true }) }),
  ];
  it('lists live plans only, people who like you first, verified-only respected', () => {
    const list = quickMeetPeople(me, people, new Set(), new Set(['liker']), false, MON_10AM);
    assert.deepEqual(
      list.map((p) => p.uid),
      ['liker', 'near', 'far'],
    );
    assert.equal(list[0].likesYou, undefined);
  });
  it('labels likers only for plans that see who likes them', () => {
    const list = quickMeetPeople(
      { ...me, verified: true },
      people,
      new Set(['near']),
      new Set(['liker']),
      true,
      MON_10AM,
    );
    assert.deepEqual(
      list.map((p) => p.uid),
      ['liker', 'strict', 'far'],
    );
    assert.equal(list[0].likesYou, true);
  });
});
