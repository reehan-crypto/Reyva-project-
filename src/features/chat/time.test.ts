import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { listTime, needsSeparator, separatorTime } from './time';

const now = new Date(2026, 11, 12, 15, 0).getTime(); // Sat 12 Dec 2026, 15:00

describe('chat times', () => {
  it('shows the time today, then Yesterday, the weekday, and the date', () => {
    assert.equal(listTime(new Date(2026, 11, 12, 10, 24).getTime(), now), '10:24');
    assert.equal(listTime(new Date(2026, 11, 11, 22, 0).getTime(), now), 'Yesterday');
    assert.equal(listTime(new Date(2026, 11, 7, 9, 0).getTime(), now), 'Mon');
    assert.equal(listTime(new Date(2026, 10, 30, 9, 0).getTime(), now), '30 Nov');
  });
  it('labels separators and adds them after an hour', () => {
    assert.equal(separatorTime(new Date(2026, 11, 12, 10, 2).getTime(), now), 'Today 10:02');
    assert.equal(separatorTime(new Date(2026, 11, 10, 9, 5).getTime(), now), '10 Dec 09:05');
    assert.equal(needsSeparator(1000), true);
    assert.equal(needsSeparator(1000 + 30 * 60 * 1000, 1000), false);
    assert.equal(needsSeparator(1000 + 61 * 60 * 1000, 1000), true);
  });
});
