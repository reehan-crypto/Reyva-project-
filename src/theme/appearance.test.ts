import assert from 'node:assert/strict';
import { test } from 'node:test';

import { appearanceLabel, isAppearance, resolveScheme } from './appearance';

test('light and dark ignore the phone setting', () => {
  assert.equal(resolveScheme('light', 'dark'), 'light');
  assert.equal(resolveScheme('dark', 'light'), 'dark');
});

test('same as phone follows the phone, dark when unknown', () => {
  assert.equal(resolveScheme('system', 'light'), 'light');
  assert.equal(resolveScheme('system', 'dark'), 'dark');
  assert.equal(resolveScheme('system', null), 'dark');
  assert.equal(resolveScheme('system', 'unspecified'), 'dark');
});

test('stored values are checked and labelled', () => {
  assert.ok(isAppearance('system'));
  assert.ok(!isAppearance('blue'));
  assert.ok(!isAppearance(null));
  assert.equal(appearanceLabel('system'), 'Same as phone');
  assert.equal(appearanceLabel('light'), 'Light');
});
