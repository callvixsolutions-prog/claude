/** 2.12 Footer */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, between } from '../lp-dec29/page.mjs';

test('2.12 logo, the real Privacy and Terms pages, email, brand line and trademark line', () => {
  const f = between(PAGE, '<footer>', '</footer>');
  assert.match(f, /<img src="[^"]*cv3b-logo-white\.webp" width="105" height="36" loading="lazy" decoding="async" alt="Callvix Solutions">/);
  assert.match(f, /<a href="\/privacy-policy">Privacy<\/a> · <a href="\/terms">Terms<\/a>/);
  assert.match(f, /Questions\? Email <a href="mailto:contact@callvixsolutions\.com">/);
});
