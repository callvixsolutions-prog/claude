/** 2.2 First screen: booking form beside the headline, no photo */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, CSS, between, text } from '../lp-dec29/page.mjs';

const HERO = between(PAGE, 'aria-labelledby="cv3b-hero-title"', '</section>');

test('2.2 left side in order, then the booking form card with id book', () => {
  const at = ['class="eyebrow"', '<h1 ', 'class="lede"', 'id="cv3b-hero-cta"', 'class="ticks"', 'class="hero-check"', 'id="book"', 'id="cv3b-form"'].map((k) => HERO.indexOf(k));
  assert.ok(at.every((v, i) => v > 0 && (!i || v > at[i - 1])), JSON.stringify(at));
  assert.deepEqual([...between(HERO, '<ul class="ticks"', '</ul>').matchAll(/<li>(.*?)<\/li>/g)].map((m) => text(m[1])), ['Every call answered by a real, trained person, never a recording or a bot', '$399 a month for 9 weekday hours + $2.99 per answered call', 'Month-to-month. No setup fee.']);
  assert.match(HERO, /Not ready to talk\? <a id="cvm-hero-cta" href="#missed-call-check" data-cvm-open>Get a missed-call check<\/a>\. We call your business line in your busy hours and email you what a caller hears\. No cost\./);
  assert.match(HERO, /<h2 id="cv3b-lead-title" tabindex="-1">Book a 20-minute call<\/h2>/);
  assert.match(CSS, /\.hero-cta\{display:none\}[\s\S]*@media \(max-width:899px\)\{[^@]*\.hero-cta\{display:flex/, 'the extra button is for phones, where the form is further down');
});

test('2.2 under the button: the call line, the no-obligation line, then the calling line', () => {
  assert.match(HERO, /id="cv3b-submit" type="submit">Continue to pick a time<\/button>\s*<p class="cv3b-leave">20 minutes\. You’ll leave with a call plan and your monthly cost\.<\/p>\s*<p class="cv3b-reassure">No obligation · Month-to-month · No setup fee · Nothing goes live until you approve it\.<\/p>\s*<p class="cv3b-consent">By continuing, you agree we can call you about this request\. /);
});

test('2.2 text is the largest thing in the first screen: no photo there, no preload, no high priority', () => {
  assert.doesNotMatch(HERO, /<img|<picture/);
  assert.doesNotMatch(PAGE, /rel="preload"|fetchpriority/);
});
