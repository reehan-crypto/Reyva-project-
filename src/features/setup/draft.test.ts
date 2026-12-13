import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  basicsProblem,
  birthdayPartDone,
  birthdayProblem,
  EMPTY_DRAFT,
  toProfile,
  type SetupDraft,
} from './draft';

const basics: SetupDraft = {
  ...EMPTY_DRAFT,
  name: 'Aisha',
  birthday: { day: '14', month: '3', year: '2001' },
  gender: 'woman',
  showMe: 'men',
};

describe('setup rules (the basics)', () => {
  it('needs a name, a real 18+ birthday, I am and Show me', () => {
    assert.equal(basicsProblem(basics), null);
    assert.ok(basicsProblem(EMPTY_DRAFT));
    assert.ok(basicsProblem({ ...basics, name: '  ' }));
    assert.ok(basicsProblem({ ...basics, showMe: null }));
    assert.ok(basicsProblem({ ...basics, gender: null }));
  });
  it('blocks under-18s and impossible dates', () => {
    const year = String(new Date().getFullYear() - 17);
    const young = { ...basics, birthday: { day: '1', month: '1', year } };
    assert.match(basicsProblem(young) ?? '', /18/);
    assert.match(birthdayProblem(young) ?? '', /18/);
    assert.ok(birthdayProblem({ ...basics, birthday: { day: '31', month: '2', year: '2000' } }));
    // No message until the year is typed in full.
    assert.equal(
      birthdayProblem({ ...basics, birthday: { day: '1', month: '1', year: '20' } }),
      null,
    );
  });
  it('does not ask for photos, nationality, languages or interests', () => {
    const { profile } = toProfile('u1', basics);
    assert.equal(profile.setupComplete, true);
    assert.deepEqual(profile.photos, []);
    assert.deepEqual(profile.nationalities, []);
    assert.deepEqual(profile.languages, []);
    assert.deepEqual(profile.interests, []);
    assert.equal(profile.location, null);
  });
  it('builds the profile with a private birthday and starting preferences', () => {
    const { profile, birthday } = toProfile('u1', { ...basics, heightCm: '158' });
    assert.deepEqual(birthday, { year: 2001, month: 3, day: 14 });
    assert.deepEqual(profile.aboutMe, ['height 158 cm']);
    assert.ok(profile.ageMin >= 18);
    assert.equal(profile.nationalityPref.mode, 'all');
  });
  it('moves from Day to Month to Year as soon as a field is complete', () => {
    assert.equal(birthdayPartDone('day', '1'), false); // could be 1x
    assert.equal(birthdayPartDone('day', '3'), false); // could be 30 or 31
    assert.equal(birthdayPartDone('day', '4'), true);
    assert.equal(birthdayPartDone('day', '14'), true);
    assert.equal(birthdayPartDone('month', '1'), false); // could be 10-12
    assert.equal(birthdayPartDone('month', '0'), false);
    assert.equal(birthdayPartDone('month', '3'), true);
    assert.equal(birthdayPartDone('month', '03'), true);
    assert.equal(birthdayPartDone('year', '199'), false);
    assert.equal(birthdayPartDone('year', '1998'), true);
  });
  it('refuses to build a profile before the basics are done', () => {
    assert.throws(() => toProfile('u1', { ...basics, name: '' }));
  });
});
