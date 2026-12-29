/* Calendar page after the landing-page form (/pest-control-answering-service/schedule/).
 *
 * The guard at the top of the page's <head> has already decided this visit is valid (or sent the visitor
 * back, in which case window.__cvxBounce is set and nothing here runs).
 *
 *   - Greets the visitor by first name (sessionStorage, this tab only; never the URL).
 *   - Loads Calendly's inline embed with event details hidden, name and email prefilled, and the page's UTM
 *     parameters passed through. Its height follows Calendly's own size messages, so the calendar never
 *     scrolls inside the page. After booking, Calendly's confirmation shows in place.
 *   - Measurement, one booking per Calendly confirmation, including replays in other tabs:
 *       callvix_booking_step {booking_step: calendar_viewed | time_selected}
 *       callvix_meeting_booked {booking_method: calendly_embed}, once per booking
 */
(function () {
  'use strict';
  if (window.__cvxBounce) return;
  var CALENDLY = 'https://calendly.com/callvixsolutions/callvix-discovery-call';
  var CALENDLY_ORIGIN = 'https://calendly.com';
  var doc = document;
  var $ = function (s) { return doc.querySelector(s); };
  function stored(key) { try { return sessionStorage.getItem(key) || ''; } catch (e) { return ''; } }

  function record(name, params) {
    try {
      var p = { event: name, page_path: location.pathname, link_location: undefined, cta_location: undefined,
        file_name: undefined, booking_step: undefined, booking_method: undefined, event_id: undefined, video_percent: undefined };
      if (params) Object.keys(params).forEach(function (k) { if (params[k]) p[k] = params[k]; });
      (window.dataLayer = window.dataLayer || []).push(p);
    } catch (e) { /* measurement must never break the page */ }
  }

  /* Greeting */
  var first = stored('cvx_lead_first').replace(/[^\p{L}\p{M}'’ .-]/gu, '').slice(0, 40).trim();
  var title = $('#cv3b-schedule-title');
  if (first && title) title.textContent = 'Thanks, ' + first + '. Pick a time for your 20-minute call.';

  /* Calendly */
  var box = $('#cv3b-cal'), status = $('#cv3b-cal-status'), fallback = $('#cv3b-cal-fallback');
  var query = {};
  try { new URLSearchParams(location.search).forEach(function (v, k) { query[k] = v.slice(0, 200); }); } catch (e) { /* old browser */ }
  var fields = [['utm_source', 'utmSource'], ['utm_medium', 'utmMedium'], ['utm_campaign', 'utmCampaign'],
    ['utm_term', 'utmTerm'], ['utm_content', 'utmContent']];
  var utm = {}, returning = false;
  if (!fields.some(function (f) { return query[f[0]]; })) {
    try {
      var remembered = JSON.parse(stored('cvx_calendar_return') || '{}');
      fields.forEach(function (f) {
        var value = remembered[f[0]];
        if (typeof value === 'string' && value) { query[f[0]] = value.slice(0, 200); returning = true; }
      });
    } catch (e) { /* a direct visit can still book */ }
  }
  fields.forEach(function (f) { if (query[f[0]]) utm[f[1]] = query[f[0]]; });
  var prefill = {};
  if (stored('cvx_lead_name')) prefill.name = stored('cvx_lead_name');
  if (stored('cvx_lead_email')) prefill.email = stored('cvx_lead_email');

  /* Booked state (31 Oct 2026): after a booking, or a refresh after one, the page says so instead of showing the calendar again.
     The flag holds the id of the enquiry that was booked (2 Nov 2026), so a new enquiry in the same tab gets a fresh calendar. */
  var leadRef = '';
  try { var sub = JSON.parse(stored('cvx_lead_sub') || 'null'); if (sub && sub.id) leadRef = String(sub.id); } catch (e) { leadRef = ''; }
  var booked = !!leadRef && stored('cvx_lp_booked') === leadRef;
  // External Calendly runs in another tab. Carry a non-contact reference from the lead email
  // for confirmation reconciliation. A click never qualifies as a meeting.
  var external = fallback && fallback.querySelector('a');
  if (external) {
    var destination = new URL(CALENDLY);
    fields.forEach(function (f) { if (utm[f[1]]) destination.searchParams.set(f[0], utm[f[1]]); });
    var ref = /^lead[.][a-z0-9]{1,16}[.][a-z0-9]{1,8}$/.test(leadRef) ? leadRef : '';
    var marker = (returning ? 'cvx-return' : 'cvx-fallback') + (ref ? '.' + ref : '');
    destination.searchParams.set('utm_content', (utm.utmContent ? utm.utmContent + '|' : '') + marker);
    // The sitewide link decorator may run later and replace the fallback's campaign.
    function restoreLink() { if (external.href !== destination.href) external.href = destination.href; }
    restoreLink();
    if (window.MutationObserver) {
      new window.MutationObserver(restoreLink).observe(external, { attributes: true, attributeFilter: ['href'] });
    }
    external.addEventListener('click', function () {
      restoreLink();
      record('callvix_booking_step', { booking_step: 'fallback_opened', booking_method: 'calendly_external' });
    });
  }
  function showBooked() {
    var steps = doc.querySelectorAll('.cv3b-next--progress li');
    // Two steps since 14 Dec 2026 (Your details, Pick a time): once booked, both are done.
    for (var i = 0; i < steps.length; i++) { steps[i].className = 'is-done'; steps[i].removeAttribute('aria-current'); }
    if (title) title.textContent = first ? 'You\u2019re booked, ' + first + '.' : 'You\u2019re booked.';
    var panel = $('#cv3b-booked'), later = $('.cv3b-schedule__later'), saved = $('#cv3b-saved');
    if (saved) saved.hidden = true;
    if (box) box.hidden = true;
    if (fallback) fallback.hidden = true;
    if (later) later.hidden = true;
    if (panel) panel.hidden = false;
    if (leadRef) { try { sessionStorage.setItem('cvx_lp_booked', leadRef); } catch (e) { /* private mode: the page still updates now */ } }
  }

  var ready = false;
  function failed() {
    if (ready || booked) return;
    if (status) status.textContent = 'The calendar is taking too long to load.';
    if (fallback) fallback.hidden = false;
    if (box) box.removeAttribute('aria-busy');
  }
  function init() {
    if (!box || !window.Calendly || !window.Calendly.initInlineWidget) { failed(); return; }
    var holder = doc.createElement('div'); holder.className = 'cv3b-cal__frame'; box.appendChild(holder);
    try {
      window.Calendly.initInlineWidget({
        url: CALENDLY + '?hide_event_type_details=1&hide_landing_page_details=1&hide_gdpr_banner=1&primary_color=0a7c82&text_color=0e1a2f',
        parentElement: holder, prefill: prefill, utm: utm
      });
    } catch (e) { failed(); }
  }
  if (booked) showBooked();
  else {
    var s = doc.createElement('script');
    s.src = 'https://assets.calendly.com/assets/external/widget.js'; s.async = true;
    s.onload = init; s.onerror = failed;
    doc.head.appendChild(s);
    window.setTimeout(failed, 15000);
  }

  // Browser storage suppresses refreshes and same-browser replays. The same confirmation
  // also gets the same transaction ID in a clean browser. Never expose a Calendly URI.
  var seen = Object.create(null);
  function claimed(key) {
    if (seen[key]) return true;
    seen[key] = true;
    var duplicate = false, now = Date.now();
    try {
      var session = JSON.parse(stored('cvx_bookings') || '{}');
      duplicate = !!session[key];
      session[key] = 1;
      sessionStorage.setItem('cvx_bookings', JSON.stringify(session));
    } catch (e) { /* in-memory protection remains */ }
    try {
      var history = JSON.parse(localStorage.getItem('cvx_lp_confirmations') || '{}');
      Object.keys(history).forEach(function (k) {
        if (!(history[k] > now - 90 * 86400000 && history[k] <= now)) delete history[k];
      });
      if (history[key]) return true;
      history[key] = now;
      localStorage.setItem('cvx_lp_confirmations', JSON.stringify(history));
    } catch (e) { /* storage may be disabled */ }
    return duplicate;
  }
  // Same event ID as the browser pixel. No contact fields, meeting URI or
  // receipt go to the data layer. Never hold up the booking confirmation.
  function serverSchedule(key) {
    try {
      if (!/^[a-f0-9]{32}$/.test(key) || !leadRef || query.utm_campaign === 'test-lead-ignore'
          || query.cvx_internal === '1' || window.navigator.globalPrivacyControl
          || window.navigator.doNotTrack === '1' || /(?:^|;\s*)cvx_internal=1(?:;|$)/.test(doc.cookie)) return;
      var r = JSON.parse(stored('cvx_booking_receipt') || 'null');
      if (!r || r.lead !== leadRef || !/^[a-f0-9]{64}$/.test(r.value)) return;
      sessionStorage.removeItem('cvx_booking_receipt');
      window.fetch('/pest-control-answering-service/send.php', {
        method: 'POST', credentials: 'same-origin', keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'confirmed_schedule', event_id: 'book.' + key, receipt: r.value })
      }).catch(function () {});
    } catch (e) { /* confirmation and browser tracking stay independent */ }
  }
  function trackBooking(payload, source) {
    // Discovery calls are one-on-one. Prefer the event so a missing invitee on replay
    // does not change the key. The invitee URL also contains its parent event.
    var invitee = payload && payload.invitee && payload.invitee.uri;
    var eventUri = payload && payload.event && payload.event.uri;
    var identity = eventUri || (typeof invitee === 'string' && invitee.split('/invitees/')[0]) || leadRef;
    if (typeof identity !== 'string' || !identity) return;
    identity = identity.split(/[?#]/)[0].replace(/\/$/, '');
    var frame = box && box.querySelector && box.querySelector('iframe');
    var embedded = frame && source && source === frame.contentWindow &&
      /^https:\/\/api\.calendly\.com\/scheduled_events\/[a-f0-9-]{36}$/i.test(identity);
    function emit(key) {
      if (claimed(key)) return;
      record('callvix_meeting_booked', { booking_method: 'calendly_embed', event_id: 'book.' + key });
      if (embedded) serverSchedule(key);
    }
    // Older browsers without Web Crypto still get a stable local deduplication key.
    function legacy() {
      var a = 5381, b = 17;
      for (var i = 0; i < identity.length; i++) {
        a = (a * 33 + identity.charCodeAt(i)) | 0;
        b = (b * 31 + identity.charCodeAt(i)) | 0;
      }
      emit('v1-' + (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36));
    }
    if (!window.crypto || !window.crypto.subtle || typeof TextEncoder === 'undefined') { legacy(); return; }
    window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity)).then(function (digest) {
      var bytes = new Uint8Array(digest), key = '';
      for (var i = 0; i < 16; i++) key += ('0' + bytes[i].toString(16)).slice(-2);
      emit(key);
    }, legacy);
  }
  var sent = {};
  window.addEventListener('message', function (e) {
    if (e.origin !== CALENDLY_ORIGIN) return;
    var d = e.data;
    if (!d || typeof d !== 'object' || typeof d.event !== 'string' || d.event.indexOf('calendly.') !== 0) return;
    switch (d.event) {
      case 'calendly.page_height':
        var h = parseInt(d.payload && d.payload.height, 10);
        if (box && h >= 400 && h <= 2600) box.style.height = (h + 2) + 'px';
        break;
      case 'calendly.event_type_viewed':
        ready = true;
        if (box) { box.classList.add('is-ready'); box.removeAttribute('aria-busy'); }
        if (fallback) fallback.hidden = true;
        if (!sent.view) { sent.view = 1; record('callvix_booking_step', { booking_step: 'calendar_viewed' }); }
        break;
      case 'calendly.date_and_time_selected':
        if (!sent.time) { sent.time = 1; record('callvix_booking_step', { booking_step: 'time_selected' }); }
        break;
      case 'calendly.event_scheduled':
        booked = true; showBooked();
        trackBooking(d.payload, e.source);
        break;
    }
  }, false);
}());
