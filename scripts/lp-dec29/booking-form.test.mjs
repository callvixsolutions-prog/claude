/** 2.4 Booking form: the two gaps the audit found. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, SCHED, SJS, between } from './page.mjs';

test('2.4 email field never capitalises; the calendar page says the details are saved, and stops saying it once booked', () => {
  assert.match(between(PAGE, 'id="cv3b-email"', '>'), /type="email" autocomplete="email" autocapitalize="off"/);
  assert.doesNotMatch(between(PAGE, 'id="cv3b-form"', '</form>'), /placeholder=/, 'labels stay visible above the fields');
  assert.match(SCHED, /<p class="cv3b-schedule__saved" id="cv3b-saved">Your details are saved\. Pick a time that suits you\.<\/p>\s*<div class="cv3b-cal" id="cv3b-cal"/);
  assert.match(between(SJS, 'function showBooked() {', '\n  }\n'), /if \(saved\) saved\.hidden = true;/);
});
