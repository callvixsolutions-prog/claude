/** 2.10 Two ways to start: tabs, and the second copy of the booking form */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, JS, between, text } from '../lp-dec29/page.mjs';

const S = between(PAGE, 'id="missed-call-check"', '</section>');

test('2.10 the two booking forms are the same: fields, consent box, hidden values, calling line', () => {
  // every field, label, message, button and the calling line, in order; ids without their prefix
  const inner = (p) => [...between(PAGE, `id="${p}form"`, '</form>').matchAll(/<label[\s\S]*?<\/label>|<input [^>]*>|<button[\s\S]*?<\/button>|<p class="cv3b-(?:field__error|field__hint|form__alert)"[^>]*>|<p class="cv3b-consent">[\s\S]*?<\/p>/g)]
    .map((m) => m[0].replace(/"([^"]*)"/g, (q, v) => (/cv3b2?-/.test(v) && !/^cv3b-(label|input|field|consent|form__)/.test(v) ? '"' + v.split(p).join('') + '"' : q)));
  assert.ok(inner('cv3b-').length > 25, 'the whole form was read');
  assert.deepEqual(inner('cv3b2-'), inner('cv3b-'));
  assert.equal((PAGE.match(/name="sms_consent"/g) || []).length, 2, 'both copies, not the missed-call check');
  assert.match(between(PAGE, 'id="cv3b2-form"', '>'), /action="\/pest-control-answering-service\/send\.php" method="POST"[^>]* data-place="bottom"/);
});

test('2.10 tabs: real buttons, one selected, each names its panel; hidden until the script runs', () => {
  assert.match(S, /<div class="tabs" id="start-tabs" role="tablist" aria-label="Two ways to start" hidden>/);
  const tabs = [...S.matchAll(/<button type="button" role="tab" id="([^"]+)" aria-controls="([^"]+)" aria-selected="(true|false)"( tabindex="-1")?>([^<]+)</g)].map((m) => m.slice(1));
  assert.deepEqual(tabs, [['tab-book', 'panel-book', 'true', undefined, 'Book a call'], ['tab-check', 'panel-check', 'false', ' tabindex="-1"', 'Missed-call check']]);
  for (const [tab, panel] of tabs) assert.match(S, new RegExp(`id="${panel}" role="tabpanel" aria-labelledby="${tab}"`));
  assert.ok(between(S, 'id="panel-book"', 'id="panel-check"').includes('id="cv3b2-form"'));
  assert.ok(S.slice(S.indexOf('id="panel-check"')).includes('id="cvm-form"'));
  assert.match(JS, /if \(location\.hash === '#missed-call-check'\) \{ pick\('tab-check'\);/, 'old ad links open the check form');
});

test('2.10 left side: both options with their text, the audience line and the email address', () => {
  const t = text(S.slice(0, S.indexOf('id="start-card"')));
  for (const s of ['Stop sending new callers to voicemail.', 'We walk through one of your real calls under your rules, settle your coverage window, and go over the fees that would apply to you.',
    'Tell us your busiest hours. We call your business line up to three times, then email you a short report within 2 business days of the last call. No cost and no obligation.', 'Prefer email? contact@callvixsolutions.com', 'For U.S. pest control business owners and office teams. This is a service conversation, not a pest-treatment appointment.']) assert.ok(t.includes(s), s);
  assert.ok(text(S).includes('Enter your details, then choose a time for your 20-minute call.'));
});

test('2.10 script: one sender at a time, one count per request id, the place only in the data layer', () => {
  assert.match(JS, /querySelectorAll\('#cv3b-form, #cv3b2-form'\), attach\);/);
  assert.match(JS, /if \(busy\) \{[^\n]*return; \}/);
  assert.match(JS, /if \(counted\[p\.event_id\] \|\| ids\.indexOf\(p\.event_id\) !== -1\)/);
  assert.match(JS, /copies\.forEach\(function \(c\) \{ if \(c\.form !== form\) c\.finish\(\); \}\);/);
  assert.doesNotMatch(between(JS, 'function payload(', '\n    }\n'), /place/, 'send.php gets the same fields as before');
});

test('2.10 time zone line: a friendly name, the old text when the browser has none', () => {
  const zoneName = new Function(between(JS, 'function zoneName(tz) {', '\n      }\n') + '\n}\nreturn zoneName;')();
  assert.equal(zoneName('America/Chicago'), 'Central Time');
  assert.equal(zoneName('America/New_York'), 'Eastern Time');
  assert.equal(zoneName('Not/AZone'), '');
  assert.match(JS, /\(zoneName\(zone\) \|\| zone\.replace\(\/_\/g, ' '\)\)/);
});
