/** 2.6 Monthly estimate: the maths and the wording. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, JS, between, text, read } from './page.mjs';

const estimateMonth = new Function(between(JS, 'function estimateMonth(', "\n  var est = $('#cv3b-estimate');") + '\nreturn estimateMonth;')();

test('2.6 estimate: 50 calls = $548.50; 120 calls with CRM entry = $856.80; every part adds up', () => {
  assert.deepEqual(estimateMonth(50, 0, []), { total: '$548.50', sum: '$399 + 50 × $2.99' });
  assert.deepEqual(estimateMonth(120, 0, [99]), { total: '$856.80', sum: '$399 + 120 × $2.99 + $99' });
  assert.equal(estimateMonth(0, 0, []).total, '$399.00');
  assert.deepEqual(estimateMonth(2000, 100, [199, 149, 99]), { total: '$6,925.00', sum: '$399 + 2000 × $2.99 + 100 × $0.99 + $199 + $149 + $99' });
});

test('2.6 estimate block: under the price card, hidden without JavaScript, exact wording, never sent', () => {
  const block = between(PAGE, 'id="cv3b-estimate"', '<div class="terms">');
  assert.match(block, /^id="cv3b-estimate" role="group" aria-labelledby="cv3b-est-title" hidden>/);
  assert.ok(PAGE.indexOf('class="bill__main"') < PAGE.indexOf('id="cv3b-estimate"') && PAGE.indexOf('id="cv3b-estimate"') < PAGE.indexOf('class="pricing-cta"'));
  assert.match(block, /<h3 id="cv3b-est-title">Estimate your month<\/h3>/);
  assert.match(block, /id="est-calls" type="number" inputmode="numeric" min="0" max="2000" step="10" value="50"/);
  assert.match(block, /id="est-out" type="number" inputmode="numeric" min="0" max="2000" step="10" value="0"/);
  const t = text(block);
  for (const s of ['Answered calls a month', 'Up to four more weekday hours (+$199)', 'Weekend coverage (+$149)', 'CRM entry (+$99)', 'Add outbound calls', 'Outbound calls a month',
    '$0.99 each, when someone answers or we leave a voicemail', 'Estimated month: $548.50', '$399 + 50 × $2.99', 'An estimate, not a quote. Spam, robocalls, wrong numbers and missed calls are never billed.',
    'Talk through this estimate on a 20-minute call']) assert.ok(t.includes(s), s);
  assert.doesNotMatch(block, /<form|type="email"| name="/, 'no email, and no field that a form could send');
  assert.doesNotMatch(read('pest-control-answering-service/send.php'), /estimate/i, 'send.php has no field for it, so it is not sent');
});
