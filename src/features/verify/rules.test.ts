import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { UserProfile } from '../data/types';
import { canSubmit, cardState, keepsTick } from './rules';

const me = {
  uid: 'u',
  name: 'Ahmed',
  photos: ['a'],
  verified: false,
} as unknown as UserProfile;
const v = (status: 'pending' | 'approved' | 'rejected' | 'expired') => ({
  status,
  idType: 'passport' as const,
  submittedAt: 0,
});

describe('verification', () => {
  it('passport needs one photo, cards need front and back', () => {
    assert.equal(canSubmit('passport', 'f', null), true);
    assert.equal(canSubmit('national-id', 'f', null), false);
    assert.equal(canSubmit('national-id', 'f', 'b'), true);
    assert.equal(canSubmit(null, 'f', 'b'), false);
  });
  it('shows the right card on My profile', () => {
    assert.equal(cardState(me, null), 'invite');
    assert.equal(cardState({ ...me, photos: [] }, null), 'hidden');
    assert.equal(cardState({ ...me, verified: true }, v('approved')), 'hidden');
    assert.equal(cardState(me, v('pending')), 'pending');
    assert.equal(cardState(me, v('rejected')), 'rejected');
    assert.equal(cardState(me, v('expired')), 'expired');
    // Approved earlier, then the first name changed: invited to verify again.
    assert.equal(cardState(me, v('approved')), 'invite');
  });
  it('a new first name drops the tick', () => {
    const verified = { ...me, verified: true };
    assert.equal(keepsTick(verified, 'Ahmed'), true);
    assert.equal(keepsTick(verified, ' Ahmed '), true);
    assert.equal(keepsTick(verified, 'Ahmad'), false);
    assert.equal(keepsTick(me, 'Ahmed'), false);
  });
});
