/** 2.7 Your rules */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, between, text } from '../lp-dec29/page.mjs';

test('2.7 call instructions on the left, four tiles on the right', () => {
  const s = between(PAGE, 'id="setup"', '</section>');
  assert.ok(s.indexOf('class="sheet"') < s.indexOf('class="tiles"'));
  assert.deepEqual([...s.matchAll(/<dt>([^<]+)<\/dt>/g)].map((m) => m[1]), ['Greeting', 'Service area', 'Jobs we book', 'Always to your team', 'Urgent calls']);
  assert.deepEqual([...s.matchAll(/<li><h3>([^<]+)<\/h3><p>([^<]+)<\/p><\/li>/g)].map((m) => [m[1], m[2]]), [
    ['Keep your number', 'Keep your business number. Forward calls to us, and stop forwarding any time.'],
    ['Overflow or every call', 'Your office can answer first and send us the overflow, or send us every call.'],
    ['Hours you choose', 'Nine weekday hours in a window you choose, in your time zone. Add up to four adjacent weekday hours or agreed weekend hours if you need them.'],
    ['The rest goes to your team', 'Anything not on your instructions goes to your team.']]);
  assert.match(text(s), /✓ Approved by Mike, owner, before the first call/);
});
