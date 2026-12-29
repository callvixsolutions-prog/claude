/** 2.1 Header */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, CSS, between, text } from '../lp-dec29/page.mjs';

test('2.1 logo, three links and the booking button; sticky at every width; phones keep logo and button', () => {
  const top = between(PAGE, '<header class="top cv3b-header">', '</header>');
  assert.match(top, /<a class="logo" href="#top">/);
  assert.deepEqual([...top.matchAll(/<a class="(nav-link|btn btn--book)" href="([^"]+)"/g)].map((m) => m[2]), ['#example', '#pricing', '#faq', '#book']);
  assert.equal(text(between(top, '<nav', '</nav>')).replace(/^[^>]*>\s*/, ''), 'How it works Pricing Questions Book a 20-minute call');
  assert.match(CSS, /\.top\{position:sticky;top:0;z-index:30;/);
  assert.match(CSS, /html\{[^}]*scroll-padding-top:60px\}/, 'a jump stops below the header');
  assert.match(CSS, /@media \(max-width:899px\)\{\s*\.top a\.nav-link\{display:none\}/);
});
