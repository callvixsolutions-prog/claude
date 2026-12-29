/** 2.7 Phone bar: "Missed-call check" beside the booking button. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, JS, CSS } from './page.mjs';

test('2.7 phone bar: missed-call check link and booking button; waits for the hero buttons, hides at both forms and while typing', () => {
  assert.match(PAGE, /<div class="cv3b-sticky" id="cv3b-sticky" hidden>\s*<a class="link" href="#missed-call-check" data-cvm-open>Missed-call check<\/a><a class="btn btn--book" href="#book" data-cv3b-book data-cta="sticky_mobile">Book a 20-minute call<\/a>\s*<\/div>/);
  assert.match(JS, /phoneMq\.matches && heroGone && !bookingReached && !typing && otherCtaVisible === 0;/);
  assert.match(JS, /\['#cvm-hero-cta', '#missed-call-check'\]\.forEach\(function \(sel\) \{ if \(\$\(sel\)\) io\.observe\(\$\(sel\)\); \}\);/);
  assert.match(CSS, /\.cv3b-sticky\{[^}]*env\(safe-area-inset-bottom,0px\)/);
  assert.match(CSS, /\.cv3b-sticky \.btn\{[^}]*min-height:50px/);
  assert.match(CSS, /\.cv3b-sticky a\.link\{[^}]*min-width:44px;min-height:48px/);
});
