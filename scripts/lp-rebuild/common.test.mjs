/**
 * Layout rebuild (owner brief, 29 Dec 2026): what holds whichever items of the rebuild are in place.
 * Each numbered item has its own file (2-1 … 2-13), so an item and its tests revert together. The whole page runs in a
 * browser, against the real PHP and without network, with _callvix-live-tools/lp-rebuild-flow.mjs.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROOT, PAGE, CSS, between, text, read } from '../lp-dec29/page.mjs';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const RAW = read('pest-control-answering-service/index.html');
const words = text(PAGE);

test('sections and ids in the brief’s order; every id once; every label names its own field', () => {
  const ids = [...PAGE.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'every id is used once');
  const order = ['top', 'main', 'cv3b-hero-title', 'proof', 'example', 'video', 'setup', 'pricing', 'faq', 'missed-call-check'].map((id) => ids.indexOf(id));
  assert.ok(order.every((v, i) => v !== -1 && (!i || v > order[i - 1])), JSON.stringify(order));
  assert.ok(ids.includes('book'), 'every booking button has its target');
  for (const [, id] of PAGE.matchAll(/<label[^>]* for="([^"]+)"/g)) assert.match(PAGE, new RegExp(`<(input|select) [^>]*id="${id}"|<(input|select) id="${id}"`), id);
  for (const [, id] of PAGE.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(id), 'link target #' + id);
  assert.match(RAW, /<body id="top">/);
});

test('one H1, the opening sentence, the testimonial in full exactly once, 78% without a source', () => {
  assert.equal((PAGE.match(/<h1[ >]/g) || []).length, 1);
  assert.equal(text(between(PAGE, '<h1 id="cv3b-hero-title">', '</h1>')), 'Pest control answering service with real people');
  assert.ok(words.includes('When you or your office can’t pick up, a real person answers in your company’s name. If the job fits your rules, we book it into a time you’ve approved.'));
  const quote = 'Callvix Solutions took the time to understand how we run our business. Their team answers our calls professionally, follows our booking rules, and enters customer details and appointments accurately in FieldRoutes. Setup was straightforward, and they’ve been easy to work with.';
  assert.equal(words.split(quote).length - 1, 1);
  assert.match(text(between(PAGE, 'id="proof"', '</section>')), /Omar Abouhussein,? Owner, PestMaster of Naperville & Wheaton, IL/);
  assert.ok(words.includes('78% of surveyed U.S. consumers said an unanswered call had led them to take their business elsewhere.'));
  assert.doesNotMatch(RAW, /CallRail|Source:/);
});

test('one call: three steps, the no-slot line, what the office receives', () => {
  const ex = between(PAGE, 'id="example"', '</section>');
  assert.deepEqual([...ex.matchAll(/<li><h3>([^<]+)<\/h3>/g)].map((m) => m[1]), ['Dana calls about ants in her kitchen', 'We check it against your rules', 'We book a time you’ve approved']);
  for (const s of ['If no approved slot is open, we send your office a callback request instead.', 'What your office receives', 'Sent to your office by text or email, or right in your CRM.']) assert.ok(text(ex).includes(s), s);
});

test('pricing: every price and every sentence on pricing, billing and cancelling, word for word', () => {
  const t = text(between(PAGE, 'id="pricing"', '</section>'));
  for (const s of ['One monthly fee for your coverage window, a charge for each billable call, and add-ons only if you want them.', '$399 a month',
    'Answering for nine consecutive hours each weekday, Monday to Friday, in a window you choose in your time zone.',
    '$2.99 per billable inbound call we answer', '$0.99 per outbound call where someone answers or we leave a voicemail', 'Optional add-ons, per month',
    '+$199 Up to four more weekday hours, next to your base hours', '+$149 Weekend coverage, on the days and hours written in your order', '+$99 CRM entry: call outcomes and customer details entered by hand in your CRM',
    'Included: booking into times you’ve approved, details to your office by text or email, and a monthly report on your calls.',
    'Never billed: spam and robocalls, wrong numbers, missed calls, callers who hang up before we answer, outbound calls with no answer and no voicemail, and sales or marketing calls to your line (listed separately on your report).',
    'How billing works', 'Your first month’s fee is due when you sign, and onboarding starts once it’s paid. After that, each month you pay the coming month’s fee in advance plus the last month’s call charges, with your monthly report.',
    'Cancelling', 'Cancel by email. The full terms are in the questions below.', 'Not provided on U.S. federal holidays unless agreed in writing.']) assert.ok(t.includes(s), s);
  assert.match(t, /No setup fee\./);
});

test('closing words, footer, and nothing that was removed on purpose', () => {
  for (const s of ['No obligation · Month-to-month · No setup fee · Nothing goes live until you approve it.']) assert.ok(words.includes(s), s);
  const foot = text(between(PAGE, '<footer>', '</footer>'));
  for (const s of ['Callvix Solutions is a brand of Zenova Trade LLC.', 'Software names are trademarks of their respective owners; Callvix Solutions is not affiliated with them.']) assert.ok(foot.includes(s), s);
  assert.match(PAGE, /<a class="logo" href="#top">/);
  assert.doesNotMatch(RAW, /estimate|calculator|href="tel:|Listen for|one-minute version/i, 'no calculator, no phone number, no line under the video');
  assert.doesNotMatch(words, /notice|30 days|thirty days/i);
  assert.doesNotMatch(words.replace(/Callvix Solutions/g, ''), /Callvix/, 'the brand is written in full');
});

test('no web font, library or stylesheet request; the inline styles are lpd.css; the design reference is not in the repository', () => {
  assert.equal(RAW.match(/<style id="lpd-css">\n([\s\S]*?)\n<\/style>/)[1], CSS.replace(/\n$/, ''), 'run node scripts/lp-inline-css.mjs');
  assert.doesNotMatch(CSS, /@import|@font-face|url\((?!"data:)/);
  assert.equal((PAGE.match(/<script[^>]* src=/g) || []).length, 1, 'only this page’s own script');
  for (const dir of ['', 'pest-control-answering-service', 'pest-control-answering-service/assets']) assert.ok(!readdirSync(join(ROOT, dir)).some((f) => /redesign-reference/.test(f)), dir);
});
