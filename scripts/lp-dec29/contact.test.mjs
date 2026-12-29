/** 2.2 Contact details and the two owner-supplied slots. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, JS, between, text, read } from './page.mjs';

test('2.2 phone and start-time slots: off and empty, nothing in the page, and no number outside the staffed window', () => {
  assert.match(JS, /phone: \{ enabled: false, display: '', e164: '', days: \[1, 2, 3, 4, 5\], start: '09:00', end: '17:00', tz: 'America\/New_York' \}/);
  assert.match(JS, /setupTime: \{ enabled: false, text: '' \}/);
  assert.doesNotMatch(PAGE, /href="tel:|lp-call|How fast can we start/, 'the page itself carries no number and no question');
  const phoneOpen = new Function(between(JS, 'function phoneOpen(', '\n  (function () {') + '\nreturn phoneOpen;')();
  const off = { enabled: false, display: '', e164: '', days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00', tz: 'America/New_York' };
  const on = { ...off, enabled: true, display: '(555) 234-5678', e164: '+15552345678' };
  const at = (s) => new Date(s);
  assert.equal(phoneOpen(off, at('2026-12-29T15:00:00Z')), false, 'off');
  assert.equal(phoneOpen({ ...on, display: '' }, at('2026-12-29T15:00:00Z')), false, 'on but empty');
  assert.equal(phoneOpen(on, at('2026-12-29T14:00:00Z')), true, 'Tuesday 9:00 in New York');
  assert.equal(phoneOpen(on, at('2026-12-29T13:59:00Z')), false, 'Tuesday 8:59');
  assert.equal(phoneOpen(on, at('2026-12-29T22:00:00Z')), false, 'Tuesday 17:00');
  assert.equal(phoneOpen(on, at('2027-01-02T15:00:00Z')), false, 'Saturday');
  assert.equal(phoneOpen(on, at('2026-07-07T13:00:00Z')), true, 'summer time: 9:00 in New York');
  assert.equal(phoneOpen({ ...on, tz: 'Not/AZone' }, at('2026-12-29T15:00:00Z')), false, 'time unknown = nothing shown');
});

test('2.2 email address: the one on /terms, in the footer and under the booking form', () => {
  assert.ok(read('terms.html').includes('mailto:contact@callvixsolutions.com'));
  assert.ok(text(between(PAGE, '<footer>', '</footer>')).includes('Questions? Email contact@callvixsolutions.com'));
  assert.match(between(PAGE, 'id="cv3b-form"', '</form>'), /Privacy Policy<\/a>\.<\/p>\s*<p class="cv3b-consent cv3b-mail">Prefer email\? <a href="mailto:contact@callvixsolutions\.com">contact@callvixsolutions\.com<\/a><\/p>/);
  assert.equal((PAGE.match(/href="mailto:/g) || []).length, 2);
});
