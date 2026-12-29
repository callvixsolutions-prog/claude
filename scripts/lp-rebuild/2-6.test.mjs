/** 2.6 Video */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, JS, between, text } from '../lp-dec29/page.mjs';

test('2.6 the same video block beside its heading, three ticks and the booking button', () => {
  const s = between(PAGE, 'id="video"', '</section>');
  assert.ok(s.indexOf('id="cv3b-video-slot"') < s.indexOf('Watch one call get booked.'));
  assert.deepEqual([...s.matchAll(/<li>([^<]+)<\/li>/g)].map((m) => m[1]), ['We check the address against your service area.', 'We offer only the slots you approve.', 'The booking reaches your office straight away.']);
  assert.match(s, /href="#book" data-cv3b-book data-cta="after_proof">Book a 20-minute call</);
  const tpl = between(PAGE, '<template id="cv3b-tpl-video">', '</template>');
  assert.match(tpl, /<button class="cv3b-video__facade" type="button" aria-label="Play the video: see how a call is handled">/);
  assert.equal(text(tpl.slice(tpl.indexOf('>') + 1)), '', 'a picture and a play button, no words over it');
  assert.match(JS, /note\('callvix_lp_video_play'/);
});
