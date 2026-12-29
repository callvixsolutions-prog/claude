/** 2.13 Clean-up */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CSS } from '../lp-dec29/page.mjs';

test('2.13 styles that no section used are gone', () => {
  assert.doesNotMatch(CSS, /Left over from earlier layouts|\.card--/);
});
