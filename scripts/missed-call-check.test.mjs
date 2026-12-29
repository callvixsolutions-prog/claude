/**
 * Missed-call check on the paid page (27 Dec 2026, owner brief): the service name above the headline, a second hero
 * button, and a second form that uses the same send.php with lead_type=missed_call_check. Booking requests stay as they were.
 * The real PHP and the real page are run together with _callvix-live-tools/missed-call-check-flow.mjs.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(join(ROOT, 'pest-control-answering-service', p), 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a); assert.ok(i !== -1, 'missing ' + a); const j = s.indexOf(b, i + a.length); assert.ok(j !== -1, 'missing ' + b); return s.slice(i, j); };
const text = (h) => h.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/ ([.,;])/g, '$1').trim();
const PAGE = read('index.html'), JS = read('assets/cv3b.js'), PHP = read('send.php');
const HERO = between(PAGE, '<div class="copy">', '</section>');
const SECTION = between(PAGE, 'id="missed-call-check"', '</section>');
const FORM = between(PAGE, 'id="cvm-form"', '</form>');

test('missed-call check: exact wording, five required labelled fields', () => {
  const t = text(SECTION);
  for (const s of ['What does your caller hear when you can’t pick up?',
    'Tell us your busiest hours. We call your business line up to three times, then email you a short report within 2 business days of the last call. No cost and no obligation.',
    'Request my missed-call check',
    'By continuing, you agree we can call this number for the check and contact you about the result. See our Privacy Policy.',
    'Your missed-call check is requested. We’ll call in your busy hours and email the report within 2 business days of the last call.']) assert.ok(t.includes(s), s);
  const fields = [...FORM.matchAll(/<label class="cv3b-label" for="cvm-(\w+)">([^<]+)<\/label>\s*<p class="cv3b-field__error" id="cvm-\1-error" hidden><\/p>\s*<(?:input|select) class="cv3b-input" id="cvm-\1" name="\1" [^>]*\brequired aria-describedby="cvm-\1-error/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(fields, [['name', 'Your name'], ['business', 'Pest control company (as on Google)'], ['phone', 'Business phone number to call'], ['busy_hours', 'When is your phone busiest?'], ['email', 'Email for the report']]);
  assert.match(SECTION, /<input type="hidden" name="lead_type" value="missed_call_check">/);
  for (const k of ['page_url', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'gbraid', 'wbraid', 'fbclid']) assert.ok(SECTION.includes(`<input type="hidden" name="${k}" value="">`), k);
  assert.match(FORM, /name="website" type="text" tabindex="-1" autocomplete="off"/);
  assert.doesNotMatch(FORM, /sms|text message/i, 'this form asks for no text consent and says nothing about texts');
  assert.match(HERO, /<p class="eyebrow">For U\.S\. pest control and exterminator companies<\/p>\s*<h1 /);
  assert.match(HERO, /id="cvm-hero-cta" href="#missed-call-check" data-cvm-open>Get a missed-call check<\/a>/);
  assert.doesNotMatch(t + text(HERO), /24\/7|overnight|discount|free|trial|\bAI\b|automated|partner/i);
  const ids = [...PAGE.replace(/<style[\s\S]*?<\/style>/g, '').matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'every id is used once');
});

test('script: one generate_lead with lead_type after "accepted", never the calendar or the booking funnel', () => {
  const block = between(JS, "var checkForm = $('#cvm-form');", '/* ---------------- phone-only sticky button');
  assert.equal((JS.match(/record\('generate_lead'/g) || []).length, 2, 'one for bookings, one for checks');
  assert.match(block, /record\('generate_lead', \{ cta_location: CTA, event_id: p\.event_id, lead_type: CTA \}\);/);
  assert.match(between(block, "if (outcome === 'accepted') {", 'return;'), /countCheck\(p\); finish\(true\);/);
  assert.equal((block.match(/countCheck\(p\)/g) || []).length, 2, 'defined once, called once');
  assert.doesNotMatch(block, /goToCalendar|SCHEDULE|lead_ok'|callvix_booking_step'|cvx_lead_sub|lastCta/);
  assert.match(JS, /video_percent: undefined, lead_type: undefined, form_place: undefined \};/, 'lead_type is cleared for every other event');
});

test('send.php: own subject and fields for a check; bookings keep their subject, record and calendar receipt', () => {
  assert.match(PHP, /const CVX_CHECK_SUBJECT_PREFIX = 'Missed-call check request: ';/);
  assert.match(PHP, /\$subject = \$isCheck \? CVX_CHECK_SUBJECT_PREFIX \. \$business : CVX_SUBJECT_PREFIX \. \$business;/);
  assert.match(PHP, /\] \+ \(\$isCheck \? \['lead_type' => CVX_CHECK_TYPE, 'busy_hours' => \$busyHours\] : \[\]\)\);/);
  assert.match(PHP, /if \(!\$isCheck && \$fromPage && !empty\(\$stored\)/);
});
