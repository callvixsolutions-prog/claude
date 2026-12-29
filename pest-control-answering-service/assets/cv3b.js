/* Callvix Solutions landing page (/pest-control-answering-service/), live since 27 Oct 2026.
 *
 * What it does:
 *   - Every "Book a call" / "Book a 20-minute call" button scrolls to the lead form and focuses its first field.
 *   - The lead form (a normal HTML form that posts to send.php without JavaScript): inline validation, then a
 *     JSON send to send.php; the move to /schedule/ happens only after send.php answers "accepted".
 *   - The booking form is on the page twice (29 Dec 2026): in the first screen (ids cv3b-*) and in #missed-call-check (ids
 *     cv3b2-*). Both run the same code below; one accepted request is counted once, whichever copy sent it, and the other
 *     copy then shows the same finished state.
 *   - The missed-call check (27 Dec 2026, owner brief): the other tab in #missed-call-check. It uses the same send.php,
 *     checks and retries with lead_type=missed_call_check, and shows its answer on the page (never the calendar).
 *   - The phone-only sticky button and the explainer video: an unlisted YouTube video (youtube-nocookie player)
 *     that loads when the visitor scrolls near it, so one tap plays it; falls back to the self-hosted MP4.
 *
 * Measurement (names unchanged from the earlier landing page; GTM forwards them to GA4, Google Ads and Meta):
 *   callvix_cta_click     {cta_location}   a booking button
 *   callvix_booking_step  {booking_step}   details_started (the visitor first clicks, taps or tabs into the form; not the
 *                                          focus a booking button puts there), details_edited (first real typing or autofill
 *                                          in a field, 13 Dec 2026), details_sent (form accepted)
 *   generate_lead         {cta_location}   once per accepted submission, only after send.php answers "accepted"
 *                                          A missed-call check sends cta_location and lead_type = missed_call_check
 *   form_place            hero | bottom    which copy of the booking form, on its callvix_booking_step, generate_lead and
 *                                          callvix_lp_form_error events (data layer only; never sent to send.php)
 *   callvix_video_play                     once per page view
 *   callvix_video_progress {video_percent} 50 and 100, once each per page view (retargeting video viewers)
 * generate_lead carries event_id = the submission id; the same id goes to send.php, which uses it to recognise retries
 * (no second email) and sends the lead to Meta's Conversions API with it, so Meta counts the browser and server copies
 * once. Google Ads uses it as the transaction id, so a repeat is counted once there too (owner-approved 29 Oct 2026).
 * GTM keeps every data layer key until it is overwritten, so every event sets each forwarded parameter and
 * clears the ones it doesn't use (same fix as js/main.js, 26 Oct 2026).
 *
 * Privacy: the visitor's details never go into event parameters or the URL. Email and phone are pushed as
 * user_data for the ad tag's enhanced conversions just before generate_lead and cleared straight after.
 * First name, full name and email are kept in sessionStorage (this tab only) to prefill the calendar.
 */
(function () {
  'use strict';
  var root = document.documentElement;
  if (!root.hasAttribute('data-callvix-v3b')) return;

  var LP_VIDEO = true;                       // false removes the video block; nothing else changes
  var ENDPOINT = '/pest-control-answering-service/send.php';
  var SCHEDULE = '/pest-control-answering-service/schedule/';
  var ATTEMPT_MS = 10000;                    // one try at send.php; then it is retried with the same submission id
  var RETRY_AFTER_MS = [2000, 5000];         // pauses before the 2nd and 3rd try
  var SLOW_MS = 4000;                        // "Still sending…" appears if there's no answer by then
  var PHONE = '(551) 373-6777';              // offered when the details can't be sent
  var TRACKING = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'gbraid', 'wbraid', 'fbclid'];
  var UTM = TRACKING.slice(0, 5);

  /* Two facts only the owner can supply (29 Dec 2026, owner brief). OFF and empty = nothing is rendered, no gap is left.
     phone: shown only inside the staffed window (days 1 = Monday … 7 = Sunday, times in tz), because a number is offered
     only when a person will answer it. display like "(555) 123-4567", e164 like "+15551234567".
     setupTime: adds "How fast can we start?" to the questions, with text as the answer. */
  var LP_CONFIG = {
    phone: { enabled: false, display: '', e164: '', days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00', tz: 'America/New_York' },
    setupTime: { enabled: false, text: '' }
  };

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- dataLayer ---------------- */
  function record(name, params, extra) {
    try {
      var p = { event: name, page_path: location.pathname, link_location: undefined, cta_location: undefined,
        file_name: undefined, booking_step: undefined, booking_method: undefined, event_id: undefined, video_percent: undefined, lead_type: undefined, form_place: undefined };
      if (params) Object.keys(params).forEach(function (k) { if (params[k]) p[k] = params[k]; });
      if (extra) Object.keys(extra).forEach(function (k) { p[k] = extra[k]; });
      (window.dataLayer = window.dataLayer || []).push(p);
    } catch (e) { /* measurement must never break the page */ }
  }
  /* Page behaviour (29 Dec 2026, owner brief): what visitors press, open and get wrong. Tag Manager forwards none of
     these; they show in the data layer and as Clarity events. Never a lead, never a booking, never what was typed. */
  function note(name, params) {
    try {
      (window.dataLayer = window.dataLayer || []).push(Object.assign({ event: name }, params));
      if (typeof window.clarity === 'function') window.clarity('event', name);
    } catch (e) { /* measurement must never break the page */ }
  }
  function noteLeadType(type) { try { if (typeof window.clarity === 'function') window.clarity('set', 'lead_type', type); } catch (e) { /* as above */ } }
  function store(key, value) { try { sessionStorage.setItem(key, value); } catch (e) { /* private mode */ } }
  function stored(key) { try { return sessionStorage.getItem(key); } catch (e) { return null; } }

  var query = {};
  try { new URLSearchParams(location.search).forEach(function (v, k) { query[k] = v; }); } catch (e) { /* old browser */ }
  function utmQuery() {
    var parts = [];
    UTM.forEach(function (k) { if (query[k]) parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(query[k].slice(0, 200))); });
    return parts.length ? '?' + parts.join('&') : '';
  }

  /* ---------------- tracked-visit memory ----------------
     A visit that opens this page with any utm_* / gclid / gbraid / wbraid / fbclid is remembered in this browser (localStorage):
     the first one for 90 days, and the latest one. Both go out only with the lead form, so the lead email
     says which ad brought the person even when they come back later another way. */
  var VISIT_DAYS = 90;
  function readVisit(key) {
    try {
      var v = JSON.parse(localStorage.getItem(key) || 'null');
      return v && typeof v.ts === 'number' && Date.now() - v.ts < VISIT_DAYS * 864e5 ? v : null;
    } catch (e) { return null; }
  }
  function writeVisit(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* storage blocked */ } }
  (function () {
    var v = { ts: Date.now() }, tagged = false;
    TRACKING.forEach(function (k) { if (query[k]) { v[k] = query[k].slice(0, 200); tagged = true; } });
    if (!tagged) return;
    if (!readVisit('cvx_visit_first')) writeVisit('cvx_visit_first', v);
    writeVisit('cvx_visit_latest', v);
  }());
  function describeVisit(v) {
    if (!v) return '';
    var parts = [(v.utm_source || '(no source)') + ' / ' + (v.utm_medium || '(no medium)')];
    if (v.utm_campaign) parts.push('campaign ' + v.utm_campaign);
    if (v.utm_content) parts.push('ad ' + v.utm_content);
    if (v.utm_term) parts.push('term ' + v.utm_term);
    if (v.gclid) parts.push('gclid ' + v.gclid);
    if (v.gbraid) parts.push('gbraid ' + v.gbraid);
    if (v.wbraid) parts.push('wbraid ' + v.wbraid);
    if (v.fbclid) parts.push('fbclid ' + v.fbclid);
    parts.push('on ' + new Date(v.ts).toISOString().slice(0, 10));
    return parts.join(', ').slice(0, 900);
  }

  /* ---------------- booking buttons ---------------- */
  var lead = $('#cv3b-lead'), form = $('#cv3b-form'), firstField = $('#cv3b-name'), leadTitle = $('#cv3b-lead-title');
  var touchOnly = !!(window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches);
  var lastCta = 'direct';
  var autoFocus = false;                     // true only while a booking button moves focus into the form
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-cv3b-book]');
    if (!a || !lead) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    lastCta = a.getAttribute('data-cta') || 'other';
    record('callvix_cta_click', { cta_location: lastCta });
    lead.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    // Phones and tablets: focus the form's title, not the first field, so the keyboard doesn't pop up mid-scroll
    // (screen readers still land on the form). Mouse and keyboard users go straight to the first field.
    var saved = $('#cv3b-saved');
    if (saved && !saved.hidden) saved.focus({ preventScroll: true });
    else if (touchOnly && leadTitle) leadTitle.focus({ preventScroll: true });
    else if (firstField) { autoFocus = true; firstField.focus({ preventScroll: true }); autoFocus = false; }
  });

  /* ---------------- lead form ---------------- */
  if (form) {
    var pageUrl = location.origin + location.pathname;
    var copies = [];                         // the booking form's copies, filled by attach() below

    // Time since the page loaded (not since the first click in the form: autofill can complete the form in a
    // second, and send.php treats anything under 3 s as a bot).
    // formStarted/formEdited have their own names: the video code below has its own `started` in this same function
    // scope (var), and sharing it lost details_started whenever the video had started first (found 13 Dec 2026).
    var openedAt = Date.now(), formStarted = false, formEdited = false, busy = false;
    var digits = function (v) { var d = String(v || '').replace(/\D/g, ''); return d.length === 11 && d.charAt(0) === '1' ? d.slice(1) : d; };
    var isPhone = function (v) { return /^[2-9]\d{2}[2-9]\d{6}$/.test(digits(v)); };
    var isEmail = function (v) { return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(v) && v.length <= 120; };
    var CHECKS = {
      name: function (v) { return v.length >= 2 ? '' : 'Please enter your name.'; },
      business: function (v) { return v.length >= 2 ? '' : 'Please enter your pest control company.'; },
      phone: function (v) { return isPhone(v) ? '' : 'Please enter a 10-digit U.S. phone number, like (555) 123-4567.'; },
      email: function (v) { return isEmail(v) ? '' : 'Please enter an email address, like name@company.com.'; }
    };
    var ICON = '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/></svg>';
    function showIn(f, prefix, name, msg) {
      var input = f.elements[name], err = document.getElementById(prefix + name + '-error');
      if (!input || !err) return;
      if (msg) {
        if (!input.hasAttribute('aria-invalid')) note('callvix_lp_form_error', { form: prefix === 'cvm-' ? 'missed_call_check' : 'booking', field: name, form_place: f.getAttribute('data-place') || undefined });
        input.setAttribute('aria-invalid', 'true');
        err.innerHTML = ICON; err.appendChild(document.createTextNode(msg)); err.hidden = false;
      } else {
        input.removeAttribute('aria-invalid'); err.textContent = ''; err.hidden = true;
      }
    }
    // Screen readers hear an error that appears when a field is left (12 Nov 2026). On "Continue" the first wrong
    // field gets focus instead, and its error is read with it (aria-describedby), so nothing is announced twice.
    var live = document.getElementById('cv3b-field-live');
    function announce(text) { if (!live) return; live.textContent = ''; window.setTimeout(function () { live.textContent = text; }, 60); }

    /* "Did you mean …@gmail.com?" (12 Nov 2026): a hint under the email field for a likely typo in a common address
       (gmial.com, gmail.con). Only a suggestion: the form is never blocked by it, and a tap on it fills the address. */
    var COMMON = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'aol.com', 'icloud.com', 'comcast.net', 'att.net',
      'msn.com', 'live.com', 'me.com', 'mac.com', 'sbcglobal.net', 'verizon.net', 'bellsouth.net', 'cox.net', 'charter.net',
      'ymail.com', 'rocketmail.com', 'protonmail.com', 'earthlink.net', 'frontier.com', 'windstream.net', 'optonline.net'];
    var REAL = ['mail.com', 'email.com', 'gmx.com', 'gmx.us', 'zoho.com', 'att.com', 'me.net', 'live.ca', 'yahoo.ca', 'proton.me'];
    function distance(a, b) {   // edits needed to turn a into b; swapping two neighbours counts as one
      var d = [], i, j;
      for (i = 0; i <= a.length; i++) { d[i] = [i]; }
      for (j = 0; j <= b.length; j++) { d[0][j] = j; }
      for (i = 1; i <= a.length; i++) {
        for (j = 1; j <= b.length; j++) {
          var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
          d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
          if (i > 1 && j > 1 && a.charAt(i - 1) === b.charAt(j - 2) && a.charAt(i - 2) === b.charAt(j - 1)) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        }
      }
      return d[a.length][b.length];
    }
    function suggestEmail(value) {
      var at = value.lastIndexOf('@');
      if (at < 1) return '';
      var local = value.slice(0, at), domain = value.slice(at + 1).toLowerCase();
      if (!domain || COMMON.indexOf(domain) !== -1 || REAL.indexOf(domain) !== -1) return '';
      var best = '', bestD = 3;
      COMMON.forEach(function (c) { var dd = distance(domain, c); if (dd < bestD) { bestD = dd; best = c; } });
      // Short domains are left alone ("ne.com", "abc.com" can be a real business): one slip from 7 letters, two from 9.
      if (best && ((bestD === 1 && domain.length >= 7) || (bestD === 2 && domain.length >= 9))) return local + '@' + best;
      var fixed = domain.replace(/\.(con|cmo|cpm|vom|xom|ocm|comm|coom)$/, '.com').replace(/\.(nte|ner|nett)$/, '.net').replace(/\.(ogr|orgg)$/, '.org');
      return fixed !== domain ? local + '@' + fixed : '';
    }
    function updateHint(emailInput, hint, check) {
      var v = emailInput.value.trim(), s = isEmail(v) || /@[^\s@]+$/.test(v) ? suggestEmail(v) : '';
      if (!s) { hint.hidden = true; hint.textContent = ''; return; }
      hint.textContent = 'Did you mean ';
      var use = document.createElement('button'); use.type = 'button'; use.className = 'cv3b-field__hint-use'; use.textContent = s;
      use.addEventListener('click', function () { emailInput.value = s; hint.hidden = true; hint.textContent = ''; check('email'); emailInput.focus(); });
      hint.appendChild(use); hint.appendChild(document.createTextNode('?'));
      if (hint.hidden) { hint.hidden = false; announce('Did you mean ' + s + '?'); }
    }
    function tidyInputs(emailInput, hint, check, phone) {   // used by all the forms
      if (emailInput && hint) {
        emailInput.addEventListener('blur', function () { updateHint(emailInput, hint, check); });
        emailInput.addEventListener('input', function () { if (!hint.hidden) { hint.hidden = true; hint.textContent = ''; } });
      }
      phone.addEventListener('blur', function () {
        var d = digits(phone.value);
        if (/^\d{10}$/.test(d)) phone.value = '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6);
      });
    }

    /* One submission = one id, reused on every retry and on a second press with the same details, so send.php
       recognises repeats and the conversion is counted once. Different details make a new submission. */
    function fingerprint(form) {
      return ['name', 'business', 'email'].map(function (k) { return form.elements[k].value.trim().toLowerCase(); })
        .concat(digits(form.elements.phone.value)).join('|');
    }
    function readSub() { try { var v = JSON.parse(stored('cvx_lead_sub') || 'null'); return v && v.id && v.fp ? v : null; } catch (e) { return null; } }
    function newId() { return 'lead.' + Date.now().toString(36) + '.' + Math.random().toString(36).slice(2, 8); }

    function payload(form, id) {
      var p = {};
      ['name', 'business', 'email', 'website', 'page_url'].concat(TRACKING).forEach(function (k) { p[k] = (form.elements[k] ? form.elements[k].value : '').trim(); });
      p.phone = digits(form.elements.phone.value);
      // Optional SMS consent (23 Dec 2026): "yes" only when ticked. Saved with the lead; never sent for ad matching.
      p.sms_consent = form.elements.sms_consent && form.elements.sms_consent.checked ? 'yes' : 'no';
      p.first_visit = describeVisit(readVisit('cvx_visit_first'));
      p.latest_visit = describeVisit(readVisit('cvx_visit_latest'));
      p.elapsed_ms = Date.now() - openedAt;
      p.event_id = id;
      return p;
    }
    // One try. Resolves { status, j } for any answer, or { status: 0 } for no answer (network error or ATTEMPT_MS).
    function post(body, idForReceipt) {
      var ctl = typeof AbortController === 'function' ? new AbortController() : null;
      var timer = ctl ? window.setTimeout(function () { ctl.abort(); }, ATTEMPT_MS) : 0;
      return fetch(ENDPOINT, {
        method: 'POST', credentials: 'same-origin', keepalive: true, signal: ctl ? ctl.signal : undefined,
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: body
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          var receipt = r.headers && r.headers.get('X-Callvix-Booking');
          if (receipt && /^[a-f0-9]{64}$/.test(receipt) && r.status === 200 && j && j.ok === true && j.status === 'accepted' && j.submission_id === idForReceipt) {
            store('cvx_booking_receipt', JSON.stringify({ lead: idForReceipt, value: receipt }));
          }
          return { status: r.status, j: j || {} };
        });
      }).catch(function () { return { status: 0, j: {} }; }).then(function (res) { window.clearTimeout(timer); return res; });
    }

    /* Accepted means send.php answered 200 with status "accepted" for this submission id; only then is the lead
       counted and the visitor moved to the calendar. No answer or a server error is retried (same id, so a lost
       "accepted" can't send a second email); a rate-limit answer is not retried. While it retries the visitor is
       told it's still sending; if it still fails, the details stay in the form with a way to reach us. */
    function sendLead(p, onSlow) {
      var body = JSON.stringify(p), tries = 0;
      function attempt() {
        tries++;
        return post(body, p.event_id).then(function (res) {
          var j = res.j;
          if (res.status === 200 && j.ok === true && j.status === 'accepted' && j.submission_id === p.event_id) return 'accepted';
          if (res.status === 400 && j.error === 'invalid') return { invalid: j.fields || [] };
          if (res.status === 400 && j.error === 'rejected') return 'rejected';
          if (res.status === 429) return 'limited';
          if (tries > RETRY_AFTER_MS.length) return 'failed';
          onSlow();
          return new Promise(function (r) { window.setTimeout(r, RETRY_AFTER_MS[tries - 1]); }).then(attempt);
        });
      }
      return attempt();
    }

    function goToCalendar() {
      // Pass previous attribution to Calendly only. Never rewrite a direct GA4 session as a paid one.
      // A new partial tag or click ID supersedes the entire older campaign.
      var returning = !TRACKING.some(function (k) { return query[k]; });
      var previous = returning && readVisit('cvx_visit_latest');
      var handoff = {};
      if (previous && previous.utm_campaign !== 'test-lead-ignore' && previous.ts <= Date.now()) {
        UTM.forEach(function (k) {
          if (typeof previous[k] === 'string' && previous[k]) handoff[k] = previous[k].slice(0, 200);
        });
      }
      store('cvx_calendar_return', JSON.stringify(handoff));
      location.assign(SCHEDULE + utmQuery());
    }
    var counted = {};                        // the same rule as cvx_lp_lead_ids when the browser blocks storage
    function countLead(p, place) {
      // Once per accepted submission id (a second press with the same details goes straight to the calendar).
      var ids = (stored('cvx_lp_lead_ids') || '').split(' ');
      if (counted[p.event_id] || ids.indexOf(p.event_id) !== -1) { window.setTimeout(goToCalendar, 0); return; }
      counted[p.event_id] = true;
      store('cvx_lp_lead_ids', ids.concat(p.event_id).join(' ').trim());
      // The page shares its data layer with multiple Google containers. Only the
      // container running both Ads tags can finish the handoff early.
      var left = false, finished = false, graceElapsed = false;
      function leave() {
        if (left) return;
        left = true;
        goToCalendar();
      }
      function onTagsComplete(container) {
        if (container !== 'GTM-PJFS7HV5') return;
        finished = true;
        if (graceElapsed) leave();
      }
      // Allow requests to start even when a tag reports completion synchronously.
      window.setTimeout(function () { graceElapsed = true; if (finished) leave(); }, 350);
      window.setTimeout(leave, 1800); // Navigation is independent of tracking availability.
      try {
        var ud = { phone_number: '+1' + p.phone }; if (p.email) ud.email = p.email.toLowerCase();
        (window.dataLayer = window.dataLayer || []).push({ user_data: ud });
        record('callvix_booking_step', { booking_step: 'details_sent', cta_location: lastCta, form_place: place });
        record('generate_lead', { cta_location: lastCta, event_id: p.event_id, form_place: place }, { eventCallback: onTagsComplete, eventTimeout: 1700 });
        noteLeadType('booking');
        window.dataLayer.push({ user_data: undefined });
      } catch (e) { /* measurement must never block the visitor */ }
    }

    /* ---------------- the booking form, once per copy ---------------- */
    function attach(form) {
      var prefix = form.id.replace(/form$/, ''), place = form.getAttribute('data-place') || 'hero';
      var submit = document.getElementById(prefix + 'submit'), alertBox = document.getElementById(prefix + 'form-alert');
      var title = document.getElementById(prefix + 'lead-title'), intro = document.getElementById(prefix + 'lead-intro');
      form.noValidate = true;                // the script's own messages replace the browser's bubbles
      form.elements.page_url.value = pageUrl;
      TRACKING.forEach(function (k) { if (form.elements[k]) form.elements[k].value = (query[k] || '').slice(0, 200); });

      // details_started: the visitor's own first click, tap or tab into the form. The focus a booking button puts on
      // the first field (mouse and keyboard users) is not counted, so it no longer fires for people who never use the form.
      // Once per page view, whichever copy is used first.
      function markStarted() {
        if (formStarted) return;
        formStarted = true;
        record('callvix_booking_step', { booking_step: 'details_started', cta_location: lastCta, form_place: place });
      }
      form.addEventListener('focusin', function () { if (!autoFocus) markStarted(); });
      form.addEventListener('pointerdown', markStarted);
      // details_edited: the first time a visible field actually gets a value (typing, paste or autofill).
      form.addEventListener('input', function (e) {
        var t = e.target;
        // The optional SMS checkbox always has a value, so ticking it never counts as typing details (23 Dec 2026).
        if (!t || t.type === 'hidden' || t.type === 'checkbox' || t.name === 'website' || !String(t.value || '').trim()) return;
        markStarted();
        if (formEdited) return;
        formEdited = true;
        record('callvix_booking_step', { booking_step: 'details_edited', cta_location: lastCta, form_place: place });
      });

      function show(name, msg) { showIn(form, prefix, name, msg); }
      function check(name) { var msg = CHECKS[name](form.elements[name].value.trim()); show(name, msg); return !msg; }
      Object.keys(CHECKS).forEach(function (name) {
        var input = form.elements[name];
        // Checked when the visitor leaves a field (never on each keystroke); an error clears as soon as it's fixed.
        input.addEventListener('blur', function () {
          if (!input.value.trim() && !input.hasAttribute('aria-invalid')) return;
          var wasWrong = input.hasAttribute('aria-invalid');
          if (!check(name) && !wasWrong) announce(CHECKS[name](input.value.trim()));
        });
        input.addEventListener('input', function () { if (input.hasAttribute('aria-invalid')) check(name); });
      });
      tidyInputs(form.elements.email, document.getElementById(prefix + 'email-hint'), check, form.elements.phone);

      function say(text) { alertBox.textContent = text; alertBox.hidden = !text; }
      function ready(label) { busy = false; submit.disabled = false; submit.removeAttribute('aria-busy'); submit.textContent = label || 'Continue to pick a time'; }

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (busy) { if (!submit.disabled) say('Still sending your details. Please keep this page open.'); return; }   // the other copy is sending
        var bad = Object.keys(CHECKS).filter(function (name) { return !check(name); });
        if (bad.length) { form.elements[bad[0]].focus(); return; }
        var fp = fingerprint(form), sub = readSub();
        if (!sub || sub.fp !== fp) { sub = { id: newId(), fp: fp, done: false }; store('cvx_lead_sub', JSON.stringify(sub)); }
        var name = form.elements.name.value.trim();
        store('cvx_lead_first', name.split(/\s+/)[0].slice(0, 40));
        store('cvx_lead_name', name.slice(0, 80));
        store('cvx_lead_email', form.elements.email.value.trim().slice(0, 120));
        var p = payload(form, sub.id);
        if (sub.done) { store('lead_ok', '1'); countLead(p, place); return; }   // already accepted: no second send
        busy = true; say('');
        submit.disabled = true; submit.setAttribute('aria-busy', 'true'); submit.textContent = 'Sending…';
        var slow = function () { say('Still sending your details. Please keep this page open.'); };
        var slowTimer = window.setTimeout(slow, SLOW_MS);   // a slow answer, or a retry, shows the same message
        sendLead(p, slow).then(function (outcome) {
          window.clearTimeout(slowTimer);
          if (outcome === 'accepted') {
            sub.done = true; store('cvx_lead_sub', JSON.stringify(sub));
            say(''); submit.textContent = 'Sent. Opening the calendar…';
            store('lead_ok', '1');             // the calendar page lets this tab in from now on
            copies.forEach(function (c) { if (c.form !== form) c.finish(); });
            countLead(p, place);
            return;
          }
          if (outcome && outcome.invalid) {
            // The server disagreed with a field: show it and keep everything the visitor typed.
            var fields = outcome.invalid.filter(function (f) { return CHECKS[f]; });
            fields.forEach(function (f) { show(f, CHECKS[f]('') || 'Please check this field.'); });
            say(fields.length ? '' : 'Something didn’t go through. Please check your details and try again.');
            ready();
            if (fields.length) form.elements[fields[0]].focus();
            return;
          }
          if (outcome === 'rejected') { store('lead_ok', '1'); goToCalendar(); return; }   // spam check: no lead, no conversion
          if (outcome === 'limited') {
            say('We’ve had several requests from your connection in the last hour, so this one didn’t go through. Your details are still here: please try again later, or call us at ' + PHONE + '.');
            ready('Try again');
            return;
          }
          say('We couldn’t send your details just now. They’re still here: please press “Try again” in a minute, or call us at ' + PHONE + '.');
          ready('Try again');
        });
      });

      /* Finished state: shown instead of the form in the copy that wasn't used, and in both when the visitor comes back to
         this page (refresh, back button). Nothing is sent or counted by it. */
      var box = null;
      function finish() {
        var sub = readSub(), booked = !!sub && stored('cvx_lp_booked') === sub.id;
        if (!box) {
          box = document.createElement('div'); box.className = 'cv3b-saved'; box.id = prefix + 'saved'; box.tabIndex = -1;
          title.after(box);
        }
        box.innerHTML = '<p></p>'; box.hidden = false;
        box.firstChild.textContent = booked ? 'You’re booked. Your calendar invite is on its way to your email, with the time and how to join the call.' : 'Your details are saved. Pick a time that suits you.';
        if (!booked) {
          var go = document.createElement('a'); go.className = 'btn btn--book'; go.href = SCHEDULE; go.textContent = 'Pick a time';
          go.addEventListener('click', function (e) { if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); goToCalendar(); } });
          box.appendChild(go);
        }
        var again = document.createElement('button'); again.type = 'button'; again.className = 'cv3b-saved__again'; again.textContent = 'Use different details';
        again.addEventListener('click', function () { copies.forEach(function (c) { c.reopen(); }); form.elements.name.focus(); });
        box.appendChild(again);
        form.hidden = true; if (intro) intro.hidden = true;
      }
      function reopen() { if (box) box.hidden = true; form.hidden = false; if (intro) intro.hidden = false; say(''); ready(); }
      copies.push({ form: form, finish: finish, reopen: reopen });
    }
    Array.prototype.forEach.call(document.querySelectorAll('#cv3b-form, #cv3b2-form'), attach);
    function showFinished() { var sub = readSub(); if (sub && sub.done && stored('lead_ok') === '1') copies.forEach(function (c) { c.finish(); }); }
    showFinished();
    window.addEventListener('pageshow', function (e) { if (e.persisted) showFinished(); });   // back button: the page comes back as it was left

    /* ---------------- missed-call check (27 Dec 2026, owner brief) ----------------
       The second form. It shares sendLead (retries, one id per submission) with the booking form, but keeps its own id,
       never sets lead_ok or opens the calendar, and never sends callvix_booking_step, so the booking funnel stays clean. */
    var checkForm = $('#cvm-form');
    if (checkForm) (function () {
      var CTA = 'missed_call_check';
      var card = $('#start-card') || $('#missed-call-check'), title = $('#cvm-title'), done = $('#cvm-done');
      var tabs = $('#start-tabs');
      /* The two tabs (29 Dec 2026). Without this script both forms show and the tab buttons stay hidden. */
      function pick(id, focus) {
        if (!tabs) return;
        Array.prototype.forEach.call(tabs.children, function (t) {
          var on = t.id === id;
          t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
          document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
          if (on && focus) t.focus();
        });
      }
      if (tabs) {
        tabs.hidden = false; pick('tab-book');
        tabs.addEventListener('click', function (e) { var t = e.target.closest('[role=tab]'); if (t) pick(t.id); });
        tabs.addEventListener('keydown', function (e) {
          var id = { ArrowLeft: 1, ArrowRight: 1 }[e.key] ? (e.target.id === 'tab-book' ? 'tab-check' : 'tab-book') : e.key === 'Home' ? 'tab-book' : e.key === 'End' ? 'tab-check' : '';
          if (id) { e.preventDefault(); pick(id, true); }
        });
        // Links and old ads that point at #missed-call-check open its tab, with the form (not only the section) in view.
        var fromHash = function () { if (location.hash === '#missed-call-check') { pick('tab-check'); card.scrollIntoView({ behavior: 'instant', block: 'start' }); } };
        fromHash(); window.addEventListener('hashchange', fromHash);
        // Once the page has loaded the browser scrolls to the section itself; put the form back in view, unless the visitor has moved.
        var moved = false;
        ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (n) { window.addEventListener(n, function () { moved = true; }, { passive: true, once: true }); });
        window.addEventListener('load', function () { window.setTimeout(function () { if (!moved) fromHash(); }, 60); });
      }
      var button = $('#cvm-submit'), alertLine = $('#cvm-form-alert'), sending = false;
      var el = checkForm.elements, LABEL = button.textContent;
      var RULES = {
        name: CHECKS.name, business: CHECKS.business, phone: CHECKS.phone,
        busy_hours: function (v) { return v ? '' : 'Please choose when your phone is busiest.'; },
        email: CHECKS.email
      };
      checkForm.noValidate = true;
      el.page_url.value = pageUrl;
      TRACKING.forEach(function (k) { if (el[k]) el[k].value = (query[k] || '').slice(0, 200); });

      function verify(name) { var msg = RULES[name](el[name].value.trim()); showIn(checkForm, 'cvm-', name, msg); return !msg; }
      Object.keys(RULES).forEach(function (name) {
        var input = el[name];
        input.addEventListener('blur', function () {
          var wasWrong = input.hasAttribute('aria-invalid');
          if (!input.value.trim() && !wasWrong) return;
          if (!verify(name) && !wasWrong) announce(RULES[name](input.value.trim()));
        });
        input.addEventListener('input', function () { if (input.hasAttribute('aria-invalid')) verify(name); });
      });
      tidyInputs(el.email, $('#cvm-email-hint'), verify, el.phone);

      // The browser's time zone goes with the answer (29 Dec 2026), so nobody has to type it. No zone = an optional field.
      var zone = '', zoneLine = $('#cvm-zone');
      try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* old browser */ }
      if (zone) { zoneLine.textContent = 'Times are in your time zone: ' + (zoneName(zone) || zone.replace(/_/g, ' ')); zoneLine.hidden = false; }
      else $('#cvm-zone-field').hidden = false;
      // "America/Chicago" reads as "Central Time". Only the line on the page changes; the request carries the same value as before.
      function zoneName(tz) {
        try {
          var name = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longGeneric' }).formatToParts(new Date())
            .filter(function (x) { return x.type === 'timeZoneName'; })[0].value;
          return /^(GMT|UTC)/.test(name) ? '' : name;
        } catch (e) { return ''; }             // older browsers don't know "longGeneric"
      }
      function busyHours() {
        var where = zone || el.time_zone.value.trim();
        return el.busy_hours.value + (where ? ', ' + where : '');
      }

      function finish(focus) {
        checkForm.hidden = true; done.hidden = false;
        if (focus) done.focus();
      }
      // A refresh after success shows the same message, not an empty form (nothing is sent or counted again).
      if (stored('cvx_check_done') === '1') { finish(false); pick('tab-check'); }

      document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('[data-cvm-open]');
        if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        record('callvix_cta_click', { cta_location: CTA });
        pick('tab-check');
        card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
        (!done.hidden ? done : touchOnly ? title : el.name).focus({ preventScroll: true });   // same rule as the booking buttons
      });

      function countCheck(p) {
        var ids = (stored('cvx_lp_lead_ids') || '').split(' ');
        if (ids.indexOf(p.event_id) !== -1) return;
        store('cvx_lp_lead_ids', ids.concat(p.event_id).join(' ').trim());
        try {
          (window.dataLayer = window.dataLayer || []).push({ user_data: { phone_number: '+1' + p.phone, email: p.email.toLowerCase() } });
          record('generate_lead', { cta_location: CTA, event_id: p.event_id, lead_type: CTA });
          noteLeadType(CTA);
          window.dataLayer.push({ user_data: undefined });
        } catch (e) { /* measurement must never block the visitor */ }
      }
      function tell(text) { alertLine.textContent = text; alertLine.hidden = !text; }
      function reset(label) { sending = false; button.disabled = false; button.removeAttribute('aria-busy'); button.textContent = label || LABEL; }

      checkForm.addEventListener('submit', function (e) {
        e.preventDefault();
        if (sending) return;
        var bad = Object.keys(RULES).filter(function (name) { return !verify(name); });
        if (bad.length) { el[bad[0]].focus(); return; }
        var p = {};
        ['lead_type', 'name', 'business', 'busy_hours', 'email', 'website', 'page_url'].concat(TRACKING).forEach(function (k) { p[k] = el[k].value.trim(); });
        p.phone = digits(el.phone.value);
        p.busy_hours = busyHours();            // "Mornings (8 to 11 am), America/Chicago"
        p.first_visit = describeVisit(readVisit('cvx_visit_first'));
        p.latest_visit = describeVisit(readVisit('cvx_visit_latest'));
        p.elapsed_ms = Date.now() - openedAt;
        // Same details after a failure = same id, so a lost "accepted" can't send a second email.
        var fp = [p.name, p.business, p.busy_hours, p.email, p.phone].join('|').toLowerCase(), sub = null;
        try { sub = JSON.parse(stored('cvx_check_sub') || 'null'); } catch (err) { /* start again */ }
        if (!sub || sub.fp !== fp) { sub = { id: newId(), fp: fp }; store('cvx_check_sub', JSON.stringify(sub)); }
        p.event_id = sub.id;
        sending = true; tell('');
        button.disabled = true; button.setAttribute('aria-busy', 'true'); button.textContent = 'Sending…';
        var slow = function () { tell('Still sending your request. Please keep this page open.'); };
        var slowTimer = window.setTimeout(slow, SLOW_MS);
        sendLead(p, slow).then(function (outcome) {
          window.clearTimeout(slowTimer);
          if (outcome === 'accepted') {
            tell(''); reset(); store('cvx_check_done', '1');
            try { sessionStorage.removeItem('cvx_check_sub'); } catch (err) { /* private mode */ }
            countCheck(p); finish(true);
            return;
          }
          if (outcome && outcome.invalid) {
            var fields = outcome.invalid.filter(function (f) { return RULES[f]; });
            fields.forEach(function (f) { showIn(checkForm, 'cvm-', f, RULES[f]('') || 'Please check this field.'); });
            tell(fields.length ? '' : 'Something didn’t go through. Please check your details and try again.');
            reset();
            if (fields.length) el[fields[0]].focus();
            return;
          }
          tell(outcome === 'limited'
            ? 'We’ve had several requests from your connection in the last hour, so this one didn’t go through. Your details are still here: please try again later, or call us at ' + PHONE + '.'
            : 'We couldn’t send your request just now. Your details are still here: please press “Try again” in a minute, or call us at ' + PHONE + '.');
          reset('Try again');
        });
      });
    }());
  }

  /* ---------------- owner-supplied phone number and start time (LP_CONFIG) ---------------- */
  function phoneOpen(cfg, now) {
    if (!cfg.enabled || !cfg.display || !/^\+1\d{10}$/.test(cfg.e164)) return false;
    try {
      var part = {};
      new Intl.DateTimeFormat('en-US', { timeZone: cfg.tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
        .formatToParts(now).forEach(function (x) { part[x.type] = x.value; });
      var day = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(part.weekday) + 1, time = part.hour + ':' + part.minute;
      return cfg.days.indexOf(day) !== -1 && time >= cfg.start && time < cfg.end;
    } catch (e) { return false; }              // the time can't be read: show nothing rather than a number nobody answers
  }
  (function () {
    var cfg = LP_CONFIG.phone, shown = [];
    if (cfg.enabled) {
      var link = function (label, cls) {
        var a = document.createElement('a');
        a.href = 'tel:' + cfg.e164; a.textContent = label; if (cls) a.className = cls;
        return a;
      };
      var place = function (node, parent, before) { if (parent) { parent.insertBefore(node, before || null); shown.push(node); } };
      var refresh = function () {
        var open = phoneOpen(cfg, new Date());
        if (open === shown.length > 0) return;
        if (!open) { shown.forEach(function (n) { n.remove(); }); shown = []; return; }
        var nav = $('.cv3b-header nav'), bar = $('#cv3b-sticky'), line = document.createElement('p');
        if (nav) place(link('Call ' + cfg.display, 'nav-link'), nav, $('.btn', nav));
        var call = link('Call', 'link'); call.setAttribute('aria-label', 'Call ' + cfg.display);
        if (bar) place(call, bar, $('.btn', bar));
        line.className = 'lp-call';
        line.appendChild(document.createTextNode('Rather talk now? ')); line.appendChild(link('Call ' + cfg.display));
        line.appendChild(document.createTextNode('. A real person answers.'));
        if (form) place(line, form.parentNode, form);
      };
      refresh(); window.setInterval(refresh, 30000);
    }
    var setup = LP_CONFIG.setupTime, last = Array.prototype.slice.call(document.querySelectorAll('#faq details')).pop();
    if (setup.enabled && setup.text && last) {
      var d = document.createElement('details'), s = document.createElement('summary'), t = document.createElement('p');
      s.textContent = 'How fast can we start?'; t.textContent = setup.text;
      d.appendChild(s); d.appendChild(t); last.after(d);
    }
  }());

  /* ---------------- phone-only sticky button ---------------- */
  var observeBook = function () { /* set below when the bar runs */ };
  var sticky = $('#cv3b-sticky'), heroCta = $('#cv3b-hero-cta'), bookSection = $('#book');
  if (sticky && heroCta && bookSection && 'IntersectionObserver' in window && window.matchMedia) {
    var phoneMq = window.matchMedia('(max-width: 899px)');   // the widths where the page is one column
    var heroGone = false, bookingReached = false, otherCtaVisible = 0;
    var update = function () {
      var a = document.activeElement, typing = !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
      var showBar = phoneMq.matches && heroGone && !bookingReached && !typing && otherCtaVisible === 0;
      if (sticky.hidden === showBar) sticky.hidden = !showBar;
      root.classList.toggle('cv3b-has-sticky', showBar);
    };
    new IntersectionObserver(function (entries) {
      var en = entries[entries.length - 1];
      heroGone = !en.isIntersecting && en.boundingClientRect.bottom <= 0;
      update();
    }).observe(heroCta);
    new IntersectionObserver(function (entries) {
      var en = entries[entries.length - 1];
      bookingReached = en.isIntersecting;      // the form card sits in the first screen; once it is passed the bar may show
      update();
    }).observe(bookSection);
    /* no second, identical button on screen: the bar steps aside while another booking button is visible */
    var others = Array.prototype.filter.call(document.querySelectorAll('[data-cv3b-book]'), function (el) { return !sticky.contains(el) && el !== heroCta && !el.closest('.cv3b-header'); });
    if (others.length) {
      var seen = new Set();
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) seen.add(en.target); else seen.delete(en.target); });
        otherCtaVisible = seen.size; update();
      });
      others.forEach(function (el) { io.observe(el); });
      observeBook = function (el) { io.observe(el); };
      // The bar also offers the missed-call check, so it waits for that button to leave too, and never covers its form.
      // The card with the two forms, or the whole section when there is no such card; and the footer, the end of the page.
      [$('#cvm-hero-cta'), $('#start-card') || $('#missed-call-check'), $('footer')].forEach(function (el) { if (el) io.observe(el); });
    }
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', function () { window.setTimeout(update, 0); });
    if (phoneMq.addEventListener) phoneMq.addEventListener('change', update);
  }

  /* ---------------- page behaviour: buttons and questions (29 Dec 2026) ---------------- */
  function ctaOf(a) {
    var href = a.getAttribute('href') || '';
    return a.hasAttribute('data-cv3b-book') ? 'book' : a.hasAttribute('data-cvm-open') ? 'check' : href === '#pricing' ? 'pricing'
      : href.indexOf('tel:') === 0 ? 'phone' : href.indexOf('mailto:') === 0 ? 'email' : '';
  }
  function placeOf(a) {
    var spots = [['.cv3b-sticky', 'sticky'], ['.cv3b-header', 'header'], ['footer', 'footer'], ['#cv3b-video', 'video']];
    for (var i = 0; i < spots.length; i++) if (a.closest(spots[i][0])) return spots[i][1];
    var s = a.closest('section');
    return !s ? 'other' : s.classList.contains('hero') ? 'hero' : s.id || 'other';
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'), cta = a && ctaOf(a);
    if (cta) note('callvix_lp_cta_click', { cta: cta, location: placeOf(a) });
    var q = e.target.closest && e.target.closest('#faq summary');
    if (q && !q.parentNode.open) note('callvix_lp_faq_open', { question: q.textContent.trim() });
  });

  /* ---------------- explainer video ---------------- */
  if (LP_VIDEO) {
    var vtpl = document.getElementById('cv3b-tpl-video'), slot = $('#cv3b-video-slot');
    if (vtpl && slot) {
      slot.appendChild(vtpl.content.cloneNode(true));
      var frame = $('[data-cv3b-vid]'), facade = frame && $('.cv3b-video__facade', frame), played = false;
      var reached = {};
      var progress = function (pct) { if (!reached[pct]) { reached[pct] = 1; record('callvix_video_progress', { video_percent: String(pct) }); } };
      var markPlay = function () { if (!played) { played = true; record('callvix_video_play'); note('callvix_lp_video_play'); } };

      /* When the video ends: a booking panel over the player (instead of YouTube's end screen of suggestions).
         "Watch again" closes it and restarts the video. */
      var endPanel = null;
      function showEndPanel(replay) {
        if (!endPanel) {
          endPanel = document.createElement('div'); endPanel.className = 'cv3b-video__end';
          endPanel.setAttribute('role', 'group'); endPanel.setAttribute('aria-label', 'Book a call');
          endPanel.innerHTML = '<p class="cv3b-video__end-title">Ready to set this up for your calls?</p>' +
            '<a class="cv3b-btn" href="#book" data-cv3b-book data-cta="video_end">Book a 20-minute call<svg class="cv3b-ico" aria-hidden="true" focusable="false"><use href="#i-arrow"/></svg></a>' +
            '<button class="cv3b-video__again" type="button">Watch again</button>';
          frame.appendChild(endPanel);
          observeBook(endPanel.querySelector('[data-cv3b-book]'));
        }
        endPanel.querySelector('.cv3b-video__again').onclick = function () { endPanel.hidden = true; replay(); };
        endPanel.hidden = false;
      }

      /* The video plays from YouTube (unlisted, privacy-enhanced youtube-nocookie.com player). Our own host was too
         slow and uneven for iPhone Safari, which never started the self-hosted file (28 Oct 2026).
         One tap: YouTube's player loads (without playing) when the video comes within about a screen of view, so the
         visitor's first tap lands on YouTube's own play button. iPhone Safari only allows sound from a tap on the player
         itself; tapping our cover first would need a second tap. Nothing from YouTube loads at page load. If the visitor
         taps our cover before that (or the browser has no IntersectionObserver), the player loads and starts on that tap.
         If YouTube errors or can't load in 8 s, the self-hosted MP4 is shown instead (playing only after a tap). */
      var YT_ID = 'nQgnjTaxi8A';
      var requested = false, started = false;
      function loadYouTube(autoplay) {
        if (requested) return;
        requested = true;
        var holder = document.createElement('div'); holder.className = 'cv3b-video__player cv3b-video__yt';
        frame.replaceChildren(holder);
        var timer = window.setTimeout(function () { if (!started) showSelfHosted(autoplay); }, 8000);
        function build() {
          if (started || !frame.contains(holder)) return;
          started = true; window.clearTimeout(timer);
          var poll = null;
          new window.YT.Player(holder, {
            host: 'https://www.youtube-nocookie.com', videoId: YT_ID, width: '100%', height: '100%',
            playerVars: { autoplay: autoplay ? 1 : 0, playsinline: 1, rel: 0, modestbranding: 1, cc_load_policy: 0 },
            events: {
              onReady: function (e) { if (autoplay) try { e.target.playVideo(); } catch (x) { /* iPhone may want a tap on YouTube's own button */ } },
              onError: function () { if (frame.contains(holder) || frame.querySelector('iframe')) showSelfHosted(false); },
              onStateChange: function (e) {
                var p = e.target;
                if (e.data === 1) {
                  markPlay();
                  if (!poll) poll = window.setInterval(function () { try { var d = p.getDuration(); if (d && p.getCurrentTime() / d >= 0.5) progress(50); } catch (x) { /* player gone */ } }, 1000);
                } else if (e.data === 0) {
                  progress(50); progress(100); if (poll) { window.clearInterval(poll); poll = null; }
                  showEndPanel(function () { try { p.seekTo(0); p.playVideo(); } catch (x) { /* player gone */ } });
                }
              }
            }
          });
        }
        if (window.YT && window.YT.Player) { build(); return; }
        var prev = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = function () { if (prev) try { prev(); } catch (x) { /* other page code */ } build(); };
        var s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.async = true;
        s.onerror = function () { if (!started) { window.clearTimeout(timer); showSelfHosted(autoplay); } };
        document.head.appendChild(s);
      }
      if (facade) facade.addEventListener('click', function () { loadYouTube(true); });
      if (facade && 'IntersectionObserver' in window) {
        var near = new IntersectionObserver(function (entries) {
          if (entries[0].isIntersecting) { near.disconnect(); loadYouTube(false); }
        }, { rootMargin: '600px 0px' });
        near.observe(frame);
      }

      function showSelfHosted(autoplay) {
        started = true;
        var VID = '/pest-control-answering-service/assets/video/callvix-lp-video';
        var v = document.createElement('video');
        v.controls = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'none';
        v.poster = '/pest-control-answering-service/assets/video/callvix-lp-poster.jpg';
        v.className = 'cv3b-video__player';
        v.setAttribute('aria-label', 'Video: how a call is handled'); // the line under the video was removed (owner, 14 Dec 2026)
        /* captions are burned into the picture, so the VTT track is listed but off by default (no "default" attribute) */
        /* MP4 (H.264/AAC) first: every phone plays it, including older iPhones that may accept WebM and then fail to decode it */
        v.innerHTML = '<source src="' + VID + '.mp4" type="video/mp4"><source src="' + VID + '.webm" type="video/webm"><track kind="captions" src="' + VID + '.vtt" srclang="en" label="English">';
        frame.replaceChildren(v);
        v.addEventListener('play', markPlay);
        v.addEventListener('timeupdate', function () { if (v.duration && v.currentTime / v.duration >= 0.5) progress(50); });
        v.addEventListener('ended', function () { progress(50); progress(100); showEndPanel(function () { v.currentTime = 0; v.play(); }); });
        if (autoplay) { var pl = v.play(); if (pl && pl.catch) pl.catch(function () { /* the visitor can press play on the native controls */ }); }
      }
    }
  }
}());
