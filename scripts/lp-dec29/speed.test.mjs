/** 2.8 Speed: hero photo first, everything below it later, 30-day cache for this page's own files. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, read } from './page.mjs';

test('2.8 images below the hero load late; the video is a click-to-load picture', () => {
  const below = PAGE.slice(PAGE.indexOf('id="example"'));
  for (const [img] of below.matchAll(/<img [^>]*>/g)) assert.match(img, /loading="lazy" decoding="async"/, img);
  assert.doesNotMatch(PAGE, /<video|<iframe/);
});

test('2.8 the page\'s own files: 30 days in the browser, set in its own folder; new script version', () => {
  const h = read('pest-control-answering-service/assets/.htaccess');
  assert.deepEqual([...new Set(h.match(/"access plus [^"]+"/g))], ['"access plus 30 days"']);
  assert.doesNotMatch(h, /Rewrite/, 'never touches the site\'s rewrite rules');
  assert.match(PAGE, /assets\/cv3b\.js\?v=20261229c"/);
});
