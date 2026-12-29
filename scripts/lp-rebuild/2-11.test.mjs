/** 2.11 Phone bottom bar */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, JS, CSS } from '../lp-dec29/page.mjs';

test('2.11 the check link and the booking button; waits for the first button, hides at the forms, while typing and at the page end', () => {
  assert.match(PAGE, /<div class="cv3b-sticky" id="cv3b-sticky" hidden>\s*<a class="link" href="#missed-call-check" data-cvm-open>Missed-call check<\/a><a class="btn btn--book" href="#book" data-cv3b-book data-cta="sticky_mobile">Book a 20-minute call<\/a>\s*<\/div>/);
  assert.match(JS, /phoneMq\.matches && heroGone && !bookingReached && !typing && otherCtaVisible === 0;/);
  assert.match(JS, /matchMedia\('\(max-width: 899px\)'\)/);
  assert.match(JS, /\[\$\('#cvm-hero-cta'\), \$\('#start-card'\) \|\| \$\('#missed-call-check'\), \$\('footer'\)\]\.forEach/);
  assert.match(CSS, /\.cv3b-sticky\{[^}]*env\(safe-area-inset-bottom,0px\)/);
  assert.match(CSS, /\.cv3b-sticky a\{[^}]*min-width:44px;min-height:48px/);
});
