/** 2.9 New page events: added beside the old ones, never a lead or a booking. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JS, between } from './page.mjs';

test('2.9 five page events and the lead type for Clarity; every older event is still there', () => {
  assert.deepEqual([...new Set(JS.match(/note\('callvix_lp_\w+'/g))].map((s) => s.slice(6, -1)).sort(), ['callvix_lp_cta_click', 'callvix_lp_estimate_used', 'callvix_lp_faq_open', 'callvix_lp_form_error', 'callvix_lp_video_play']);
  for (const ev of ["record('callvix_cta_click'", "record('callvix_booking_step'", "record('callvix_video_play')", "record('callvix_video_progress'"]) assert.ok(JS.includes(ev), ev);
  assert.equal((JS.match(/record\('generate_lead'/g) || []).length, 2, 'one for bookings, one for checks');
  assert.match(JS, /record\('generate_lead', \{ cta_location: lastCta,[^\n]*\n\s*noteLeadType\('booking'\);/);
  assert.match(JS, /record\('generate_lead', \{ cta_location: CTA,[^\n]*\n\s*noteLeadType\(CTA\);/);
});

test('2.9 note(): data layer and Clarity when it is there, silent when it is not or when it breaks', () => {
  const run = (window) => { new Function('window', between(JS, 'function note(', '\n  function store(') + "\nnote('callvix_lp_x', { cta: 'book' }); noteLeadType('booking');")(window); return window; };
  const seen = [];
  assert.deepEqual(run({ clarity: (...a) => seen.push(a) }).dataLayer, [{ event: 'callvix_lp_x', cta: 'book' }]);
  assert.deepEqual(seen, [['event', 'callvix_lp_x'], ['set', 'lead_type', 'booking']]);
  assert.equal(run({}).dataLayer.length, 1);
  assert.doesNotThrow(() => run({ clarity: () => { throw new Error('x'); } }));
});
