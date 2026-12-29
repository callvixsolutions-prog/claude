/**
 * The paid-traffic landing page /pest-control-answering-service/ and its calendar page /schedule/
 * (live 27 Oct 2026, built from review "Page B"), the lead endpoint send.php, and the 301s from the
 * retired landing pages. Every check names the section it looks in, so a string elsewhere can't pass it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const DIR = 'pest-control-answering-service';
// The page's styles are inlined from lpd.css (option D2, 13 Dec 2026; speed pass, 2 Nov 2026). PAGE is the markup with that block emptied,
// so markup checks can't be satisfied by CSS text; PAGE_RAW is the file as served.
const PAGE_RAW = read(`${DIR}/index.html`);
const PAGE = PAGE_RAW.replace(/<style id="lpd-css">[\s\S]*?<\/style>/, '<style id="lpd-css"></style>');
const SCHED = read(`${DIR}/schedule/index.html`);
const JS = read(`${DIR}/assets/cv3b.js`);
const SJS = read(`${DIR}/assets/schedule.js`);
const CSS = read(`${DIR}/assets/cv3b.css`);
// LCSS: the landing page's own styles (option D2). CSS (cv3b.css) is now only linked by the calendar page.
const LCSS = read(`${DIR}/assets/lpd.css`);
const PHP = read(`${DIR}/send.php`);
const HTACCESS = read('.htaccess');
const head = (html) => html.slice(0, html.indexOf('</head>'));
const between = (html, a, b) => { const i = html.indexOf(a); assert.ok(i !== -1, 'missing ' + a); const j = html.indexOf(b, i); assert.ok(j !== -1, 'missing ' + b); return html.slice(i, j); };
const text = (html) => html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

test('both pages: noindex, canonical to themselves, not in sitemap.xml or llms.txt', () => {
  for (const [html, url] of [[PAGE, `https://callvixsolutions.com/${DIR}/`], [SCHED, `https://callvixsolutions.com/${DIR}/schedule/`]]) {
    assert.match(head(html), /<meta name="robots" content="noindex, nofollow">/);
    assert.ok(head(html).includes(`<link rel="canonical" href="${url}">`), url);
    assert.ok(!read('sitemap.xml').includes(url), `${url} must stay out of the sitemap`);
  }
  assert.ok(!read('sitemap.xml').includes(`/${DIR}/`) && !read('llms.txt').includes(`/${DIR}/`), 'the page path (with slashes; blog slugs share the words)');
});

test('no preview-only parts survive on the live pages', () => {
  for (const [name, src] of [['page', PAGE], ['schedule', SCHED], ['cv3b.js', JS], ['schedule.js', SJS], ['cv3b.css', CSS]]) {
    assert.doesNotMatch(src, /cv3b-review|cv3b-panel|cv3bReviewLog|review-state|data-cv3b-show-state|Review states|Content-Security-Policy|pest-control-discovery-v3|formspree/i, name);
  }
  assert.doesNotMatch(text(PAGE), /preview/i, 'no visible "preview" wording');
});

test('GTM: standard snippet, production host only, on both pages; the calendar guard runs before it', () => {
  for (const html of [PAGE, SCHED]) assert.ok(head(html).includes("'GTM-PJFS7HV5');</script>") && head(html).includes("location.hostname==='callvixsolutions'+'.com'"));
  const scripts = [...head(SCHED).matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.match(scripts[0], /sessionStorage\.getItem\('lead_ok'\)/, 'the guard is the first script');
  assert.match(scripts[1], /^if\(!window\.__cvxBounce&&location\.hostname===/, 'GTM is skipped on a bounced visit');
  assert.ok(head(SCHED).indexOf('<meta charset="utf-8">') < head(SCHED).indexOf('<script>'), 'charset stays in the first bytes');
});

/* Runs the calendar page's guard and then its GTM snippet, as the browser would. */
function visit(flag, hostname = 'callvixsolutions.com') {
  const store = new Map(flag ? [['lead_ok', flag]] : []);
  const replaced = []; const injected = [];
  const window = {};
  const ctx = {
    window, sessionStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), removeItem: (k) => store.delete(k) },
    location: { hostname, search: '?utm_source=google&utm_campaign=x', replace: (u) => replaced.push(u) },
    document: { getElementsByTagName: () => [{ parentNode: { insertBefore: (el) => injected.push(el.src) } }], createElement: () => ({}) },
  };
  ctx.window.__cvxBounce = undefined;
  vm.createContext(ctx);
  const scripts = [...head(SCHED).matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1].split('window.__cvxBounce').join('window.__cvxBounce'));
  vm.runInContext(scripts[0], ctx); vm.runInContext(scripts[1], ctx);
  return { replaced, injected, flagLeft: store.has('lead_ok') };
}
test('calendar guard: no flag = straight back to the landing page with no GTM; a valid visit keeps the flag (refresh stays)', () => {
  const direct = visit(null);
  assert.deepEqual(direct.replaced, [`/${DIR}/?utm_source=google&utm_campaign=x`]);
  assert.equal(direct.injected.length, 0, 'no GTM on a bounced visit');
  const valid = visit('1');
  assert.deepEqual(valid.replaced, []);
  assert.equal(valid.injected.length, 1, 'GTM loads on a valid visit');
  assert.equal(valid.flagLeft, true, 'the flag stays for this tab, so a refresh or back/forward keeps the calendar (29 Oct 2026)');
  assert.equal(visit('1').replaced.length, 0, 'a second visit in the same tab is let in too');
  assert.equal(visit('1', 'localhost').injected.length, 0, 'no GTM off the production host');
});

test('booking buttons all lead to the form; steps line updated', () => {
  const ctas = [...PAGE.matchAll(/<a class="btn btn--book"(?: id="[^"]+")? href="#book" data-cv3b-book data-cta="([a-z_]+)">([^<]+)</g)].map((m) => [m[1], m[2].trim()]);
  assert.deepEqual(ctas.map((c) => c[0]), ['header', 'hero', 'after_proof', 'estimate', 'pricing', 'sticky_mobile']);
  for (const [cta, label] of ctas) assert.equal(label, cta === 'estimate' ? 'Talk through this estimate on a 20-minute call' : 'Book a 20-minute call');
  assert.match(JS, /lead\.scrollIntoView\(/);
  assert.match(JS, /else if \(firstField\) \{ autoFocus = true; firstField\.focus\(\{ preventScroll: true \}\); autoFocus = false; \}/);
  const steps = between(PAGE, '<ol class="progress"', '</ol>');
  assert.deepEqual([...steps.matchAll(/<li>([^<]+)<\/li>/g)].map((m) => m[1]), ['1 Your details', '2 Pick a time'], 'two steps (owner, 14 Dec 2026)');
});

test('lead form: plain HTML POST to send.php, four required single-line fields, honeypot, consent', () => {
  const card = between(PAGE, '<div class="panel cv3b-lead" id="cv3b-lead">', '</form>');
  assert.match(card, /<h3 id="cv3b-lead-title" tabindex="-1">Your details<\/h3>/);
  assert.match(card, /<form class="cv3b-form" id="cv3b-form" action="\/pest-control-answering-service\/send\.php" method="POST"/);
  assert.doesNotMatch(card, /<form[^>]*novalidate/i, 'without JavaScript the browser still checks required fields');
  assert.doesNotMatch(card, /<select|<textarea/);
  const fields = [...card.matchAll(/<label class="cv3b-label" for="cv3b-(\w+)">([^<]+)<\/label>[\s\S]*?<input class="cv3b-input" id="cv3b-\1" name="(\w+)" ([^>]*)>/g)]
    .map((m) => ({ label: m[2], name: m[3], attrs: m[4] }));
  assert.deepEqual(fields.map((f) => [f.label, f.name]), [['Your name', 'name'], ['Pest control company', 'business'], ['Best phone number', 'phone'], ['Email for the invitation', 'email']]);
  const want = { name: 'type="text" autocomplete="name"', business: 'type="text" autocomplete="organization"', phone: 'type="tel" autocomplete="tel" inputmode="tel"', email: 'type="email" autocomplete="email"' };
  for (const f of fields) { assert.ok(f.attrs.startsWith(want[f.name]), f.name); assert.match(f.attrs, / required /, f.name + ' required'); }
  assert.match(card, /<div class="cv3b-hp" aria-hidden="true"><label for="cv3b-website">[^<]+<\/label><input id="cv3b-website" name="website" type="text" tabindex="-1" autocomplete="off"><\/div>/);
  for (const k of ['page_url', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'gbraid', 'wbraid', 'fbclid']) assert.ok(card.includes(`<input type="hidden" name="${k}" value="">`), k);
  assert.match(card, /<button class="btn btn--book" id="cv3b-submit" type="submit">Continue to pick a time<\/button>/);
  assert.equal(text(between(card, '<p class="cv3b-consent">', '</p>')), 'By continuing, you agree we can call you about this request. See our Privacy Policy .');
  assert.match(card, /See our <a href="\/privacy-policy">Privacy Policy<\/a>\./);
  assert.match(LCSS, /\.cv3b-hp\{position:absolute!important;left:-10000px;/);
  assert.match(JS, /'Please enter your pest control company\.'/);
  assert.match(JS, /'Please enter a 10-digit U\.S\. phone number, like \(555\) 123-4567\.'/);
});

test('footers link the real Privacy and Terms pages', () => {
  assert.match(between(PAGE, '<footer>', '</footer>'), /<a href="\/privacy-policy">Privacy<\/a> · <a href="\/terms">Terms<\/a>/);
  assert.match(between(SCHED, '<ul class="cv3b-footer__links"', '</ul>'), /<a href="\/privacy-policy">Privacy<\/a><\/li>\s*<li><a href="\/terms">Terms<\/a>/);
  assert.ok(existsSync(join(ROOT, 'privacy-policy.html')) && existsSync(join(ROOT, 'terms.html')));
});

test('form script: JSON send to send.php, lead counted only on "accepted", retries reuse the id, session handoff without the URL', () => {
  assert.match(JS, /var ENDPOINT = '\/pest-control-answering-service\/send\.php';/);
  assert.match(JS, /keepalive: true/);
  assert.doesNotMatch(JS, /SEND_WAIT_MS|finish\('pending'\)|finish\('retrying'\)/, 'no counting before the server answers');
  assert.match(JS, /var ATTEMPT_MS = 10000;/); assert.match(JS, /var RETRY_AFTER_MS = \[2000, 5000\];/);
  assert.match(JS, /if \(res\.status === 200 && j\.ok === true && j\.status === 'accepted' && j\.submission_id === p\.event_id\) return 'accepted';/);
  assert.match(JS, /if \(res\.status === 429\) return 'limited';/, '429 is never a success and never retried');
  const onAccepted = between(JS, "if (outcome === 'accepted') {", 'return;');
  assert.match(onAccepted, /store\('lead_ok', '1'\);[\s\S]*countLead\(p\);/, 'the calendar and the conversion only after "accepted"');
  assert.equal((JS.match(/countLead\(p\);/g) || []).length, 2, 'countLead: on accepted, and on a second press of an already-accepted submission');
  assert.match(JS, /if \(sub\.done\) \{ store\('lead_ok', '1'\); countLead\(p\); return; \}/);
  assert.match(JS, /if \(ids\.indexOf\(p\.event_id\) !== -1\) \{ window\.setTimeout\(goToCalendar, 0\); return; \}/, 'one conversion per submission id');
  assert.match(JS, /if \(!sub \|\| sub\.fp !== fp\) \{ sub = \{ id: newId\(\), fp: fp, done: false \};/, 'same details = same id; different details = a new submission');
  for (const k of ['cvx_lead_first', 'cvx_lead_name', 'cvx_lead_email']) assert.match(JS, new RegExp(`store\\('${k}'`), k);
  assert.match(JS, /store\('lead_ok', '1'\);/);
  assert.match(JS, /record\('generate_lead', \{ cta_location: lastCta, event_id: p\.event_id \}/);
  assert.match(JS, /location\.assign\(SCHEDULE \+ utmQuery\(\)\)/);
  assert.match(JS, /var UTM = TRACKING\.slice\(0, 5\);/, 'only utm_* parameters are carried to the calendar page');
  assert.doesNotMatch(JS + SJS, /chris@|sales@|callvixsolutions@|callvixsupport\.com|noreply@/, 'no email address in page scripts');
  for (const ev of ["record('callvix_cta_click'", "record('callvix_booking_step'", "record('generate_lead'", "record('callvix_video_play')"]) assert.ok(JS.includes(ev), ev);
});

test('calendar page: greeting, Calendly inline embed with prefill and UTMs, details hidden, callback line, no nav', () => {
  assert.match(SCHED, /<h1 class="cv3b-schedule__title" id="cv3b-schedule-title" tabindex="-1">Thanks\. Pick a time for your 20-minute call\.<\/h1>/);
  assert.match(SJS, /'Thanks, ' \+ first \+ '\. Pick a time for your 20-minute call\.'/);
  assert.match(SJS, /var CALENDLY = 'https:\/\/calendly\.com\/callvixsolutions\/callvix-discovery-call';/);
  assert.match(SJS, /hide_event_type_details=1/);
  assert.match(SJS, /parentElement: holder, prefill: prefill, utm: utm/);
  assert.match(SJS, /case 'calendly\.page_height':/);
  assert.match(SJS, /record\('callvix_meeting_booked', \{ booking_method: 'calendly_embed', event_id: 'book\.' \+/);
  assert.equal(text(between(SCHED, '<p class="cv3b-schedule__later">', '</p>')), 'Can’t pick a time now? No problem. We’ll call you shortly during U.S. business hours.');
  const header = between(SCHED, '<header', '</header>');
  assert.doesNotMatch(header, /<nav|<a /, 'logo only, no nav links');
  assert.doesNotMatch(SCHED, /googletagmanager\.com\/ns\.html/, 'no noscript GTM: the guard needs JavaScript');
});

test('send.php: recipient, sender, reply-to, subject, JSON answer, spam limits, server-side checks', () => {
  assert.match(PHP, /return 'chris' \. '@' \. 'callvixsupport\.com';/);
  assert.doesNotMatch(PHP, /'sales' \. '@'/, 'the old sales@ recipient is gone');
  assert.ok(!/chris@|callvixsupport\.com/.test(PAGE + SCHED), 'the recipient is never in a page');
  assert.match(PHP, /const CVX_FROM_ADDRESS = 'noreply@callvixsolutions\.com';/);
  assert.match(PHP, /\$headers\[\] = 'Reply-To: ' \. \$replyTo;/);
  assert.match(PHP, /const CVX_SUBJECT_PREFIX = 'New landing page lead: ';/);
  assert.match(PHP, /CVX_SUBJECT_PREFIX \. \$business/);
  assert.match(PHP, /cvx_output\(200, \['ok' => true, 'status' => 'accepted', 'submission_id' => \$submissionId\]\);/);
  assert.match(PHP, /new DateTimeZone\('America\/New_York'\)/);
  for (const k of ['Name: ', 'Business: ', 'Phone: ', 'Email: ', 'Submitted: ', 'Page URL: ']) assert.ok(PHP.includes(`'${k}'`), k);
  assert.match(PHP, /const CVX_TRACKING_KEYS = \['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'gbraid', 'wbraid', 'fbclid'\];/);
  assert.match(PHP, /\$data\['website'\]/, 'honeypot name matches the page');
  assert.match(PHP, /const CVX_MAX_PER_HOUR = 5;/); assert.match(PHP, /cvx_rate_limited\(cvx_client_ip\(\)\)/);
  assert.match(PHP, /const CVX_ALLOWED_ORIGINS = \['https:\/\/callvixsolutions\.com'\];/);
  for (const f of ["'name'", "'business'", "'phone'", "'email'"]) assert.ok(PHP.includes(`$invalid[] = ${f};`), f);
  assert.match(PHP, /\$data = \$_POST;/, 'the no-JavaScript form post is accepted too');
  const code = PHP.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.doesNotMatch(code, /formspree|password|api[_-]?key|EAA[A-Za-z0-9]{20,}/i, 'no form service and no secret or token in the code');
  assert.match(PHP, /const CVX_TRACKING_KEYS = \[[^\]]*'gclid', 'gbraid', 'wbraid', 'fbclid'\];/, 'gbraid, wbraid and fbclid reach the lead email');
});

test('tracked-visit memory: first (90 days) and latest tagged visit reach the lead email, never reject a lead', () => {
  assert.match(JS, /var VISIT_DAYS = 90;/);
  assert.match(JS, /if \(!readVisit\('cvx_visit_first'\)\) writeVisit\('cvx_visit_first', v\);/, 'first visit is never overwritten while fresh');
  assert.match(JS, /writeVisit\('cvx_visit_latest', v\);/);
  assert.match(JS, /p\.first_visit = describeVisit\(readVisit\('cvx_visit_first'\)\);/);
  assert.match(JS, /p\.latest_visit = describeVisit\(readVisit\('cvx_visit_latest'\)\);/);
  assert.match(JS, /try \{ localStorage\.setItem/, 'blocked storage cannot break the form');
  assert.match(PHP, /\$firstVisit = cvx_line\(\$data\['first_visit'\] \?\? '', 1000\);/);
  assert.match(PHP, /'First tracked visit \(last 90 days\): ' \./);
  assert.match(PHP, /'Latest tracked visit: ' \./);
  assert.doesNotMatch(PHP, /\$invalid\[\] = '(first|latest)_visit'/, 'odd values never lose a lead');
  assert.match(PAGE, /assets\/cv3b\.js\?v=20261227a"/, 'cache-busted');
});

test('explainer video: unlisted YouTube (nocookie) on tap, self-hosted MP4 fallback, same tracking events', () => {
  assert.match(JS, /var YT_ID = 'nQgnjTaxi8A';/);
  assert.match(JS, /host: 'https:\/\/www\.youtube-nocookie\.com'/, 'privacy-enhanced player');
  assert.match(JS, /playsinline: 1/, 'plays inside the page on iPhone');
  assert.match(JS, /if \(facade\) facade\.addEventListener\('click', function \(\) \{ loadYouTube\(true\); \}\);/, 'a tap on our cover loads and starts the player');
  assert.match(JS, /entries\[0\]\.isIntersecting\) \{ near\.disconnect\(\); loadYouTube\(false\); \}[\s\S]{0,40}rootMargin: '600px 0px'/, 'one tap: the player loads, without playing, when the video is near the screen');
  assert.match(JS, /autoplay: autoplay \? 1 : 0/, 'never autoplays from scrolling');
  assert.ok(!/iframe_api/.test(PAGE), 'no YouTube script in the page HTML');
  assert.match(JS, /window\.setTimeout\(function \(\) \{ if \(!started\) showSelfHosted\(autoplay\); \}, 8000\)/, 'falls back when YouTube is slow');
  assert.match(JS, /if \(autoplay\) \{ var pl = v\.play\(\);/, 'the fallback MP4 only plays after a tap');
  const mp4 = JS.indexOf("VID + '.mp4\" type=\"video/mp4\"");
  const webm = JS.indexOf("VID + '.webm\" type=\"video/webm\"");
  assert.ok(mp4 > 0 && webm > mp4, 'fallback lists MP4 before WebM');
  assert.equal((JS.match(/record\('callvix_video_play'\)/g) || []).length, 1, 'one play event for both players');
  assert.match(JS, /if \(e\.data === 1\) \{\s*markPlay\(\);/, 'YouTube PLAYING state records the play');
  assert.match(JS, /e\.data === 0\) \{\s*progress\(50\); progress\(100\);/, 'YouTube ENDED records 50 and 100');
  assert.match(JS, /showEndPanel\(function \(\) \{ try \{ p\.seekTo\(0\); p\.playVideo\(\); \}/, 'YouTube ENDED shows the booking panel');
  assert.match(JS, /data-cta="video_end"/);
  assert.match(JS, /showEndPanel\(function \(\) \{ v\.currentTime = 0; v\.play\(\); \}\)/, 'backup MP4 ended shows the booking panel too');
  assert.match(LCSS, /\.cv3b-video__frame iframe\{position:absolute;inset:0;/);
  assert.match(JS, /onError: function \(\) \{ if \(frame\.contains\(holder\) \|\| frame\.querySelector\('iframe'\)\) showSelfHosted\(false\); \}/, 'a YouTube error (processing, removed) shows the MP4 instead');
});

test('send.php: Meta Conversions API is off without the server-only config, runs after the visitor has the answer', () => {
  assert.match(PHP, /const CVX_CONFIG_FILE = 'callvix-config\.php';/);
  assert.match(PHP, /\$file = dirname\(__DIR__, 2\) \. '\/' \. CVX_CONFIG_FILE;/, 'config lives above public_html');
  assert.ok(!existsSync(join(ROOT, 'callvix-config.php')) && !existsSync(join(ROOT, DIR, 'callvix-config.php')), 'no config file in the repository');
  const ok = PHP.indexOf("cvx_output(200, ['ok' => true, 'status' => 'accepted'"), finish = PHP.indexOf('litespeed_finish_request();'), meta = PHP.indexOf('$metaOk = cvx_meta_lead(');
  assert.ok(ok > 0 && ok < finish && finish < meta, 'answer, then finish the request, then Meta');
  assert.match(PHP, /if \(\$config !== \[\] && \$tracking\['utm_campaign'\] !== 'test-lead-ignore'\) \{/, 'nothing goes to Meta without the config, or for our own test leads');
  assert.match(PHP, /'event_name' => 'Lead'/); assert.match(PHP, /'action_source' => 'website'/);
  for (const k of ["'em' => [cvx_hash(", "'ph' => [cvx_hash('1' ."]) assert.ok(PHP.includes(k), k + ' hashed');
  assert.match(PHP, /\$eventId = \$submissionId;/, 'the page submission id is the Meta event id');
  assert.match(JS, /function newId\(\) \{ return 'lead\.' \+ Date\.now\(\)\.toString\(36\) \+ '\.' \+ Math\.random\(\)\.toString\(36\)\.slice\(2, 8\); \}/);
  assert.match(JS, /p\.event_id = id;/);
  assert.match(JS, /record\('generate_lead', \{ cta_location: lastCta, event_id: p\.event_id \}/, 'the same id goes to the dataLayer for the browser pixel');
  assert.match(JS, /record\('callvix_video_progress', \{ video_percent: String\(pct\) \}\)/);
});

test('video: Page B files in this folder, nothing loads before play, 9:16 cuts never referenced', () => {
  for (const f of ['callvix-lp-video.mp4', 'callvix-lp-video.webm', 'callvix-lp-video.vtt', 'callvix-lp-poster.jpg', 'callvix-lp-poster.webp']) assert.ok(existsSync(join(ROOT, DIR, 'assets/video', f)), f);
  assert.match(JS, /var VID = '\/pest-control-answering-service\/assets\/video\/callvix-lp-video';/);
  assert.match(JS, /v\.preload = 'none'/);
  assert.doesNotMatch(PAGE + JS + LCSS, /9x16/);
  assert.match(text(between(PAGE, '<p class="never">', '</p>')), /^Never billed: spam and robocalls, wrong numbers, missed calls,/);
});

/* The retired landing pages: archived (git tag) and 301'd to the live page with the query string kept. */
test('retired landing pages: gone from the site, 301 to the live page in one hop, query string kept', () => {
  for (const dir of ['pest-control-call-demo', 'pest-control-call-demo-v1', 'pest-control-discovery-v3']) assert.ok(!existsSync(join(ROOT, dir)), dir);
  /* Each rule with the RewriteCond lines just above it (those only apply under their condition). */
  const rules = []; let conds = 0;
  for (const line of HTACCESS.split('\n')) {
    if (/^\s*RewriteCond /.test(line)) { conds++; continue; }
    const m = line.match(/^\s*RewriteRule (\S+)\s+(\S+)\s+\[([^\]]+)\]/);
    if (m) { rules.push({ re: new RegExp(m[1]), to: m[2], flags: m[3], conditional: conds > 0 }); conds = 0; }
  }
  const mine = rules.filter((r) => r.to === `/${DIR}/`);
  assert.equal(mine.length, 2);
  for (const r of mine) { assert.equal(r.flags, 'R=301,L'); assert.ok(!r.to.includes('?') && !/QSD/.test(r.flags), 'query string kept'); }
  /* First matching rule wins, the way mod_rewrite reads them (paths without the leading slash, as in .htaccess). */
  const first = (path) => rules.find((r) => !r.conditional && r.re.test(path));
  for (const p of ['pest-control-call-demo/', 'pest-control-call-demo', 'pest-control-call-demo/index.html', 'pest-control-call-demo-v1/', 'pest-control-call-demo-v1/index.html',
    'pest-control-discovery-v3/', 'pest-control-discovery-v3/b/', 'pest-control-discovery-v3/b/assets/cv3b.css']) assert.equal((first(p) || {}).to, `/${DIR}/`, p);
  for (const p of [`${DIR}/`, `${DIR}/schedule/`, `${DIR}/send.php`, 'pest-control-call-demos', 'pricing']) assert.notEqual((first(p) || {}).to, `/${DIR}/`, p);
  const at = (s) => HTACCESS.indexOf(s);
  assert.ok(at('^pest-control-call-demo(') < at('# 5. Remove trailing slash'), 'before the trailing-slash rule');
});

test('D2 opening (13 Dec 2026): eyebrow, headline, sentence, booking row, Book + See pricing; Omar quote; bottom bar never doubles a visible button', () => {
  const copy = between(PAGE, '<div class="copy">', '<figure class="scene">');
  assert.deepEqual([...copy.matchAll(/class="(eyebrow|hero-sub|lede|appt|cta|quote-mini)"|<h1 /g)].map((m) => m[1] || 'h1'), ['eyebrow', 'h1', 'hero-sub', 'lede', 'appt', 'cta', 'quote-mini']);
  // 29 Dec 2026 (owner brief): the H1 names the service, the old headline is the line under it (not a heading)
  assert.match(copy, /<h1 id="cv3b-hero-title">Pest control answering service with real people<\/h1>\s*<p class="hero-sub">Stay on the job\. <span>We’ll take the call\.<\/span><\/p>/);
  assert.equal((PAGE.match(/<h1[ >]/g) || []).length, 1, 'one H1');
  assert.match(copy, /<p class="lede">When you or your office can’t pick up, a real person answers in your company’s name\. If the job fits your rules, we book it into a time you’ve approved\.<\/p>/, 'two-sentence opening (owner, 14 Dec 2026)');
  assert.equal(text(between(copy, '<div class="appt"', '</div>')).replace(/^[^>]*>\s*/, ''), 'New booking Tue 9–11 am General pest visit · Dana R., ants in the kitchen');
  assert.match(copy, /<q>Their team answers our calls professionally, follows our booking rules, and enters customer details and appointments accurately in FieldRoutes\.<\/q><cite><b>Omar Abouhussein<\/b>, Owner, PestMaster of Naperville &amp; Wheaton, IL<\/cite>/);
  assert.match(LCSS, /\.copy \.appt\{order:1;[^}]*\}\s*\.hero \.scene\{order:2;[^}]*\}\s*\.copy \.quote-mini\{order:3;/, 'phones: booking card, photo, quote after the buttons');
  assert.doesNotMatch(LCSS, /\.quote-mini\{display:none\}/);
  assert.ok(PAGE.includes('Their team answers our calls professionally, follows our booking rules, and enters customer details and appointments accurately in FieldRoutes. Setup was straightforward, and they’ve been easy to work with.'), 'the full testimonial stays, word for word');
  assert.doesNotMatch(PAGE, /Oak Valley Pest Control’s calendar|class="cal /, 'the calendar card is gone');
  assert.match(JS, /slot\.appendChild\(vtpl\.content\.cloneNode\(true\)\);/);
  assert.match(between(PAGE, 'id="proof"', '</section>'), /<div id="cv3b-video-slot"><\/div>/);
  assert.match(JS, /!typing && otherCtaVisible === 0;/, 'bottom bar hides while another booking button is visible');
});

/* Owner decision 29 Oct 2026: wrong numbers are not billed. The landing page, the pricing page FAQ
   (visible answer and its FAQPage JSON-LD) and the video transcript must all say so. */
test('billing: wrong numbers are not billed on the landing page, the pricing page and the video transcript', () => {
  const PRICING = read('pricing.html');
  const visible = text(between(PRICING, '<h3>What counts as a billable call?</h3>', '</p>'));
  assert.match(visible, /including repeat calls\. Spam, robocalls and wrong numbers aren(’|&rsquo;)t billed/);
  const ld = between(PRICING, '"name": "What counts as a billable call?"', 'itemized record of billed calls."');
  assert.match(ld, /including repeat calls\. Spam, robocalls and wrong numbers aren’t billed/);
  for (const [name, src] of [['pricing visible', visible], ['pricing JSON-LD', ld], ['landing page', text(PAGE)]]) {
    assert.doesNotMatch(src, /including wrong numbers/i, name + ' must not bill wrong numbers');
  }
  assert.match(read(`${DIR}/assets/video/callvix-lp-video-transcript.txt`), /Spam and wrong numbers are never billed\./);
});

/* Owner-approved version C (29 Oct 2026): "Why it matters" sets up the call, the video answers it. */
test('one call (D2): 78% without a source, three steps, the no-slot line, "What your office receives" with the CRM wording', () => {
  const ex = between(PAGE, 'id="example"', '</section>');
  assert.equal(text(between(ex, '<p class="ex-stat">', '</p>')), '78% of surveyed U.S. consumers said an unanswered call had led them to take their business elsewhere.');
  assert.doesNotMatch(PAGE_RAW, /CallRail|Source:/, 'owner decision 13 Dec 2026: the study is not named');
  assert.deepEqual([...ex.matchAll(/<li><h3>([^<]+)<\/h3>/g)].map((m) => m[1]), ['Dana calls about ants in her kitchen', 'We check it against your rules', 'We book a time you’ve approved']);
  assert.match(ex, /If no approved slot is open, we send your office a callback request instead\./);
  assert.match(ex, /<p class="sec-label cal-label">What your office receives<\/p>/);
  assert.equal(text(between(ex, '<p class="record__foot">', '</p>')), 'Sent to your office by text or email, or right in your CRM.');
  assert.doesNotMatch(PAGE, /id="why"|class="stat"|why__list/, 'the "Why it matters" section is gone');
  assert.equal(PAGE_RAW.match(/<style id="lpd-css">\n([\s\S]*?)\n<\/style>/)[1], LCSS.replace(/\n$/, ''), 'page carries lpd.css inline (run node scripts/lp-inline-css.mjs)');
  assert.match(SCHED, /assets\/cv3b\.css\?v=20261112a"/, 'schedule page links the stylesheet');
});

/* Owner-approved 29 Oct 2026: send.php keeps a private lead record and recognises a repeated submission. */
test('send.php: private lead record above public_html, repeat = accepted again without a second email, rate limit counts new leads only', () => {
  assert.match(PHP, /const CVX_LEAD_DIR = 'callvix-leads';/); assert.match(PHP, /const CVX_LEAD_KEEP_MONTHS = 12;/);
  assert.match(PHP, /return defined\('CVX_TEST_DATA_DIR'\) \? \(string\) constant\('CVX_TEST_DATA_DIR'\) : dirname\(__DIR__, 2\);/, 'records live next to public_html');
  assert.match(PHP, /@mkdir\(\$dir, 0700, true\)/); assert.match(PHP, /@chmod\(\$file, 0600\);/);
  const order = ['$lock = cvx_store_lock();', 'cvx_already_accepted($submissionId)', 'if (cvx_rate_limited(cvx_client_ip())) {', '$sent = cvx_send_mail(', '$stored = cvx_store_append([', 'cvx_store_unlock($lock);\n}', "cvx_output(200, ['ok' => true, 'status' => 'accepted'"];
  const at = order.map((k) => PHP.indexOf(k));
  assert.ok(at.every((v, i) => v > 0 && (i === 0 || v > at[i - 1])), 'lock, repeat check, rate limit, mail, record, unlock, answer: ' + JSON.stringify(at));
  assert.ok(PHP.indexOf("cvx_respond(400, ['ok' => false, 'error' => 'rejected']);") < PHP.indexOf('if (cvx_rate_limited('), 'spam rejects come before (and never count towards) the rate limit');
  assert.match(PHP, /'submission_id' => \$submissionId,\n\s+'mail_sent' => \$sent === true,/, 'record keys in the order the repeat check reads');
  assert.match(PHP, /\$needle = '\{"submission_id":"' \. \$id \. '","mail_sent":true,';/);
  assert.match(PHP, /\$lines\[\] = 'Lead ID: ' \. \$submissionId;/);
  assert.match(PHP, /if \(defined\('CVX_TEST_MAIL_FILE'\)\) \{/, 'the test mail hook is switched on by a constant only');
  assert.doesNotMatch(PHP, /\$_(GET|POST|REQUEST|COOKIE)\[['"]CVX_TEST/, 'never from a request');
  assert.ok(!existsSync(join(ROOT, 'callvix-leads')) && !existsSync(join(ROOT, DIR, 'callvix-leads')), 'no lead records in the repository');
});

test('privacy policy: backup copy of contact-form and landing-page requests on the web host, kept up to 12 months', () => {
  const pp = text(read('privacy-policy.html').replace(/<script[\s\S]*?<\/script>/g, ''));
  assert.match(pp, /keeps a private backup copy of each contact-form request \(including one that could not be completed\) and each landing-page booking-form request/);
  assert.match(pp, /The backup copy of a contact-form or landing-page booking-form request is kept on our web host, out of public reach, for up to 12 months and then deleted\./);
  assert.match(pp, /Effective date: December 23, 2026/);
});

/* Clarity pass (preview 29 Oct 2026): next step inside the form card, 78% source, booking vs CRM entry, video = example. */
test('clarity pass: form says what happens next, booking vs CRM is stated in pricing and the FAQ, nothing says "notice"', () => {
  const card = between(PAGE, '<div class="panel cv3b-lead" id="cv3b-lead">', '<div class="cv3b-field">');
  assert.match(card, /<h3 id="cv3b-lead-title" tabindex="-1">Your details<\/h3>\s*<p class="intro" id="cv3b-lead-intro">Enter your details, then choose a time for your 20-minute call\.<\/p>/);
  assert.match(card, /aria-labelledby="cv3b-lead-title" aria-describedby="cv3b-lead-intro">/);
  const price = text(between(PAGE, 'id="pricing"', '</section>'));
  assert.match(price, /Included: booking into times you’ve approved, details to your office by text or email, and a monthly report on your calls\./);
  assert.match(price, /\+\$99 CRM entry: call outcomes and customer details entered by hand in your CRM/);
  const faq = text(between(PAGE, 'Do we need the CRM add-on to book visits?', '</details>'));
  assert.match(faq, /^Do we need the CRM add-on to book visits\? No\. Booking is included, and booking details reach your office by text or email\. With CRM entry \(\$99 a month\), a person enters customer details, notes and bookings in your system by hand, using access you grant and can remove at any time\.$/);
  assert.doesNotMatch(text(PAGE), /notice|30 days|thirty days/i, 'owner decision 13 Dec 2026: no notice period on the landing page');
  assert.doesNotMatch(PAGE, /illustrat|integrates with|syncs? to|connects directly|partner/i, 'claims policy');
});

/* Feedback pass (29 Oct 2026): "Still sending" after 4 s of silence; no keyboard pop-up on phones after a CTA tap. */
test('feedback pass: slow answers show "Still sending" after 4 s; touch devices focus the form title, not a field', () => {
  assert.match(JS, /var SLOW_MS = 4000;/);
  const sending = between(JS, "submit.textContent = 'Sending…';", "if (outcome === 'accepted')");
  assert.match(sending, /var slowTimer = window\.setTimeout\(slow, SLOW_MS\);/);
  assert.match(sending, /sendLead\(p, slow\)\.then\(function \(outcome\) \{\s*window\.clearTimeout\(slowTimer\);/, 'the timer is cleared on every outcome');
  assert.match(JS, /var touchOnly = !!\(window\.matchMedia && window\.matchMedia\('\(hover: none\) and \(pointer: coarse\)'\)\.matches\);/);
  assert.match(JS, /if \(touchOnly && leadTitle\) leadTitle\.focus\(\{ preventScroll: true \}\);\s*else if \(firstField\) \{ autoFocus = true; firstField\.focus\(\{ preventScroll: true \}\); autoFocus = false; \}/);
});

/* OpenAI (ChatGPT Ads) Measurement Pixel disclosure (29 Oct 2026). The pixel itself lives in GTM, never in the page source. */
test('privacy policy discloses the OpenAI pixel in the processor table, cookies and advertising sections; no hardcoded pixel', () => {
  const PP = read('privacy-policy.html');
  const table = between(PP, '<h2>Third-party services (data processors)</h2>', '</table>');
  const rows = table.match(/<tr><td>OpenAI Ads Measurement Pixel \(ads in ChatGPT\)<\/td>/g) || [];
  assert.equal(rows.length, 1, 'exactly one OpenAI row');
  assert.match(table, /<\/td><\/tr>\s*<tr><td>OpenAI Ads Measurement Pixel \(ads in ChatGPT\)<\/td><td>Measuring which of our ads in ChatGPT lead to visits, inquiries and booked calls\. It keeps the ad-click reference from the ad link for 30 days and a random browser reference for up to 12 months, in cookies on this website<\/td><td><a href="https:\/\/openai\.com\/policies\/privacy-policy\/" rel="noopener">openai\.com<\/a><\/td><\/tr>\s*<tr><td>YouTube/, 'after Meta, before YouTube');
  const cookies = text(between(PP, '<h2>Cookies and analytics</h2>', '<h2>Advertising and remarketing</h2>'));
  assert.match(cookies, /through Google Tag Manager, Google Analytics 4, Microsoft Clarity, Google Ads, Meta and OpenAI to understand site usage/);
  const ads = text(between(PP, '<h2>Advertising and remarketing</h2>', '<h2>Data retention</h2>'));
  assert.match(ads, /^Advertising and remarketing We advertise with Google Ads, Meta \(Facebook and Instagram\) and OpenAI \(ads in ChatGPT\)\./);
  assert.match(ads, /We use OpenAI&rsquo;s pixel only to measure which of our ChatGPT ads lead to visits, inquiries and booked calls;/);
  assert.match(ads, /with Google, Meta and OpenAI in hashed \(one-way encrypted\) form/);
  assert.match(ads, /in ChatGPT you can turn off ad personalization under Settings &gt; Ad controls \(see help\.openai\.com \);/);
  for (const f of ['index.html', 'contact.html', 'privacy-policy.html', `${DIR}/index.html`, `${DIR}/schedule/index.html`]) assert.doesNotMatch(read(f), /oaiq|bzrcdn\.openai\.com/, f + ' must not hardcode the pixel (GTM loads it)');
});

test('type and spacing fine-tune (31 Oct 2026): rules sit after the clarity pass and set the approved values', () => {
  const tune = CSS.slice(CSS.indexOf('/* ---------------- type and spacing fine-tune'));
  assert.ok(CSS.indexOf('/* ---------------- type and spacing fine-tune') > CSS.indexOf('/* ---------------- clarity pass'), 'last block in the file, so it wins the cascade');
  assert.match(tune, /\.cv3b-h1 \{ letter-spacing: -0\.025em; \}/);
  assert.match(tune, /\.cv3b-h2 \{ letter-spacing: -0\.024em; \}/);
  assert.match(tune, /\.cv3b-trained__note,\s*\[data-callvix-v3b\] \.cv3b-addons__desc,\s*\[data-callvix-v3b\] \.cv3b-terms dd,\s*\[data-callvix-v3b\] \.cv3b-book__qualifier,\s*\[data-callvix-v3b\] \.cv3b-consent \{ font-size: 15px; line-height: 1\.6; \}/);
  assert.match(tune, /\.cv3b-trained__note \{ max-width: 68ch; \}/);
  assert.match(tune, /\.cv3b-head \{ margin-bottom: 52px; \}/);
  const phone = between(tune, '@media (max-width: 600px) {', '\n}');
  assert.match(phone, /--cv3b-section-y: 56px;/);
  assert.match(phone, /\.cv3b-head \{ margin-bottom: 30px; \}/);
  assert.doesNotMatch(tune, /\.cv3b-pill \{ font-size: 14px/, 'the 14px phone pill wrapped to two lines and was dropped');
  assert.doesNotMatch(tune, /\.cv3b-track__label \{ font-size: 13px/, '13px step labels wrapped and were dropped');
});

test('See pricing (D2): a link right after the hero button, to #pricing, where the add-ons sit inside the price card', () => {
  const cta = between(PAGE, '<div class="cta">', '</div>');
  assert.match(cta, /id="cv3b-hero-cta"[^>]*>Book a 20-minute call<\/a><a class="cta-price" href="#pricing">See pricing<\/a>$/);
  assert.equal((PAGE.match(/class="cta-price"/g) || []).length, 1);
  const main = between(PAGE, '<div class="bill__main">', '<p class="never">');
  assert.ok(main.indexOf('$399') < main.indexOf('$2.99') && main.indexOf('$2.99') < main.indexOf('<div class="addons addons--in">'), '$399, per-call prices, then add-ons, in one card');
  assert.deepEqual([...main.matchAll(/<tr><td>([^<]+)<\/td>/g)].map((m) => m[1]), ['+$199', '+$149', '+$99']);
  assert.match(text(main), /\$2\.99 per billable inbound call we answer/);
  assert.match(PAGE, /<div class="cv3b-sticky" id="cv3b-sticky" hidden>\s*<a class="link" href="#pricing">See pricing<\/a>/);
});

test('calendar page booked state (31 Oct 2026): says "You’re booked", marks both steps done (two steps since 14 Dec 2026), and a refresh shows that instead of the calendar; booking still counted once', () => {
  assert.match(SCHED, /assets\/schedule\.js\?v=20261229a"/, 'schedule.js cache-busted');
  const panel = between(SCHED, '<div class="cv3b-booked" id="cv3b-booked" hidden>', '</div>');
  assert.match(panel, /Your calendar invite is on its way to your email, with the time and how to join the call\./);
  assert.match(panel, /Need a different time\? Use the reschedule link in that email\./);
  assert.ok(SCHED.indexOf('id="cv3b-booked"') > SCHED.indexOf('id="cv3b-cal"') && SCHED.indexOf('id="cv3b-booked"') < SCHED.indexOf('class="cv3b-schedule__later"'), 'between the calendar and the "later" line');
  // 2 Nov 2026: the flag is the booked enquiry's id, so a new enquiry in the same tab gets a fresh calendar
  assert.match(SJS, /var sub = JSON\.parse\(stored\('cvx_lead_sub'\) \|\| 'null'\); if \(sub && sub\.id\) leadRef = String\(sub\.id\);/);
  assert.match(SJS, /var booked = !!leadRef && stored\('cvx_lp_booked'\) === leadRef;/);
  assert.match(SJS, /if \(leadRef\) \{ try \{ sessionStorage\.setItem\('cvx_lp_booked', leadRef\); \}/);
  assert.doesNotMatch(SJS, /setItem\('cvx_lp_booked', '1'\)|stored\('cvx_lp_booked'\) === '1'/, 'no plain "booked" flag left');
  assert.match(SJS, /title\.textContent = first \? 'You\\u2019re booked, ' \+ first \+ '\.' : 'You\\u2019re booked\.';/);
  assert.match(SJS, /if \(booked\) showBooked\(\);\s*else \{\s*var s = doc\.createElement\('script'\);/, 'a refresh after booking does not load Calendly again');
  assert.match(SJS, /if \(ready \|\| booked\) return;/, 'no "calendar didn’t load" message once booked');
  assert.match(SJS, /case 'calendly\.event_scheduled':\s*booked = true; showBooked\(\);\s*trackBooking\(d\.payload, e\.source\);/);
  assert.match(SJS, /if \(claimed\(key\)\) return;\s*record\('callvix_meeting_booked'/);
  assert.equal((SJS.match(/record\('callvix_meeting_booked'/g) || []).length, 1);
});

test('speed pass (2 Nov 2026, kept for D2): no stylesheet request on the page, light photo sizes, lighter poster and logo', () => {
  const A = '/pest-control-answering-service/assets/';
  assert.equal((PAGE_RAW.match(/^<style id="lpd-css">$/gm) || []).length, 1, 'one inline block (lpd.css names it in a comment)');
  assert.equal(PAGE_RAW.match(/<style id="lpd-css">\n([\s\S]*?)\n<\/style>/)[1], LCSS.replace(/\n$/, ''), 'inline block equals lpd.css');
  assert.doesNotMatch(head(PAGE), /<link[^>]+rel="stylesheet"|inter-latin\.woff2/, 'no stylesheet link and no web font on the landing page');
  assert.ok(head(PAGE).indexOf('googletagmanager.com/gtm.js') < head(PAGE).indexOf('<style id="lpd-css">'), 'GTM snippet still first in <head>');
  assert.match(PAGE, new RegExp('srcset="' + A + 'cv3b-tech-480\\.webp 480w, ' + A + 'cv3b-tech-640\\.webp 640w" sizes="\\(max-width: 899px\\) calc\\(100vw - 40px\\), 540px" width="640" height="427" decoding="async"'));
  assert.match(PAGE, new RegExp('srcset="' + A + 'video/callvix-lp-poster-720\\.webp 720w, ' + A + 'video/callvix-lp-poster-960\\.webp 960w, ' + A + 'video/callvix-lp-poster\\.webp 1280w" sizes="\\(max-width: 920px\\) 100vw, 880px"'));
  assert.equal((PAGE.match(/cv3b-pestmaster-mark\.webp"/g) || []).length, 1);
  for (const f of ['cv3b-tech-480.webp', 'cv3b-tech-640.webp', 'cv3b-pestmaster-mark.webp', 'cv3b-logo-white.webp', 'video/callvix-lp-poster-720.webp', 'video/callvix-lp-poster-960.webp'])
    assert.ok(existsSync(join(ROOT, DIR, 'assets', f)), f);
});

/* Closing copy (owner-approved 5 Nov 2026): changes 1-6 from the before/after review, plus the logo going back to the top. */
test('closing (D2): booking heading, agenda, qualifier, reassurance line, and the logo returns to the top', () => {
  const book = between(PAGE, 'id="book"', '</section>');
  assert.match(book, /<h2 class="sec-title" id="cv3b-book-title" tabindex="-1">Stop sending new callers to voicemail\.<\/h2>/);
  assert.match(book, /<p class="sec-lede">In 20 minutes we’ll walk through one of your real calls under your rules, settle your coverage window, and go over the fees that would apply to you\.<\/p>/);
  assert.match(book, /<p class="book-qual">For U\.S\. pest control business owners and office teams\. This is a service conversation, not a pest-treatment appointment\.<\/p>/);
  assert.match(book, /id="cv3b-submit" type="submit">Continue to pick a time<\/button><\/p>\s*<p class="cv3b-reassure">No obligation · Month-to-month · No setup fee · Nothing goes live until you approve it\.<\/p>\s*<p class="cv3b-consent">/, 'reassurance sits between the button and the privacy line');
  for (const old of ['you’ll leave with a call plan and your monthly cost', 'Which calls to send us: overflow or every call', 'Your monthly cost, from the prices above']) assert.ok(!PAGE.includes(old), 'old copy gone: ' + old);
  assert.match(PAGE_RAW, /<body id="top">/);
  assert.equal((PAGE_RAW.match(/id="top"/g) || []).length, 1);
  assert.match(PAGE, /<a class="logo" href="#top">/);
  assert.match(PAGE, /<nav aria-label="Page sections"><a class="nav-link" href="#example">One call<\/a><a class="nav-link" href="#setup">Your rules<\/a><a class="nav-link" href="#pricing">Pricing<\/a>/);
  assert.match(between(PAGE, '<footer>', '</footer>'), /Software names are trademarks of their respective owners; Callvix Solutions is not affiliated with them\./);
});

/* FAQ and small fixes (owner-approved 8 Nov 2026, after the Clarity review): smoother answers with the same facts,
   the hero label and pest list as plain text (visitors tapped them like buttons), and a working Microsoft privacy link. */
test('FAQ (D2, 13 Dec 2026; eight questions since 29 Dec 2026): full card terms without a notice period, same claims rules', () => {
  const faq = between(PAGE, 'id="faq"', '</section>');
  const qs = [...faq.matchAll(/<details(?: open)?><summary>([^<]+)<\/summary>([\s\S]*?)<\/details>/g)].map((m) => [m[1], text(m[2])]);
  assert.deepEqual(qs.map((q) => q[0]), ['Are the people answering real?', 'Will callers know they’ve reached an outside service?', 'Can we keep our phone number?', 'What hours can you cover?', 'What happens when a call doesn’t fit our rules?', 'Do we need the CRM add-on to book visits?', 'How do billing and cancelling work?', 'What do you need from us to start?']);
  const bill = qs[6][1];
  for (const part of ['Your first month’s fee is due when you sign', 'on the same day each month, you pay the coming month’s fee plus the previous month’s call charges',
    'Before your start date, cancelling takes effect at once.', 'refunded in full if onboarding hasn’t begun', 'If we cancel or can’t provide the service before your start date, you get a full refund.',
    'After your start date, either of us can cancel by email.', 'the last charge is pro-rated by the day', 'one final charge covers any calls not yet billed',
    'If it isn’t paid within 7 days, we may pause the service until it is'])
    assert.ok(bill.includes(part) || bill.includes(part.charAt(0).toUpperCase() + part.slice(1)), part);
  assert.doesNotMatch(qs.flat().join(' '), /notice|integrates with|syncs to|connects directly|partner|24\/7|per minute|illustrat|\bAI\b|automated (assistant|system)/i, 'claims policy');
});

test('plain hero label and pest list (8 Nov 2026), and the Microsoft privacy link', () => {
  const pill = CSS.match(/\[data-callvix-v3b\] \.cv3b-pill \{[^}]*\}/)[0];
  assert.doesNotMatch(pill, /border|background|padding|border-radius/, 'the label is plain text, not a chip');
  const li = CSS.match(/\[data-callvix-v3b\] \.cv3b-trained__list li \{[^}]*\}/g);
  assert.equal(li.length, 3);
  for (const r of li) assert.doesNotMatch(r, /border|background|padding|border-radius/, 'pests are a plain icon list, not chips');
  const priv = read('privacy-policy.html');
  assert.match(priv, /href="https:\/\/www\.microsoft\.com\/en-us\/privacy\/privacystatement"/);
  assert.doesNotMatch(priv, /privacy\.microsoft\.com\/privacystatement/, 'old address redirected to a missing page');
});

/* Interaction fixes (owner-approved 12 Nov 2026, after the Clarity recordings): the header unpins on short screens
   (a phone held sideways), an email typo hint, and form errors announced to screen readers. */
test('interaction fixes (12 Nov 2026): short-screen header, email typo hint, announced errors', async () => {
  assert.doesNotMatch(LCSS, /\.top\{[^}]*position:\s*(sticky|fixed)/, 'D2 header scrolls away, so it never covers a sideways phone');
  const card = between(PAGE, '<div class="panel cv3b-lead" id="cv3b-lead">', '</form>');
  assert.match(card, /<input class="cv3b-input" id="cv3b-email" [^>]*aria-describedby="cv3b-email-error cv3b-email-hint">\s*<p class="cv3b-field__hint" id="cv3b-email-hint" hidden><\/p>/);
  assert.match(card, /<p class="cv3b-visually-hidden" id="cv3b-field-live" aria-live="polite"><\/p>/);
  assert.match(LCSS, /\.cv3b-field__hint-use\{[^}]*min-height:44px;/, 'the suggestion is a 44px tap target');
  // the suggestion rule, run from the real file
  const src = read(`${DIR}/assets/cv3b.js`);
  const body = src.slice(src.indexOf('var COMMON'), src.indexOf('var emailInput'));
  const suggestEmail = new Function(body + '\nreturn suggestEmail;')();
  const want = { 'jo@gmial.com': 'jo@gmail.com', 'jo@gmail.con': 'jo@gmail.com', 'jo@yaho.com': 'jo@yahoo.com', 'jo@hotmial.com': 'jo@hotmail.com',
    'jo@icloud.co': 'jo@icloud.com', 'jo@comcast.nte': 'jo@comcast.net', 'jo@acme.con': 'jo@acme.com',
    'jo@gmail.com': '', 'jo@mail.com': '', 'jo@ne.com': '', 'jo@abc.com': '', 'jo@pro.com': '', 'jo@pestpros.com': '', 'owner@gmx.us': '' };
  for (const [v, s] of Object.entries(want)) assert.equal(suggestEmail(v), s, v);
  // errors: announced when a field is left, never twice on "Continue"
  assert.match(src, /if \(!check\(name\) && !wasWrong\) announce\(CHECKS\[name\]\(input\.value\.trim\(\)\)\);/);
  assert.doesNotMatch(between(src, "form.addEventListener('submit'", "sendLead(p, slow)"), /announce\(/, 'submit relies on focus + aria-describedby');
});

/* Form measurement (13 Dec 2026, owner: "do it in the best way you see"): details_started counts only the visitor's own
   click, tap or tab into the form, never the focus a booking button puts there; details_edited is the first real value. */
test('form measurement (13 Dec 2026): details_started ignores button focus, details_edited on the first real value', () => {
  assert.match(JS, /var autoFocus = false;/);
  assert.match(JS, /form\.addEventListener\('focusin', function \(\) \{ if \(!autoFocus\) markStarted\(\); \}\);/);
  assert.match(JS, /form\.addEventListener\('pointerdown', markStarted\);/);
  const onInput = between(JS, "form.addEventListener('input', function (e) {", '\n    });');
  assert.match(onInput, /t\.type === 'hidden' \|\| t\.type === 'checkbox' \|\| t\.name === 'website' \|\| !String\(t\.value \|\| ''\)\.trim\(\)\) return;/, 'hidden fields, the honeypot and empty values never count');
  assert.match(onInput, /record\('callvix_booking_step', \{ booking_step: 'details_edited', cta_location: lastCta \}\);/);
  assert.equal((JS.match(/booking_step: 'details_started'/g) || []).length, 1, 'one place records details_started');
  assert.match(JS, /var openedAt = Date\.now\(\), formStarted = false, formEdited = false, busy = false;/, 'own flag names: the video code has its own `started` in the same scope');
  assert.doesNotMatch(between(JS, 'var markStarted', "record('callvix_booking_step', { booking_step: 'details_edited'"), /[^A-Za-z_]started\b|[^A-Za-z_]edited\b/, 'form code never touches the video flag');
  // run the real handlers: a button focus is not a start; a click, then typing, gives one start and one edit
  const src = read(`${DIR}/assets/cv3b.js`);
  const start = src.indexOf('    var markStarted'), end = src.indexOf("\n\n", src.indexOf("form.addEventListener('input'"));
  const events = []; const state = {}; const h2 = {};
  new Function('form', 'record', 'state', 'var formStarted = false, formEdited = false, lastCta = "hero"; var autoFocus = false; state.setAuto = function (v) { autoFocus = v; };\n' + src.slice(start, end))({ addEventListener: (t, f) => { h2[t] = f; } }, (n, p) => events.push(p.booking_step), state);
  state.setAuto(true); h2.focusin(); state.setAuto(false);
  assert.deepEqual(events, [], 'button focus is not counted');
  h2.input({ target: { type: 'text', name: 'website', value: 'x' } });
  h2.input({ target: { type: 'text', name: 'name', value: '  ' } });
  h2.input({ target: { type: 'checkbox', name: 'sms_consent', value: 'yes' } });
  assert.deepEqual(events, [], 'honeypot, blank values and the SMS checkbox are not counted as an edit');
  h2.input({ target: { type: 'text', name: 'name', value: 'D' } });
  h2.input({ target: { type: 'text', name: 'name', value: 'Da' } });
  h2.pointerdown();
  assert.deepEqual(events, ['details_started', 'details_edited'], 'one start, one edit');
});

test('14 Dec 2026: no line under the video; desktop price card in two columns with the terms underneath', () => {
  assert.doesNotMatch(PAGE_RAW, /Listen for|one-minute version|cv3b-video-title/, 'video line removed (owner)');
  assert.doesNotMatch(JS, /cv3b-video-title/, 'fallback player no longer points at the removed line');
  assert.match(JS, /v\.setAttribute\('aria-label', 'Video: how a call is handled'\)/);
  const bill = between(PAGE, '<div class="bill">', '<p class="pricing-cta">');
  assert.ok(bill.indexOf('<div class="bill__a">') < bill.indexOf('class="percall"') && bill.indexOf('class="percall"') < bill.indexOf('<div class="bill__b">'), 'price + per call in the first column');
  assert.ok(bill.indexOf('<div class="bill__b">') < bill.indexOf('addons--in') && bill.indexOf('addons--in') < bill.indexOf('class="never"'), 'add-ons, included, never billed in the second column');
  const desk = between(LCSS, '@media (min-width:900px){\n  .bill{grid-template-columns:1fr}', '\n}');
  assert.match(desk, /\.bill__main\{display:grid;grid-template-columns:1fr 1fr/);
  assert.match(desk, /\.bill \.terms\{display:grid;grid-template-columns:1fr 1fr/);
});

test('14 Dec 2026: two booking steps on the form and the calendar page; booked marks both done', () => {
  const sched = read(`${DIR}/schedule/index.html`);
  const SJ = read(`${DIR}/assets/schedule.js`);
  assert.doesNotMatch(PAGE_RAW + sched, /Talk for 20 minutes/);
  const li = between(sched, '<ol class="cv3b-next cv3b-next--progress"', '</ol>').match(/<li/g) || [];
  assert.equal(li.length, 2, 'calendar page shows two steps');
  assert.match(sched, /class="is-current" aria-current="step"><span class="cv3b-next__n" aria-hidden="true">2<\/span>Pick a time<\/li>/);
  const fn = between(SJ, 'function showBooked() {', "if (title)");
  assert.match(fn, /for \(var i = 0; i < steps\.length; i\+\+\) \{ steps\[i\]\.className = 'is-done'; steps\[i\]\.removeAttribute\('aria-current'\); \}/);
  assert.doesNotMatch(fn, /steps\[2\]/);
});


test('14 Dec 2026: the video spans the quote width on desktop (one column), no shadow ring on navy; instruction card full width on tablets', () => {
  // The text beside the video was removed, so the 1.3fr/1fr grid left the video in a half-width column on desktop.
  const last = (sel) => { const all = [...LCSS.matchAll(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}', 'g'))]; return all.length ? all[all.length - 1][1] : ''; };
  assert.match(last('.proof .video'), /grid-template-columns:1fr(;|$)/);
  assert.match(last('.proof .cv3b-video__frame'), /box-shadow:none/);
  assert.match(LCSS, /@media \(max-width:899px\)\{\.setup \.sheet\{max-width:none\}\}/);
  // and the inlined copy matches the stylesheet
  const inl = PAGE_RAW.match(/^<style id="lpd-css">\n?([\s\S]*?)<\/style>/m)[1];
  assert.ok(inl.includes('.proof .video{grid-template-columns:1fr}') && inl.includes('.proof .cv3b-video__frame{box-shadow:none}') && inl.includes('.setup .sheet{max-width:none}'));
});

test('14 Dec 2026: price and what the call gives them sit right under the hero button (owner pick from the old-page comparison)', () => {
  const hero = between(PAGE, '<section class="hero"', '</section>');
  const cta = hero.indexOf('id="cv3b-hero-cta"'), note = hero.indexOf('class="cta-note"');
  assert.ok(cta > 0 && note > cta, 'note comes after the hero button');
  const text = between(hero, 'class="cta-note"', '</p>').replace(/<[^>]+>/g, '');
  assert.match(text, /You’ll leave with a call plan and your monthly cost\./);
  assert.match(text, /\$399 a month for 9 weekday hours \+ \$2\.99 per answered call/);
  assert.match(text, /Month-to-month · No setup fee/);
  assert.doesNotMatch(text, /per inbound call|per minute/);
});

/* Run the deployed message listener without submitting data or loading third-party scripts. */
function calendarTestPage(memory, search = '', previous = {}) {
  const messages = [], hooks = {}, session = new Map([
    ['cvx_lead_sub', JSON.stringify({ id: 'lead.zz0000.123abc' })],
    ['cvx_calendar_return', JSON.stringify(previous)]
  ]);
  const link = { addEventListener(type, fn) { hooks[type] = fn; } };
  const fallback = { querySelector: () => link };
  const frame = { contentWindow: {} }, requests = [];
  const box = { appendChild() {}, removeAttribute() {}, querySelector: () => frame };
  const window = {
    crypto: globalThis.crypto, dataLayer: messages, setTimeout() {}, navigator: {},
    fetch: async (url, options) => requests.push({url, body: JSON.parse(options.body)}),
    addEventListener(type, fn) { hooks[type] = fn; },
    Calendly: { initInlineWidget(options) { hooks.widget = options; } }
  };
  const storage = map => ({ removeItem: k => map.delete(k), getItem: k => map.get(k), setItem: (k, v) => map.set(k, v) });
  const document = {
    querySelector: k => ({ '#cv3b-cal-fallback': fallback, '#cv3b-cal': box })[k],
    querySelectorAll: () => [], createElement: () => ({}), head: { appendChild(s) { s.onload(); } }
  };
  vm.runInNewContext(SJS, { window, document, location: { search }, URL, URLSearchParams,
    TextEncoder, sessionStorage: storage(session), localStorage: storage(memory) });
  function confirm(id, origin = 'https://calendly.com', source = frame.contentWindow) {
    hooks.message({ origin, source, data: { event: 'calendly.event_scheduled', payload: {
      event: { uri: 'https://api.calendly.com/scheduled_events/' + id }
    } } });
  }
  return { link, hooks, confirm, session, window, document, requests, bookings: () => messages.filter(m => m.event === 'callvix_meeting_booked') };
}

test('calendar: backup preserves the source, restores it after link decoration, and records only a step', () => {
  const page = calendarTestPage(new Map(), '?utm_campaign=spring%20test&utm_source=google&utm_medium=cpc&utm_content=unit&utm_term=pest&gclid=ignore&email=ignore', { utm_source: 'older' });
  page.link.href = 'https://calendly.com/changed';
  page.hooks.click();
  const url = new URL(page.link.href);
  assert.equal(url.origin, 'https://calendly.com');
  assert.deepEqual(Object.fromEntries(url.searchParams), {utm_source: 'google', utm_medium: 'cpc',
    utm_campaign: 'spring test', utm_content: 'unit|cvx-fallback.lead.zz0000.123abc', utm_term: 'pest'});
  assert.equal(page.bookings().length, 0);
  const returning = calendarTestPage(new Map(), '', {utm_source: 'fb', gclid: 'ignore'});
  assert.equal(returning.hooks.widget.utm.utmSource, 'fb');
  assert.equal(new URL(returning.link.href).searchParams.get('utm_source'), 'fb');
  assert.ok(!returning.link.href.includes('ignore'));
});

test('calendar: dedupe across tabs, stable transaction ID across browsers, separate new appointments', async () => {
  const memory = new Map();
  const first = calendarTestPage(memory);
  first.confirm('mock-one', 'https://example.org');
  assert.equal(first.bookings().length, 0);
  first.confirm('mock-one'); first.confirm('mock-one');
  const wait = async () => { if (globalThis.crypto?.subtle) await new Promise(r => setTimeout(r, 60)); };
  await wait();
  assert.equal(first.bookings().length, 1);
  const id = first.bookings()[0].event_id;
  assert.ok(!id.includes('mock-one'));
  const second = calendarTestPage(memory);
  second.confirm('mock-one'); second.confirm('mock-two');
  const clean = calendarTestPage(new Map());
  clean.confirm('mock-one');
  await wait();
  assert.equal(second.bookings().length, 1);
  assert.notEqual(second.bookings()[0].event_id, id);
  assert.equal(clean.bookings()[0].event_id, id);
});

test('accepted lead waits for the Ads container and has a bounded fallback', () => {
  const source = JS.slice(JS.indexOf('function countLead('), JS.indexOf('function say(text)'));
  function fixture() {
    const timers = new Map(), events = [], state = {};
    let visits = 0;
    const context = {
      stored: k => state[k], store: (k,v) => { state[k] = v; },
      goToCalendar: () => visits++, lastCta: 'hero',
      window: {dataLayer: [], setTimeout: (fn, ms) => timers.set(ms, fn)},
      record: (event, props, opts) => { if (event === 'generate_lead') events.push({props, opts}); }
    };
    vm.runInNewContext(source + "\ncountLead({event_id:'lead.test.one',phone:'2025550143'});", context);
    assert.equal(events.length, 1);
    assert.equal(events[0].props.event_id, 'lead.test.one');
    return { done: events[0].opts.eventCallback, tick: ms => timers.get(ms)(), visits: () => visits };
  }
  const first = fixture();
  first.done('AW-18539134842'); first.tick(350); assert.equal(first.visits(), 0);
  first.done('GTM-PJFS7HV5'); assert.equal(first.visits(), 1);
  first.done('GTM-PJFS7HV5'); first.tick(1800); assert.equal(first.visits(), 1);
  const fast = fixture();
  fast.done('GTM-PJFS7HV5'); assert.equal(fast.visits(), 0);
  fast.tick(350); assert.equal(fast.visits(), 1);
  const offline = fixture();
  offline.tick(350); offline.tick(1800); offline.done('GTM-PJFS7HV5');
  assert.equal(offline.visits(), 1);
});

test('Schedule uses the embedded confirmation ID once and keeps private data out of the pixel', async () => {
  const receipt = '1'.repeat(64), uuid = '12345678-1111-4222-8333-987654321abc';
  const start = (search = '', lead = 'lead.zz0000.123abc') => {
    const page = calendarTestPage(new Map(), search);
    page.session.set('cvx_booking_receipt', JSON.stringify({lead, value: receipt}));
    return page;
  };
  const visit = start();
  visit.confirm(uuid); visit.confirm(uuid);
  const excluded = [start('?utm_campaign=test-lead-ignore'), start('?cvx_internal=1'), start('', 'other'),
    start(), start(), start(), start(), start(), start()];
  excluded[3].window.navigator.globalPrivacyControl = true;
  excluded[4].document.cookie = 'x=y; cvx_internal=1';
  excluded[5].window.navigator.doNotTrack = '1';
  excluded[6].session.delete('cvx_booking_receipt');
  for (const p of excluded.slice(0,7)) p.confirm(uuid);
  excluded[7].confirm(uuid, 'https://calendly.com', {});
  excluded[8].confirm('invalid');
  await new Promise(resolve => setTimeout(resolve, 60));
  assert.equal(visit.bookings().length, 1);
  assert.equal(visit.requests.length, 1);
  assert.deepEqual(visit.requests[0], {url: '/pest-control-answering-service/send.php',
    body: {action:'confirmed_schedule',event_id:visit.bookings()[0].event_id,receipt}});
  assert.equal(visit.session.has('cvx_booking_receipt'), false);
  assert.ok(!JSON.stringify(visit.window.dataLayer).includes(receipt));
  for (const p of excluded) assert.equal(p.requests.length, 0);
});
