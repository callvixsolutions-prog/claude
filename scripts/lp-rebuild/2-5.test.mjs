/** 2.5 One call, three steps */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, CSS, between } from '../lp-dec29/page.mjs';

test('2.5 three step cards in a row, then one booking summary with five details side by side', () => {
  const s = between(PAGE, 'id="example"', '</section>');
  assert.equal((between(s, '<ol class="steps"', '</ol>').match(/<li>/g) || []).length, 3);
  assert.match(CSS, /\.steps\{[^}]*grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  const record = s.slice(s.indexOf('<div class="record">'));
  assert.ok(s.indexOf('<div class="record">') > s.indexOf('</ol>'));
  assert.deepEqual([...record.matchAll(/<dt>([^<]+)<\/dt>/g)].map((m) => m[1]), ['Job', 'Caller', 'Phone', 'Address', 'Slot']);
  assert.match(CSS, /\.record dl\{[^}]*grid-template-columns:1\.6fr \.8fr 1\.1fr 1\.4fr 1\.3fr/);
});
