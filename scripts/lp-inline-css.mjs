// Copies pest-control-answering-service/assets/lpd.css into the landing page's <style id="lpd-css"> block
// (speed pass, owner-approved 2 Nov 2026: the page no longer waits for a separate stylesheet before it can paint).
// lpd.css (option D2, 13 Dec 2026) is the source of truth; the calendar page (schedule/index.html) links cv3b.css.
// Run after every lpd.css edit:  node scripts/lp-inline-css.mjs   (lp-answering.test.mjs fails if they differ)
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'pest-control-answering-service');
const css = readFileSync(join(DIR, 'assets', 'lpd.css'), 'utf8');
if (/<\/style/i.test(css)) throw new Error('lpd.css contains "</style", which would end the inline block early');
const pagePath = join(DIR, 'index.html');
const page = readFileSync(pagePath, 'utf8');
const block = `<style id="lpd-css">\n${css.replace(/\n$/, '')}\n</style>`;
const re = /<style id="lpd-css">[\s\S]*?<\/style>/;
if (!re.test(page)) throw new Error('no <style id="lpd-css"> block in index.html');
const next = page.replace(re, () => block);
if (next !== page) { writeFileSync(pagePath, next); console.log('index.html: inline CSS updated from lpd.css'); }
else console.log('index.html: inline CSS already matches lpd.css');
