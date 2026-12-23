/**
 * SMS consent for the A2P 10DLC registration (23 Dec 2026, owner brief): an optional, never pre-ticked checkbox under the
 * phone field on the two forms that ask for a phone number (/contact and the paid page /pest-control-answering-service/),
 * sms_consent saved yes/no with a time, never sent for ad matching, and the SMS wording on /terms and /privacy-policy.
 * The real PHP is run with _callvix-live-tools/php-wasm/sms-consent-check.mjs.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const between = (html, a, b) => { const i = html.indexOf(a); assert.ok(i !== -1, 'missing ' + a); const j = html.indexOf(b, i + a.length); assert.ok(j !== -1, 'missing ' + b); return html.slice(i, j); };
const text = (html) => html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/ ([.,;])/g, '$1').trim();
const LABEL = 'I agree to receive text messages from Callvix Solutions about my inquiry, scheduled calls and account updates. Message frequency varies. Message and data rates may apply. Reply HELP for help or STOP to opt out. See our Terms and Privacy Policy.';
const LINKS = 'See our <a href="https://callvixsolutions.com/terms" target="_blank" rel="noopener">Terms</a> and <a href="https://callvixsolutions.com/privacy-policy" target="_blank" rel="noopener">Privacy Policy</a>.';
const CONTACT = read('contact.html');
const LP = read('pest-control-answering-service/index.html').replace(/<style id="lpd-css">[\s\S]*?<\/style>/, '<style id="lpd-css"></style>');
const forms = [
  { page: 'contact.html', form: between(CONTACT, '<form action="/contact-send.php"', '</form>'), phone: '<input type="tel" id="phone" name="phone" autocomplete="tel">', id: 'sms_consent' },
  { page: 'pest-control-answering-service/index.html', form: between(LP, '<form class="cv3b-form" id="cv3b-form"', '</form>'), phone: 'id="cv3b-phone" name="phone"', id: 'cv3b-sms' },
];

test('only two forms on the site ask for a phone number, and each has exactly one SMS checkbox', () => {
  const walk = (d) => readdirSync(join(ROOT, d), { withFileTypes: true }).flatMap((e) => e.isDirectory()
    ? (/^(\.|node_modules|preview|scripts)/.test(e.name) ? [] : walk(join(d, e.name))) : (e.name.endsWith('.html') ? [join(d, e.name)] : []));
  const withPhone = walk('.').map((f) => f.replace(/^\.\//, '')).filter((f) => /<input[^>]*(type="tel"|name="phone")/.test(read(f))).sort();
  assert.deepEqual(withPhone, ['contact.html', 'pest-control-answering-service/index.html']);
  for (const f of forms) assert.equal((f.form.match(/name="sms_consent"/g) || []).length, 1, f.page);
});

test('the checkbox: right under the phone field, unticked, optional, exact label with Terms and Privacy links', () => {
  for (const f of forms) {
    const after = f.form.slice(f.form.indexOf(f.phone) + f.phone.length);
    const input = after.match(/<input[^>]*name="sms_consent"[^>]*>/)[0];
    assert.equal(after.indexOf('<input'), after.indexOf(input), f.page + ': the next control after Phone is the checkbox');
    assert.match(input, new RegExp(`^<input (type="checkbox" id="${f.id}" name="sms_consent"|id="${f.id}" name="sms_consent" type="checkbox") value="yes">$`), f.page);
    assert.doesNotMatch(input, /checked|required|aria-required|disabled/, f.page + ': never pre-ticked, never required');
    const label = between(after, `<label for="${f.id}">`, '</label>');
    assert.equal(text(label + '</label>'), LABEL, f.page + ': label text');
    assert.ok(label.endsWith(LINKS.slice(0, -1).replace(/\.$/, '')) || (label + '</label>').includes(LINKS.replace(/\.$/, '')), f.page + ': links');
  }
});

test('contact form: phone still optional; the line under the button is unchanged and says nothing about texts', () => {
  const form = forms[0].form;
  assert.match(form, /<label for="phone">Phone <span class="opt">\(optional\)<\/span><\/label><input type="tel" id="phone" name="phone" autocomplete="tel">/);
  assert.equal(text(between(form, '<p class="form-note">', '</p>')), 'By submitting, you agree to be contacted by Callvix Solutions about your inquiry. See our Privacy Policy.');
  assert.doesNotMatch(between(form, '<p class="form-note">', '</p>'), /text/i);
});

test('paid page: flow, button and tracking fields untouched; consent line no longer mentions texts', () => {
  const form = forms[1].form;
  assert.match(form, /id="cv3b-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="20" required /, 'phone stays required');
  assert.match(form, /<button class="btn btn--book" id="cv3b-submit" type="submit">Continue to pick a time<\/button>/);
  assert.equal(text(between(form, '<p class="cv3b-consent">', '</p>')), 'By continuing, you agree we can call you about this request. See our Privacy Policy.');
  assert.doesNotMatch(LP, /call or text you/);
});

test('saved with the submission: both handlers store yes/no, the UTC time and the exact label, and put it in the email', () => {
  for (const file of ['contact-send.php', 'pest-control-answering-service/send.php']) {
    const php = read(file);
    assert.ok(php.includes(`const CVX_SMS_CONSENT_TEXT = '${LABEL}';`), file + ': label constant matches the page');
    assert.match(php, /\$smsConsent = \(isset\(\$data\['sms_consent'\]\) && is_scalar\(\$data\['sms_consent'\]\) && \(string\) \$data\['sms_consent'\] === 'yes'\) \? 'yes' : 'no';/, file);
    assert.match(php, /'sms_consent' => \$smsConsent,\s*'sms_consent_at' => \$smsConsent === 'yes' \? gmdate\('c'\) : null,\s*'sms_consent_text' => \$smsConsent === 'yes' \? CVX_SMS_CONSENT_TEXT : null,/, file);
    assert.match(php, /'Text messages: ' \. \(\$smsConsent === 'yes' \? 'agreed \(SMS box ticked, ' \. \$when \. '\)' : 'not agreed \(SMS box left unticked\)'\),/, file);
    assert.doesNotMatch(php, /\$invalid\[\] = 'sms_consent'/, file + ': never a reason to reject');
  }
  const js = read('pest-control-answering-service/assets/cv3b.js');
  assert.match(js, /p\.sms_consent = form\.elements\.sms_consent && form\.elements\.sms_consent\.checked \? 'yes' : 'no';/);
});

test('never sent for ad matching: Google user_data and Meta CAPI use only name, email and phone', () => {
  const js = read('pest-control-answering-service/assets/cv3b.js');
  assert.match(js, /var ud = \{ phone_number: '\+1' \+ p\.phone \}; if \(p\.email\) ud\.email = p\.email\.toLowerCase\(\);/);
  assert.deepEqual(js.split('\n').filter((l) => l.includes('sms_consent')).map((l) => l.trim()), ["p.sms_consent = form.elements.sms_consent && form.elements.sms_consent.checked ? 'yes' : 'no';"], 'cv3b.js reads the box once, into the send.php payload only');
  const php = read('pest-control-answering-service/send.php');
  assert.doesNotMatch(between(php, 'function cvx_meta_lead', 'function cvx_meta_send'), /sms/i);
  assert.doesNotMatch(between(php, '$metaOk = cvx_meta_lead(', 'if ($metaOk !== true)'), /sms/i);
  assert.doesNotMatch(read('js/main.js'), /sms/i, 'main.js sends the whole form to contact-send.php only, never to the data layer');
});

test('Terms: SMS Program section has every item the carriers check, STOP and HELP in bold', () => {
  const sec = between(read('terms.html'), '<h2>Callvix Solutions SMS Program</h2>', '<h2>');
  const t = text(sec);
  for (const s of ['Program name: Callvix Solutions, a brand of Zenova Trade LLC.',
    'replies to your inquiries, confirmations and reminders for scheduled calls, and account and service updates for clients. We do not send marketing texts.',
    'Message frequency varies.', 'Message and data rates may apply.',
    'You can cancel the SMS service at any time. Just text STOP. We will send one message to confirm you have been unsubscribed, and after that you will no longer receive SMS messages from us. To join again, sign up as you did the first time.',
    'Reply HELP for assistance, or contact us at contact@callvixsolutions.com or (551) 373-6777.',
    'Carriers are not liable for delayed or undelivered messages.']) assert.ok(t.includes(s), s);
  assert.match(sec, /Just text <strong>STOP<\/strong>\./);
  assert.match(sec, /Reply <strong>HELP<\/strong> for assistance/);
  assert.match(sec, /<a href="\/privacy-policy">Privacy Policy<\/a>/);
  assert.match(read('terms.html'), /Effective date: December 23, 2026/);
});

test('Privacy Policy: operator line near the top, opt-in data excluded from sharing, SMS section wording', () => {
  const pp = read('privacy-policy.html');
  assert.ok(text(between(pp, '<div class="article-body">', '<h2>')).includes('Callvix Solutions is a brand of Zenova Trade LLC.'));
  const ads = between(pp, '<h2>Advertising and remarketing</h2>', '<h2>');
  assert.match(ads, /<\/p>\s*<p>All the above categories exclude text messaging originator opt-in data and consent; this information will not be shared with any third parties, excluding aggregators and providers of the Text Message services\.<\/p>\s*$/, 'last paragraph of the sharing section');
  const sms = text(between(pp, '<h2>SMS and Mobile Information</h2>', '<h2>'));
  assert.ok(sms.includes('Text messaging originator opt-in data and consent will not be shared with any third parties, excluding aggregators and providers of the Text Message services.'));
  assert.ok(sms.includes('No mobile information will be shared with third parties or affiliates for marketing or promotional purposes.'));
});
