/** What the owner brief of 29 Dec 2026 says must stay exactly as it is. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, between, text, read } from './page.mjs';

test('robots, canonical, title and sitemap unchanged', () => {
  assert.match(PAGE, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(PAGE, /<link rel="canonical" href="https:\/\/callvixsolutions\.com\/pest-control-answering-service\/">/);
  assert.match(PAGE, /<title>Pest Control Answering Service with Real People \| Callvix Solutions<\/title>/);
  assert.ok(!read('sitemap.xml').includes('/pest-control-answering-service/'));
});

test('booking form consent: exact SMS label, unticked and optional; the calling line word for word', () => {
  const copies = ['cv3b-', 'cv3b2-'].filter((p) => PAGE.includes(`id="${p}form"`));   // the form is on the page once or twice (layout rebuild)
  for (const p of copies) {
  const form = between(PAGE, `id="${p}form"`, '</form>');
  assert.equal(text(between(form, `<label for="${p}sms">`, '</label>')), 'I agree to receive text messages from Callvix Solutions about my inquiry, scheduled calls and account updates. Message frequency varies. Message and data rates may apply. Reply HELP for help or STOP to opt out. See our Terms and Privacy Policy.');
  assert.ok(form.includes(`<input id="${p}sms" name="sms_consent" type="checkbox" value="yes">`));
  assert.ok(text(form).includes('By continuing, you agree we can call you about this request.'));
  }
  assert.equal((PAGE.match(/name="sms_consent"/g) || []).length, copies.length, 'the missed-call check form has no SMS checkbox');
});

test('no claims the brief rules out', () => {
  assert.doesNotMatch(text(PAGE), /24\/7|overnight|always open|discount|free trial|guarantee|integrat|headquarter|U\.S\.-based|per inbound call(?! we answer)|\b(sample|mock|example|illustrat\w*)\b/i);
});
