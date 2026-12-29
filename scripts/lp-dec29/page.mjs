// Shared by the tests of the owner brief of 29 Dec 2026 (one test file per change, so a change and its tests revert together).
// The whole page runs in a browser with _callvix-live-tools/lp-brief-dec29-flow.mjs (real page + real PHP, no network).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../..', import.meta.url));
export const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const LP = 'pest-control-answering-service/';
export const between = (s, a, b) => { const i = s.indexOf(a); assert.ok(i !== -1, 'missing ' + a); const j = s.indexOf(b, i + a.length); assert.ok(j !== -1, 'missing ' + b); return s.slice(i, j); };
export const text = (h) => h.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/ ([.,;])/g, '$1').trim();
export const PAGE = read(LP + 'index.html').replace(/<style id="lpd-css">[\s\S]*?<\/style>/, '');
export const JS = read(LP + 'assets/cv3b.js');
export const CSS = read(LP + 'assets/lpd.css');
export const SCHED = read(LP + 'schedule/index.html');
export const SJS = read(LP + 'assets/schedule.js');
