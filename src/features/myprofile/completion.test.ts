import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { UserProfile } from '../data/types';
import { completion } from './completion';

const basics: UserProfile = {
  uid: 'u',
  name: 'Ahmed',
  age: 28,
  gender: 'man',
  nationalities: [],
  languages: [],
  photos: [],
  bio: '',
  bioTags: [],
  interests: [],
  aboutMe: [],
  lookingFor: [],
  location: null,
  showMe: 'women',
  ageMin: 21,
  ageMax: 35,
  maxDistanceKm: 50,
  nationalityPref: { mode: 'all' },
  setupComplete: true,
};

describe('Complete your profile', () => {
  it('starts at 0% and asks for a photo first', () => {
    const c = completion(basics);
    assert.equal(c.percent, 0);
    assert.equal(c.missing[0], 'photos');
    assert.match(c.hint, /photo/);
  });
  it('names up to three missing things', () => {
    const c = completion({
      ...basics,
      photos: ['a', 'b'],
      location: { lat: 1, lng: 1, place: '' },
    });
    assert.equal(c.percent, 33);
    assert.equal(c.hint, 'Add your nationality, languages and interests to get better matches.');
  });
  it('reaches 100% with everything filled in', () => {
    const c = completion({
      ...basics,
      photos: ['a', 'b'],
      nationalities: ['MV'],
      languages: ['dv'],
      interests: ['Coffee'],
      bio: 'Hi',
      location: { lat: 1, lng: 1, place: 'Malé' },
    });
    assert.equal(c.percent, 100);
    assert.deepEqual(c.missing, []);
  });
});
