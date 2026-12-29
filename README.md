# Callvix Solutions — Website

A fast, static website (plain HTML/CSS/JS — no build step, no dependencies, no database).

## What's in here

```
index.html            Home
services.html          How It Works
pricing.html            Pricing (flat per-call model + cost comparison)
about.html              Why Callvix (differentiators + delivery model)
faq.html                FAQ (FAQ schema for Google / AI answer boxes)
contact.html            Contact + message form
404.html                Custom "page not found"
blog/index.html          Resource hub
blog/*.html              3 cornerstone SEO/GEO articles
css/style.css            All styling (warm/human design system)
js/main.js               Mobile menu + FAQ accordion
assets/                   Logo, favicons, photography, representative avatars
.htaccess                Redirects, HTTPS, clean URLs, caching, security headers
robots.txt               Allows search engines + AI crawlers
sitemap.xml               Page list for search engines
llms.txt                  Structured summary for AI engines (ChatGPT, Perplexity, Claude)
```

---

## 1. Contact form — CONFIGURED ✅

Since 27 Oct 2026 `/contact` posts to **`/contact-send.php`** on this server (Formspree retired), which emails each
enquiry to chris@callvixsupport.com (`cvx_recipient()` in that file) with the subject "New website enquiry: <company>".
Nothing is stored on the server. Spam protection: allowed origin only, the hidden `_gotcha` honeypot, a minimum
3 seconds on the form (`elapsed_ms`), field validation and 5 requests per address per hour. With JavaScript,
`js/main.js` sends the form with fetch() and moves the visitor to `/thank-you`, where `generate_lead` fires; without
it the form posts normally and gets a 303 to `/thank-you`.

**Where they came from** (owner-approved 6 Nov 2026): `js/main.js` keeps, in the visitor's own browser, how this
visit started (entry page, referring site name, ad or campaign tags, pages viewed; sessionStorage
`cvx_visit_session`) and the first and latest ad-tagged visits for 90 days (localStorage `cvx_visit_first` /
`cvx_visit_latest`, the same keys as the landing page, so a landing-page ad click is named on a later contact
enquiry). Only the contact form sends them; the email gets a "Where they came from" section after the message,
plus the browser and system from the User-Agent (no IP address). The fields are optional and never reject an
enquiry. It works even when GA4 and Clarity are blocked, because it is the site's own script.
Checks: `scripts/contact-source.test.mjs`; the real PHP in `_callvix-live-tools/php-wasm/contact-php-check.mjs`;
the whole flow in Chrome and Safari in `_callvix-live-tools/php-wasm/contact-source-flow.mjs`.
After changing `js/main.js`, raise `?v=` on its tag on every main-site page (`scripts/round16.test.mjs` checks it).

---

## 2. Analytics — what's already wired up

**Google Tag Manager is installed on every page** using your existing container:

```
GTM-PJFS7HV5
```

This is the same container ID your old WordPress site used. Because your Google
Analytics 4 property is configured *inside* that GTM container, **GA4 keeps
reporting automatically** once the new site is live — nothing to reconfigure.

### After you go live, verify it:
1. Open **[tagmanager.google.com](https://tagmanager.google.com)** → your container → **Preview**,
   enter `https://callvixsolutions.com`, and confirm tags fire.
2. Open **Google Analytics → Reports → Realtime** and load your site — you should appear.

### Google Search Console (important)
Your old site was verified in Search Console. After launch:
1. Go to **[search.google.com/search-console](https://search.google.com/search-console)**.
2. Confirm the property is still verified. If verification was done by **DNS record**
   or **Google Analytics/Tag Manager**, it will keep working. If it used an
   **HTML file** or **meta tag**, you'll need to re-verify — easiest is to pick
   *Google Tag Manager* as the verification method, since GTM is already installed.
3. Go to **Sitemaps** and submit: `https://callvixsolutions.com/sitemap.xml`
4. Under **Indexing → Pages**, watch for the old URLs redirecting correctly
   (they're 301-redirected — see section 4).

### Click events and their two location parameters

`js/main.js` pushes four events to the dataLayer: `phone_click`, `email_click`,
`calendly_click` and `generate_lead`. One GTM trigger (a regex on the event name)
fires one GA4 event tag, which forwards `page_path`, `link_location` and
`cta_location`. Both are registered in GA4 as event-scoped custom dimensions.

| Parameter | What it means | Values |
|---|---|---|
| `link_location` | Where on the page the link sits. Coarse and structural, so it stays comparable over time. Sent with every click event. | `header`, `mobile_nav`, `footer`, `cta_band`, `hero`, `article_body`, `body` |
| `cta_location` | Which call to action it was. Sent with `calendly_click` and `generate_lead`. Read from the nearest `data-cta-location` attribute; where there is none it equals `link_location`. | `hero_primary`, `hero_secondary`, `pricing`, `works_with`, `faq`, `closing_primary`, `closing_secondary`, `contact_calendly`, `contact_form`, plus any `link_location` value |

To name a new call to action, add `data-cta-location="..."` to the link (or to a
wrapper around several links). Do not change what `link_location` returns.

**There is a second thing called `cta_location`, and it is not this one.** A custom
HTML tag in the GTM container rewrites every Calendly link on the page and adds a
`cta_location` **URL query parameter** so that Calendly's own reports show where a
booking started. It picks its value by position, in its own vocabulary:
`home_hero`, `<page>_header`, `<page>_footer`, `<page>_body_cta` (for example
`pricing_header`). That value travels to Calendly in the link. It never reaches the
dataLayer or GA4, and the dataLayer `cta_location` above never reaches Calendly.
The two share a name only. When comparing a GA4 report with a Calendly report,
do not expect the values to match.

The campaign page (`/pest-control-answering-service/`, section 9) has its own scripts and pushes its own
events (`callvix_cta_click`, `callvix_booking_step`, `generate_lead`, `callvix_video_play`; its calendar
page `/schedule/` pushes `callvix_meeting_booked`). Only that flow reports a completed booking; on the
main site a Calendly link opens in a new tab and is recorded as a click.

---

## 3. Session recording & heatmaps — free option

**Microsoft Clarity** is genuinely free with **unlimited** sessions, recordings,
heatmaps, and rage-click/dead-click detection. (Hotjar's free plan caps you at a
few thousand sessions; Clarity doesn't.)

The snippet is already in every page, commented out. To turn it on:

1. Sign up at **[clarity.microsoft.com](https://clarity.microsoft.com)** with your Microsoft/Google account.
2. **+ New project** → name `Callvix` → website `callvixsolutions.com`.
3. Copy your **Project ID** (a short code like `k4n2p9xyz`).
4. In every `.html` file, find the Clarity block near the top and:
   - delete the line `<!-- Microsoft Clarity — FREE unlimited ... replace CLARITY_PROJECT_ID with it.`
   - delete the closing `-->` a few lines below it
   - replace `CLARITY_PROJECT_ID` with your real Project ID

   *(Or simply tell me your Project ID and I'll enable it across all pages.)*

**Even easier alternative:** add Clarity as a tag inside Google Tag Manager
instead — then it's one setup in GTM and no file edits at all.

---

## 4. SEO: the old URLs are redirected (don't skip this)

Your old WordPress pages are indexed by Google. `.htaccess` 301-redirects them to
the new pages so you keep those rankings:

| Old URL | New URL |
|---|---|
| `/about-us/` | `/about.html` |
| `/why-egypt/` | `/about.html` |
| `/landing/` | `/services.html` |
| `/pricing/` | `/pricing.html` |
| `/contact-us/` | `/contact.html` |
| `/home/` | `/` |
| `/sitemap_index.xml` | `/sitemap.xml` |

`.htaccess` also forces HTTPS, enables clean URLs (`/pricing` works as well as
`/pricing.html`), turns on compression and browser caching, and sets security headers.

> **Important:** `.htaccess` starts with a dot, so it's hidden by default. In
> Hostinger's File Manager enable **Settings → Show hidden files** before
> uploading, or it will silently be left out and the redirects won't work.

---

## 5. Design versions & rollback

The current warm/human design is live on `main`. The previous dark-navy version
is preserved:
- git branch `v1-design` and tag `v1-design-backup`
- folder copy: `callvix-v1-backup/`

Roll back with: `git checkout v1-design -- .` then commit.

There is also a full backup of the **old WordPress site** (public pages, CSS,
images) at `callvix-LIVE-SITE-BACKUP-2026-07-23/` on the Desktop. Note that a
public crawl does **not** include the WordPress database — take a full
Files + Database backup from **hPanel → Files → Backups** before replacing the site.

---

## 6. Publishing to Hostinger

1. **Back up first:** hPanel → **Files → Backups** → *Create new backup*, then
   download both the **Files** and **Database** backups.
2. hPanel → **Files → File Manager** → open `public_html`.
3. Enable **Settings → Show hidden files** (so `.htaccess` uploads).
4. Move the old WordPress files aside (don't delete until the new site is confirmed).
5. Upload everything from this project into `public_html`, keeping folder structure.
6. Visit the domain to confirm, then test a few old URLs
   (e.g. `callvixsolutions.com/pricing/`) to confirm they redirect.
7. Submit `https://callvixsolutions.com/sitemap.xml` in Google Search Console.

**Cleaner alternative:** hPanel → **Advanced → Git**, connect the GitHub repo
(`callvixsolutions-prog/claude`) and deploy from there — future updates become
one click with no manual uploads.

---

## 7. Editing text later

Every page is plain HTML — open a `.html` file in any text editor, find the
sentence, change it, re-upload. No CMS, no build step.

When adding a blog post: copy an existing article in `blog/`, change the content,
then add its URL to `sitemap.xml` and to the "Resources" list in the footer of
each page.

---

## 8. IndexNow (automatic search-engine notifications)

IndexNow tells Bing and the other participating engines (Yandex, Seznam, Naver,
Yep...) that a page was added, updated or deleted. Google does not use IndexNow —
keep using Search Console for Google.

**Key file:** `cb5b7350e51fd62e3bbef397cf0f8c98.txt` in the site root, served at
<https://callvixsolutions.com/cb5b7350e51fd62e3bbef397cf0f8c98.txt>. It must
contain only the key. Don't rename or delete it; if the key is ever rotated,
update `KEY` in `scripts/submit-indexnow.mjs` in the same commit.

### How it runs automatically

`.github/workflows/indexnow.yml` runs on every push to `main` — the same push
that makes Hostinger deploy the site. It:

1. lists the `.html` pages added, changed or deleted in that push
   (noindex pages such as `thank-you.html` and `404.html` are ignored);
2. **waits until production serves each changed page's new content** (it
   compares the live bytes with the committed file; deleted pages must return
   404/410), for up to 15 minutes;
3. re-checks each URL is live, not redirected, not noindex and self-canonical;
4. sends the list to `https://api.indexnow.org/indexnow`.

Pages that never went live in time are skipped with a warning. An IndexNow or
network failure is only a warning — it can't fail or undo the deploy. Results
(HTTP status and response body) appear in the GitHub **Actions** run summary.
It does not run for other branches, pull requests or local work. Pushes that
change no pages (CSS-only commits still re-inline CSS into pages, so those do
count) submit nothing.

### Manual commands (Node 18+, no install needed)

```bash
npm run indexnow:check                                          # dry run: validate every sitemap URL, submit nothing
npm run indexnow:sitemap                                        # submit every canonical URL in the live sitemap
npm run indexnow -- https://callvixsolutions.com/pricing https://callvixsolutions.com/services
npm run indexnow:changed -- --from <old-sha> --to <new-sha>     # what the workflow runs
npm test                                                        # unit tests for the script
```

Or, without a terminal: GitHub → **Actions → IndexNow → Run workflow** (choose
`sitemap` or `urls`).

Only canonical `https://callvixsolutions.com` page URLs are ever sent: `www`,
`http`, query strings, `.html` variants, assets, redirects and noindex pages are
rejected. Response meaning: **200** submitted · **202** received, key check
pending · **400** bad request · **403** key not valid · **422** URLs/key don't
match the host · **429** rate-limited.

`scripts/`, `package.json` and `.github/` are blocked from the public web by
`.htaccess`.

---

## 9. Landing page (`/pest-control-answering-service/`)

Live since 27 Oct 2026 (built from review "Page B"). Paid-traffic page: `noindex`, not in `sitemap.xml`
or `llms.txt`. Everything it uses is in its own folder `pest-control-answering-service/`:
`index.html`, `schedule/index.html`, `send.php`, `assets/` (cv3b.css, cv3b.js, schedule.js, font, images,
`video/`). No other page loads these files. Tests: `scripts/lp-answering.test.mjs`, `scripts/missed-call-check.test.mjs`,
`scripts/lp-dec29/` and `scripts/lp-rebuild/` (all in `npm test`).

**Layout rebuild (29 Dec 2026, owner brief).** One commit and one test file (`scripts/lp-rebuild/2-N.test.mjs`) per numbered item.
Styles are in `assets/lpd.css`, one block per section; after editing run `node scripts/lp-inline-css.mjs`. The booking form is on the page
twice: in the first screen (`#book`, ids `cv3b-*`) and as the first tab in `#missed-call-check` (ids `cv3b2-*`); the second tab is the
missed-call check, and any link to `#missed-call-check` opens it. Both copies must stay identical (a test compares them). `cv3b.js` runs the
same code on each, allows one request at a time, counts one accepted request once, and then shows "Your details are saved" in the other
copy. `form_place` (`hero` or `bottom`) is added to the booking events in the data layer only; `send.php` does not get it.

**Flow.** Every booking button scrolls to the first-screen form "Book a 20-minute call" (name, business name, mobile,
email). The form is a normal HTML form posting to `send.php`; the script adds inline validation, sends the
lead as JSON in the background (never waiting more than 1.2 s; one background retry on failure), fires
`generate_lead`, stores first name, name and email in `sessionStorage` (never the URL), sets `lead_ok` and
opens `/schedule/` with the `utm_*` parameters only. `/schedule/` is the conversion page: a guard at the very
top of its `<head>` sends any visit without `lead_ok` straight back to the landing page before GTM can load,
and clears the flag on a valid visit so a refresh can't count twice. The page shows the Calendly inline embed
(name and email prefilled, UTMs passed, event details hidden, height from Calendly's size messages).

**Leads.** `send.php` emails each lead from this server with PHP `mail()` (adapted from the PestMaster page's
endpoint on the same Hostinger server): to chris@callvixsupport.com (set only inside `send.php`; changed from
sales@callvixsolutions.com on 27 Oct 2026, which didn't receive the first test lead), from
noreply@callvixsolutions.com, Reply-To the lead, subject "New landing page lead: {business}". It checks
the origin, a honeypot field (`website`), time on page, every field again, and allows 5 requests per visitor
address per hour. It answers JSON `{"ok": true}`; a plain no-JavaScript post gets a short HTML page.
The email lists this visit's `utm_*`, `gclid` and `fbclid`, plus two remembered visits (added 27 Oct 2026):
`cv3b.js` keeps the first tagged visit (any `utm_*`/`gclid`/`fbclid`, 90 days) and the latest one in
`localStorage` (`cvx_visit_first`, `cvx_visit_latest`) and sends them as `first_visit` / `latest_visit`, so a
person who clicked a Meta ad and came back later through Google shows both. Never used to reject a lead.

**Ad link tags (27 Oct 2026).** Google Ads 912-148-0350 has an account-level Final URL suffix
`utm_source=google&utm_medium=cpc&utm_campaign={campaignid}&utm_content={creative}&utm_term={keyword}`
(auto-tagging stays on). Every Meta ad gets this in its "URL parameters" field (Meta has no account-level
setting): `utm_source=facebook&utm_medium=paid_social&utm_campaign={{campaign.name}}&utm_id={{campaign.id}}&utm_content={{ad.name}}__{{ad.id}}&utm_term={{adset.name}}`
(29 Oct 2026: the ad ID is added so each ad stays identifiable even if it is renamed; give the two video ads short readable
names such as `video-1-explainer` and `video-2-<label>`, and keep campaign names in the form `callvix-<goal>-<audience>`).
Both point at `/pest-control-answering-service/`, never the homepage. Retargeting lists: Google
"LP visitors - 30 days (no lead)" and "LP leads - 180 days (exclude)" (the guarded `/schedule/` page = a sent
form); Meta "LP visitors - 30 days (no lead)", "Video viewers - 30 days (no lead)" (VideoPlay) and "Leads - 180 days (exclude)" (Lead event). Exclude the
leads list from every campaign on both platforms.

**Missed-call check (27 Dec 2026, owner brief).** A second, no-cost step: the link in the first screen opens the
form's tab in `#missed-call-check`. It posts to the same `send.php` with
`lead_type=missed_call_check` and one extra required field, `busy_hours`. The email subject starts "Missed-call check request",
and the record line also has `lead_type` and `busy_hours` (`phone` is the number to call). The answer is shown on the page;
these visitors never get `lead_ok` or the calendar, and send no `callvix_booking_step`. `generate_lead` fires once, after
"accepted", with its own `event_id`, `lead_type: missed_call_check` and `cta_location: missed_call_check`. GTM v12 forwards
`cta_location` to GA4 but not `lead_type`, so use `cta_location` to tell the two apart in GA4. Tests:
`scripts/missed-call-check.test.mjs`, and `_callvix-live-tools/missed-call-check-flow.mjs` (real page + real PHP, no network).

**Owner brief of 29 Dec 2026.** One commit per change, so each can be reverted alone. Live: 2.1 to 2.5 and 2.7 to 2.9. Dropped by the owner: 2.6 (the monthly estimate, live for a few hours on 29 Dec) and 2.10 (naming the source of the 78% line); tests in `scripts/lp-dec29/`
(one file per change) and `_callvix-live-tools/lp-brief-dec29-flow.mjs` (browser, real `send.php`, no network).
- `LP_CONFIG` at the top of `cv3b.js` holds two facts only the owner can supply, both off and empty: `phone` (a number shown in the header,
  the phone bar and above the booking form, only inside its staffed days and hours) and `setupTime` (adds "How fast can we start?" to the questions).
  Off means nothing is rendered. `e164` must be `+1` and ten digits, or the number stays hidden.
- The missed-call check asks "When is your phone busiest?" with a list. The script adds the browser's time zone, so `busy_hours` reads
  "Mornings (8 to 11 am), America/Chicago"; `send.php` is unchanged.
- New events `callvix_lp_cta_click`, `_faq_open`, `_video_play` and `_form_error` go to the data layer and to Clarity. Tag Manager
  forwards none of them to GA4 or the ad accounts.
- `assets/.htaccess` keeps this page's files for 30 days, so a changed script needs a new `?v=` and a changed image a new name.

**Lead acceptance (29 Oct 2026, owner-approved).** The landing page counts a lead (`generate_lead` → GA4, Google
Ads "Lead – form submitted", Meta Lead) **only after `send.php` answers 200 `{"ok":true,"status":"accepted","submission_id":…}`**.
The page gives each submission an id (`lead.<time>.<random>`), reuses it on every retry and on a second press with the
same details, and sends it as `event_id`; Google Ads uses it as the transaction ID and Meta as the event ID, so a repeat
counts once. Slow or failed answers are retried (10 s per try, then 2 s and 5 s pauses); a 429 is not retried; while
it retries the visitor sees "Still sending…", and if it fails the details stay in the form with a "Try again" button and
the phone number. `send.php` writes every lead to `callvix-leads/leads-YYYY-MM.jsonl` in the folder above `public_html`
(private, 0600, kept 12 months), recognises a repeated submission id there (answers `accepted` again with no second email),
and counts only new leads towards the 5-per-hour limit. Accepted = the email was handed to the mail system; if mail fails
the record keeps a copy (`mail_sent: false`) and the page retries. Local check: `_callvix-live-tools/php-wasm/send-php-check.mjs`.
The calendar page lets a tab back in after a refresh or back/forward (the `lead_ok` flag is no longer cleared on the first visit).
After a booking (31 Oct 2026, owner-approved) the calendar page switches to a booked state: "You’re booked, <first name>.", step 3
current, a short confirmation box (the invite email has the time and the reschedule link) instead of the calendar. `cvx_lp_booked`
in sessionStorage keeps that state on a refresh in the same tab, and the calendar is not loaded again. The booking is still counted once.
Since 2 Nov 2026 `cvx_lp_booked` holds the id of the booked enquiry (`cvx_lead_sub`), not "1": a new enquiry in the same tab (different
details, so a new id) gets a fresh calendar, while a refresh after the booking still shows the confirmation.

**SMS consent (23 Dec 2026, A2P 10DLC registration through CloudTalk).** The two forms that ask for a phone number
(`/contact` and this page) have an optional checkbox right under the phone field, never pre-ticked and never required.
Its exact label is `CVX_SMS_CONSENT_TEXT` in `contact-send.php` and `send.php` (keep it identical to the page; a test checks).
Both handlers save `sms_consent` ("yes"/"no"), `sms_consent_at` (UTC, ticked only) and `sms_consent_text` in the private
record and add a "Text messages:" line to the email. It is never sent for ad matching: Google `user_data` stays email + phone,
Meta CAPI stays name + email + phone. Checks: `scripts/sms-consent.test.mjs` and `_callvix-live-tools/php-wasm/sms-consent-check.mjs`.

**Consent (29 Oct 2026, owner decision).** No consent banner: ads launch **US-only**. Add a consent banner and Google
Consent Mode before any campaign targets Canada (Quebec's Law 25 in particular).

**OpenAI (ChatGPT Ads) pixel (built 29 Oct 2026, GTM).** Pixel `HUDtCiLLUxHHZsjsQWn9Zt`, web data source "Callvix website".
It lives only in GTM (never hardcode it in a page): "OpenAI - Pixel base + page_viewed" (Initialization: official loader,
one `init`, one `page_viewed` per page load), "OpenAI - lead_created" (on `generate_lead`) and "OpenAI -
appointment_scheduled" (on `callvix_meeting_booked`), all `{type:"customer_action"}` with no value, reusing the page's
`event_id` when there is one. Variable "JS - OpenAI eligible" + trigger "Block - OpenAI ineligible" keep it to
callvixsolutions.com public pages (path allowlist: add a new top-level page there), and off for internal visitors
(`cvx_internal`) and test leads (`utm_campaign=test-lead-ignore`, for the rest of that tab). The SDK stores the ad click's
`oppref` itself in the first-party `__oppref` cookie (30 days, full value) and `__obref` (365 days); `oppref` is
deliberately **not** in the form's 200-character tracking fields. Automatic advanced matching is on in OpenAI's pixel
settings, so the SDK hashes the form's email/phone/name in the browser and attaches the hashes to `lead_created`.
Debug logging: open any page with `?cvx_oai_debug=1` (that tab only). No consent call (US-only, as above). Browser only:
no OpenAI Conversions API. Checks: `_callvix-live-tools/oai-pixel-check.mjs` (49 checks; OpenAI requests answered
locally, never forwarded).

**Meta Conversions API.** After the visitor has their answer, `send.php` also sends each accepted lead to Meta as
a `Lead` event (same `event_id` as the page's `generate_lead`, so the browser pixel and the server copy count once;
email, phone and name hashed with SHA-256). It reads its settings from `callvix-config.php`, which must sit in the
folder **above** `public_html` on the server (never in this repository):

```php
<?php return ['meta_pixel_id' => '1234567890', 'meta_capi_token' => 'EAA…', 'meta_test_event_code' => ''];
```

No file, or empty values, means nothing is sent to Meta. `meta_test_event_code` (from Events Manager → Test events)
sends to the test view only; clear it after testing.

**Confirmed Schedule (23 Dec 2026).** The embedded calendar uses a stable booking ID for Google Ads and Meta.
When the existing private Meta configuration is active for the Callvix website pixel, an accepted lead receives
a one-use receipt via a same-origin header. The browser keeps the receipt in tab storage. The private folder holds
only its digest as a pending marker for up to two hours, with expired markers pruned on the next eligible lead.
The website sends the matching Schedule ID only after a confirmation message from its Calendly frame.
This is a browser-confirmed event, not an independent Calendly webhook. The server copy uses IP, user agent
and the browser pixel identifier when available. It never includes contact fields or the calendar link.
The test campaign, staff flag, GPC and DNT suppress this server path. Check the server log for
`cvx-schedule: meta_capi_failed` and confirm browser/server deduplication in Events Manager.
A test lead using `test-lead-ignore` exercises browser tracking only.

**Switches.** `LP_VIDEO` at the top of `assets/cv3b.js` (true: the explainer video in "How it works";
the 9:16 cuts in `assets/video/` are for ads and never loaded). After changing `cv3b.js` or `schedule.js`, raise the
`?v=` on its tag in both HTML files. **`cv3b.css` is inlined into the landing page** (speed pass, 2 Nov 2026): after
editing it, run `node scripts/lp-inline-css.mjs` (copies it into `index.html`'s `<style id="cv3b-css">`; a test fails
if they differ) and raise `?v=` on the calendar page's stylesheet link, which still loads the file.
Same pass: phones (767px and narrower, where the hero photo is hidden) download no hero photo; tablets and desktop get
`cv3b-hero-phone-call.webp` first with high priority; the video poster offers 720/960/1280 WebP sizes; the PestMaster
mark is a lossless WebP. Sources and checksums: `assets/IMAGE-SOURCES.txt`.
Closing copy (owner-approved 5 Nov 2026, from a before/after review): booking heading "Stop sending new callers to
voicemail.", the intro line before the four bullets, a reassurance line (`.cv3b-reassure`) between the form button and the
privacy line, the hero line under the button, the navy strip line and the sentence-case line after the three problem cards.
The pricing value line from the same review was not approved. `id="top"` is on `<body>`, not the sticky header, so the
logo returns to the top (jumping to a sticky header did nothing on desktop).

**Retired pages.** `/pest-control-call-demo/`, `/pest-control-call-demo-v1/` and the never-deployed
`/pest-control-discovery-v3/` review routes answer 301 to `/pest-control-answering-service/` with the query
string kept (`.htaccess`, before rule 5). Their files are in git tag `archive/landing-pages-2026-10-27` and in
`callvix-backups/archive-landing-pages-2026-10-27/` on the owner's Mac.
