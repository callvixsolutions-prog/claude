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
const PAGE = read('index.html'), JS = read('assets/cv3b.js'), CSS = read('assets/lpd.css'), PHP = read('send.php');
const HERO = between(PAGE, '<div class="copy">', '<figure class="scene">');
const SECTION = between(PAGE, '<section class="check on-light" id="missed-call-check"', '</section>');

test('service name above the headline: exact words, 18px on desktop, 16px on phones', () => {
  assert.match(HERO, /<p class="eyebrow">Pest control answering service with real people<\/p>\s*<h1 id="cv3b-hero-title">Stay on the job\. <span>We’ll take the call\.<\/span><\/h1>/);
  assert.ok(!PAGE.includes('Live answering for U.S. pest control companies'));
  const rules = [...CSS.matchAll(/\.eyebrow\{[^}]*font-size:([\d.]+)px/g)].map((m) => m[1]);
  assert.deepEqual(rules.slice(-2), ['18', '16'], 'the last two rules win');
  assert.match(CSS, /@media \(max-width:899px\)\{\.hero \.eyebrow\{font-size:16px;letter-spacing:0\}\}/);
});

test('hero: booking button first and yellow, then the outline button with its line; See pricing stays', () => {
  const at = ['id="cv3b-hero-cta"', 'href="#pricing">See pricing</a>', 'id="cvm-hero-cta"', 'class="cta-check__note"'].map((k) => HERO.indexOf(k));
  assert.ok(at.every((v, i) => v > 0 && (!i || v > at[i - 1])), JSON.stringify(at));
  assert.match(HERO, /<a class="btn btn--outline" id="cvm-hero-cta" href="#missed-call-check" data-cvm-open>Get a missed-call check<\/a><p class="cta-check__note">We call your business line in your busy hours and email you what a caller hears\. No cost\.<\/p>/);
  assert.match(CSS, /\.btn--outline\{background:transparent;/);
});

test('section: right before the booking section, exact wording, five required labelled fields', () => {
  assert.match(PAGE.slice(PAGE.indexOf(SECTION) + SECTION.length), /^<\/section>\s*<section class="book" id="book"/);
  const t = text(SECTION);
  for (const s of ['What does your caller hear when you can’t pick up?',
    'Tell us your busiest hours. We call your business line up to three times, then email you a short report within 2 business days of the last call. No cost and no obligation.',
    'Request my missed-call check',
    'By continuing, you agree we can call this number for the check and contact you about the result. See our Privacy Policy.',
    'Your missed-call check is requested. We’ll call in your busy hours and email the report within 2 business days of the last call.']) assert.ok(t.includes(s), s);
  const fields = [...SECTION.matchAll(/<label class="cv3b-label" for="cvm-(\w+)">([^<]+)<\/label>\s*<p class="cv3b-field__error" id="cvm-\1-error" hidden><\/p>\s*<input class="cv3b-input" id="cvm-\1" name="\1" [^>]* required aria-describedby="cvm-\1-error/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(fields, [['name', 'Your name'], ['business', 'Pest control company (as on Google)'], ['phone', 'Business phone number to call'], ['busy_hours', 'Busiest hours and time zone'], ['email', 'Email for the report']]);
  assert.match(SECTION, /<input type="hidden" name="lead_type" value="missed_call_check">/);
  for (const k of ['page_url', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'gbraid', 'wbraid', 'fbclid']) assert.ok(SECTION.includes(`<input type="hidden" name="${k}" value="">`), k);
  assert.match(SECTION, /name="website" type="text" tabindex="-1" autocomplete="off"/);
  assert.doesNotMatch(SECTION, /sms|text message/i, 'this form asks for no text consent and says nothing about texts');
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
  assert.match(JS, /video_percent: undefined, lead_type: undefined \};/, 'lead_type is cleared for every other event');
});

test('send.php: own subject and fields for a check; bookings keep their subject, record and calendar receipt', () => {
  assert.match(PHP, /const CVX_CHECK_SUBJECT_PREFIX = 'Missed-call check request: ';/);
  assert.match(PHP, /\$subject = \$isCheck \? CVX_CHECK_SUBJECT_PREFIX \. \$business : CVX_SUBJECT_PREFIX \. \$business;/);
  assert.match(PHP, /\] \+ \(\$isCheck \? \['lead_type' => CVX_CHECK_TYPE, 'busy_hours' => \$busyHours\] : \[\]\)\);/);
  assert.match(PHP, /if \(!\$isCheck && \$fromPage && !empty\(\$stored\)/);
});
