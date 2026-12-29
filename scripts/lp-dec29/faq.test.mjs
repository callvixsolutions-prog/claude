/** 2.5 Questions: eight, in the owner's order, first one open, no FAQ schema. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, between, text } from './page.mjs';

test('2.5 eight questions in order, the first one open, new answers word for word, no FAQ schema', () => {
  const faq = between(PAGE, 'id="faq"', '</section>');
  const qs = [...faq.matchAll(/<details( open)?><summary>([^<]+)<\/summary>([\s\S]*?)<\/details>/g)].map((m) => [m[2], text(m[3]), !!m[1]]);
  assert.deepEqual(qs.map((q) => q[0]), ['Are the people answering real?', 'Will callers know they’ve reached an outside service?', 'Can we keep our phone number?', 'What hours can you cover?',
    'What happens when a call doesn’t fit our rules?', 'Do we need the CRM add-on to book visits?', 'How do billing and cancelling work?', 'What do you need from us to start?']);
  assert.deepEqual(qs.map((q) => q[2]), [true, false, false, false, false, false, false, false]);
  assert.equal(qs[1][1], 'We answer in your company’s name, using the greeting you approve.');
  assert.equal(qs[2][1], 'Yes. Keep your business number and forward calls to us. You can stop forwarding at any time. Your office can answer first and send us the overflow, or send us every call.');
  assert.equal(qs[3][1], 'Nine hours in a row each weekday, Monday to Friday, in a window you choose in your time zone. You can add up to four more weekday hours next to them (+$199 a month) or agreed weekend hours (+$149 a month). Service is not provided on U.S. federal holidays unless agreed in writing.');
  assert.equal(qs[4][1], 'If no approved slot is open, we send your office a callback request. Anything not on your instructions goes to your team.');
  assert.doesNotMatch(PAGE, /FAQPage/);
});
