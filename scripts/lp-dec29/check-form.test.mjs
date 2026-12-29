/** 2.3 Missed-call check form: a choice instead of typing, time zone from the browser, same busy_hours field. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, JS, between, read } from './page.mjs';

test('2.3 "When is your phone busiest?": required select with the four answers; the time zone is added, send.php unchanged', () => {
  const form = between(PAGE, 'id="cvm-form"', '</form>');
  const select = between(form, '<select ', '</select>');
  assert.match(select, /name="busy_hours" autocomplete="off" required /);
  assert.deepEqual([...select.matchAll(/<option>([^<]+)</g)].map((m) => m[1]), ['Mornings (8 to 11 am)', 'Midday (11 am to 2 pm)', 'Afternoons (2 to 5 pm)', 'Not sure, you choose']);
  assert.match(select, /<option value="">/, 'nothing is chosen for the visitor');
  assert.match(form, /id="cvm-zone-field" hidden>/, 'the typed time zone is only a fallback');
  assert.doesNotMatch(between(form, 'id="cvm-time_zone"', '>'), /required/);
  assert.match(JS, /'Times are in your time zone: ' \+ zone/);
  const busyHours = (zone, typed) => new Function('zone', 'el', between(JS, 'function busyHours()', '\n      }\n') + '\n}\nreturn busyHours();')(zone, { busy_hours: { value: 'Mornings (8 to 11 am)' }, time_zone: { value: typed } });
  assert.equal(busyHours('America/Chicago', ''), 'Mornings (8 to 11 am), America/Chicago');
  assert.equal(busyHours('', ' Central '), 'Mornings (8 to 11 am), Central');
  assert.equal(busyHours('', ''), 'Mornings (8 to 11 am)');
  assert.match(read('pest-control-answering-service/send.php'), /cvx_length\(\$busyHours\) < 3 \|\| cvx_length\(\$busyHours\) > 160/);
});
