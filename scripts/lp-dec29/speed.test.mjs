/** 2.8 Speed: hero photo first, everything below it later, 30-day cache for this page's own files. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, read } from './page.mjs';

test('2.8 hero photo preloaded with high priority; the preload and the picture make the same choice', () => {
  const pic = PAGE.match(/<picture><source media="\(max-width: 480px\)" srcset="([^"]+)" width="480" height="320"><img src="[^"]*cv3b-tech-640\.webp" srcset="([^"]+)" sizes="([^"]+)" width="640" height="427" decoding="async" fetchpriority="high" loading="eager"/);
  assert.ok(pic);
  const pre = [...PAGE.matchAll(/<link rel="preload" as="image" type="image\/webp" imagesrcset="([^"]+)"(?: imagesizes="([^"]+)")? media="([^"]+)" fetchpriority="high">/g)].map((m) => m.slice(1));
  assert.deepEqual(pre, [[pic[1], undefined, '(max-width: 480px)'], [pic[2], pic[3], '(min-width: 480.02px)']]);
  assert.ok(PAGE.indexOf('googletagmanager.com/gtm.js') < PAGE.indexOf('rel="preload"'), 'Tag Manager stays first');
});

test('2.8 images below the hero load late; the video is a click-to-load picture', () => {
  const below = PAGE.slice(PAGE.indexOf('id="example"'));
  for (const [img] of below.matchAll(/<img [^>]*>/g)) assert.match(img, /loading="lazy" decoding="async"/, img);
  assert.doesNotMatch(PAGE, /<video|<iframe/);
});

test('2.8 the page\'s own files: 30 days in the browser, set in its own folder; new script version', () => {
  const h = read('pest-control-answering-service/assets/.htaccess');
  assert.deepEqual([...new Set(h.match(/"access plus [^"]+"/g))], ['"access plus 30 days"']);
  assert.doesNotMatch(h, /Rewrite/, 'never touches the site\'s rewrite rules');
  assert.match(PAGE, /assets\/cv3b\.js\?v=20261229b"/);
});
