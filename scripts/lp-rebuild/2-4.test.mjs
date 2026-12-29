/** 2.4 Stay on the job */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, between, text } from '../lp-dec29/page.mjs';

test('2.4 photo with the booking card, the 78% line and three ticks', () => {
  const s = between(PAGE, '<section class="stay', '</section>');
  assert.match(s, /<img src="[^"]*cv3b-tech-640\.webp" srcset="[^"]*480\.webp 480w, [^"]*640\.webp 640w" sizes="[^"]+" width="640" height="427" loading="lazy" decoding="async" alt="A pest control technician pauses a treatment outside a house to answer his phone\.">/);
  assert.match(text(s), /New booking Tue 9–11 am General pest visit · Dana R\., ants in the kitchen/);
  assert.equal(text(between(s, '<h2 ', '</h2>') + '</h2>'), 'Stay on the job. We’ll take the call.');
  assert.ok(s.indexOf('class="ex-stat"') > s.indexOf('</h2>') && s.indexOf('class="ex-stat"') < s.indexOf('class="ticks"'));
  assert.equal((s.match(/<li>/g) || []).length, 3);
});
