/** 2.9 Questions */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, JS, between } from '../lp-dec29/page.mjs';

test('2.9 two columns of four; the start-time question goes after the last one when it is switched on', () => {
  const cols = between(PAGE, 'id="faq"', '</section>').split('<div class="faq__col">').slice(1);
  assert.deepEqual(cols.map((c) => (c.match(/<details/g) || []).length), [4, 4]);
  assert.match(JS, /last = Array\.prototype\.slice\.call\(document\.querySelectorAll\('#faq details'\)\)\.pop\(\);/);
  assert.match(JS, /note\('callvix_lp_faq_open'/);
});
