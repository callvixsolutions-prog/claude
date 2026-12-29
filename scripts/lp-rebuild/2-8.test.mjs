/** 2.8 Pricing */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, between } from '../lp-dec29/page.mjs';

test('2.8 one card: three prices, add-ons beside what is included, the button at the bottom; terms under the card', () => {
  const s = between(PAGE, 'id="pricing"', '</section>');
  const at = ['class="bill__top"', '$399', '$2.99', '$0.99', 'class="bill__mid"', 'class="addons"', 'class="included"', 'class="never"', 'class="bill__end"', 'Month-to-month · No setup fee · Cancel by email', 'data-cta="pricing"', 'class="terms"', 'How billing works', 'Cancelling'].map((k) => s.indexOf(k));
  assert.ok(at.every((v, i) => v > 0 && (!i || v > at[i - 1])), JSON.stringify(at));
});
