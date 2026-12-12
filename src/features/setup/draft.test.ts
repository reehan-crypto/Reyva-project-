import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { EMPTY_DRAFT, resumeStep, stepProblem, toProfile, type SetupDraft } from './draft';

const done: SetupDraft = {
  ...EMPTY_DRAFT,
  name: 'Aisha',
  birthday: { day: '14', month: '3', year: '2001' },
  gender: 'woman',
  showMe: 'men',
  nationalities: ['MV'],
  languages: ['dv', 'en'],
  photos: ['a', 'b'],
  interests: ['coffee'],
};

describe('setup rules', () => {
  it('blocks under-18s and impossible dates', () => {
    const year = String(new Date().getFullYear() - 17);
    assert.match(
      stepProblem('birthday', { ...done, birthday: { day: '1', month: '1', year } }) ?? '',
      /18/,
    );
    assert.ok(
      stepProblem('birthday', { ...done, birthday: { day: '31', month: '2', year: '2000' } }),
    );
    assert.equal(stepProblem('birthday', done), null);
  });
  it('needs at least two photos and one interest', () => {
    assert.ok(stepProblem('photos', { ...done, photos: ['a'] }));
    assert.ok(stepProblem('interests', { ...done, interests: [] }));
  });
  it('resumes at the first unanswered required step', () => {
    assert.equal(resumeStep(EMPTY_DRAFT), 'name');
    assert.equal(resumeStep({ ...done, languages: [] }), 'languages');
    assert.equal(resumeStep(done, 'meet'), 'meet');
  });
  it('builds the profile with a private birthday and starting preferences', () => {
    const { profile, birthday } = toProfile('u1', { ...done, heightCm: '158' });
    assert.deepEqual(birthday, { year: 2001, month: 3, day: 14 });
    assert.equal(profile.setupComplete, true);
    assert.deepEqual(profile.aboutMe, ['height 158 cm']);
    assert.ok(profile.ageMin >= 18);
    assert.equal(profile.nationalityPref.mode, 'all');
  });
});
