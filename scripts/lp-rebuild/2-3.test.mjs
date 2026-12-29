/** 2.3 Testimonial strip */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, between } from '../lp-dec29/page.mjs';

test('2.3 the full quote with logo, name and place right after the first screen, and nowhere else', () => {
  const strip = between(PAGE, 'id="proof"', '</section>');
  assert.match(strip, /<img src="[^"]*cv3b-pestmaster-mark\.webp" width="64" height="64" loading="lazy" decoding="async" alt="PestMaster logo">/);
  assert.match(strip, /<blockquote>Callvix Solutions took the time[^<]+easy to work with\.<\/blockquote>\s*<figcaption><b>Omar Abouhussein<\/b>, Owner, PestMaster of Naperville &amp; Wheaton, IL<\/figcaption>/);
  assert.equal((strip.match(/<a /g) || []).length, 0);
  assert.equal(PAGE.slice(0, PAGE.indexOf('id="proof"')).match(/<section /g).length, 2, 'second section on the page');
});
