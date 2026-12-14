// Run with `npm test` (Node's test runner through tsx).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ageOn,
  buildDeck,
  canLike,
  compatible,
  mixNationalities,
  nationalityAllowed,
} from './matching';
import type { UserProfile } from './types';

const MALE = { lat: 4.1755, lng: 73.5093, place: 'Malé' };
const HULHUMALE = { lat: 4.2105, lng: 73.5403, place: 'Hulhumalé' };
const COLOMBO = { lat: 6.9271, lng: 79.8612, place: 'Colombo' };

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

const me = person('me', { gender: 'man', showMe: 'women', languages: ['en', 'dv'] });

describe('nationality preference', () => {
  it('open to all allows anyone', () => {
    assert.equal(nationalityAllowed({ mode: 'all' }, ['BD']), true);
  });
  it('only the chosen ones, dual nationals count for either', () => {
    const pref = { mode: 'only' as const, nationalities: ['MV', 'NP'] };
    assert.equal(nationalityAllowed(pref, ['BD']), false);
    assert.equal(nationalityAllowed(pref, ['BD', 'NP']), true);
  });
  it('filters both ways', () => {
    const picky = { ...me, nationalityPref: { mode: 'only' as const, nationalities: ['ID'] } };
    assert.equal(compatible(picky, person('a', { nationalities: ['MV'] })), false);
    assert.equal(compatible(picky, person('b', { nationalities: ['ID'] })), true);
    // b only wants Nepalese people, so a Maldivian never sees b and b never sees them.
    const b = person('b', {
      nationalities: ['ID'],
      nationalityPref: { mode: 'only', nationalities: ['NP'] },
    });
    assert.equal(compatible(picky, b), false);
    assert.equal(compatible({ ...picky, nationalities: ['MV', 'NP'] }, b), true);
  });
});

describe('compatible', () => {
  it('checks gender and show me both ways', () => {
    assert.equal(compatible(me, person('a')), true);
    assert.equal(compatible(me, person('a', { gender: 'man' })), false);
    assert.equal(compatible(me, person('a', { showMe: 'women' })), false);
    assert.equal(compatible(me, person('a', { showMe: 'everyone' })), true);
  });
  it('checks age ranges both ways', () => {
    assert.equal(compatible({ ...me, ageMax: 24 }, person('a', { age: 25 })), false);
    assert.equal(compatible(me, person('a', { ageMin: 30 })), false);
  });
  it('checks distance both ways', () => {
    assert.equal(compatible(me, person('a', { location: HULHUMALE })), true);
    assert.equal(compatible(me, person('a', { location: COLOMBO })), false);
    assert.equal(compatible(me, person('a', { location: HULHUMALE, maxDistanceKm: 2 })), false);
  });
  it('skips unfinished profiles and yourself', () => {
    assert.equal(compatible(me, person('a', { setupComplete: false })), false);
    assert.equal(compatible(me, { ...me }), false);
  });
  it('hides people without a photo; you can still see others without one yourself', () => {
    assert.equal(compatible(me, person('a', { photos: [] })), false);
    assert.equal(compatible({ ...me, photos: [] }, person('a')), true);
    assert.equal(canLike({ photos: [] }), false);
    assert.equal(canLike({ photos: ['p1'] }), true);
  });
  it('people without nationality or languages yet', () => {
    const blank = { nationalities: [], languages: [] };
    // Open to all: still shown. "Only" some nationalities: hidden until a nationality is added.
    assert.equal(compatible(me, person('a', blank)), true);
    assert.equal(
      compatible(me, person('a', { nationalityPref: { mode: 'only', nationalities: ['MV'] } })),
      true,
    );
    assert.equal(
      compatible(
        { ...me, ...blank },
        person('a', { nationalityPref: { mode: 'only', nationalities: ['MV'] } }),
      ),
      false,
    );
    assert.equal(buildDeck({ ...me, ...blank }, [person('a')])[0].sharesLanguage, false);
  });
});

describe('buildDeck', () => {
  it('excludes swiped, blocked or matched people', () => {
    const deck = buildDeck(me, [person('a'), person('b')], new Set(['a']));
    assert.deepEqual(
      deck.map((p) => p.uid),
      ['b'],
    );
  });
  it('puts Professional (priority) profiles first, then the usual order', () => {
    const deck = buildDeck(me, [
      person('near-dv', { languages: ['dv'] }),
      person('far-hi-pro', { languages: ['hi'], location: HULHUMALE, priority: true }),
    ]);
    assert.deepEqual(
      deck.map((p) => p.uid),
      ['far-hi-pro', 'near-dv'],
    );
  });
  it('puts shared languages first, then nearest', () => {
    const deck = buildDeck(me, [
      person('far-dv', { languages: ['dv'], location: HULHUMALE }),
      person('near-hi', { languages: ['hi'] }),
      person('near-en', { languages: ['en'] }),
    ]);
    assert.deepEqual(
      deck.map((p) => p.uid),
      ['near-en', 'far-dv', 'near-hi'],
    );
    assert.equal(deck[2].sharesLanguage, false);
  });
  it('never shows more than 3 of one nationality in a row while others are left', () => {
    const many = [
      ...['m1', 'm2', 'm3', 'm4', 'm5', 'm6'].map((u) => person(u, { nationalities: ['MV'] })),
      person('x1', { nationalities: ['BD'], location: HULHUMALE }),
      person('x2', { nationalities: ['NP'], location: HULHUMALE }),
    ];
    const order = buildDeck(me, many).map((p) => p.nationalities[0]);
    assert.deepEqual(order, ['MV', 'MV', 'MV', 'BD', 'MV', 'MV', 'MV', 'NP']);
  });
});

describe('mixNationalities', () => {
  it('keeps order when nothing else is left', () => {
    const list = ['A', 'A', 'A', 'A', 'A'].map((n) => ({ nationalities: [n] }));
    assert.equal(mixNationalities(list).length, 5);
  });
});

describe('ageOn', () => {
  it('counts birthdays not yet reached this year', () => {
    const today = new Date(2026, 11, 12);
    assert.equal(ageOn({ year: 2008, month: 12, day: 12 }, today), 18);
    assert.equal(ageOn({ year: 2008, month: 12, day: 13 }, today), 17);
  });
});
