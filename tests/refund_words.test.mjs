// The $49 manual's refund words (counsel panel 22 Dec 2026). One source:
// scripts/lib/refund_words.cjs. These fail when a hand-written copy drifts, when
// a flat "all sales are final" comes back, or when a selling page or priced
// button would publish without the line.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createRequire } from 'node:module';
import { stripTags } from '../scripts/lib/html_text.mjs';

const require = createRequire(import.meta.url);
const words = require('../scripts/lib/refund_words.cjs');
const { excluded } = require('../scripts/lib/published_surface.cjs');
const { isRetiredFile } = require('../scripts/lib/spry_rescue.cjs');

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const BUY = new RegExp(words.BUY_LINK.source, 'i');
const URL_ = 'https://sprylabs.gumroad.com/l/billionaire-high-performance-coach?wanted=true';
const buy = (label) => `<a class="btn" href="${URL_}">${label}</a>`;
const lines = (html) => html.split('class="refund-line"').length - 1;

const published = [];
(function walk(dir, depth) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (depth === 0 && excluded(e.name)) continue;
    const full = path.join(dir, e.name);
    const rel = path.relative(root, full);
    if (e.isDirectory()) walk(full, depth + 1);
    else if (/\.(html|txt|md|json)$/.test(e.name) && !isRetiredFile(rel)) published.push(rel);
  }
})(root, 0);

test('the FAQ, the home answer and /legal carry the panel words exactly', () => {
  assert.equal(words.FAQ_ANSWER, 'All sales are final, except where the law gives you a right to cancel. The PDF arrives the moment you pay, so please look at the sample pages first. If your file does not open, or is not what we described, contact Spry Labs through Gumroad and we will send a working copy. If we cannot, we will refund you.');
  assert.match(read('faq.html'), new RegExp(`<h2>What about refunds\\?</h2>\\s*<p>\\s*${words.FAQ_ANSWER}\\s*</p>`));
  const home = read('index.html');
  assert.ok(home.includes(`"name":"Can I get a refund?","acceptedAnswer":{"@type":"Answer","text":"${words.FAQ_ANSWER}"`), 'home JSON-LD');
  assert.ok(home.includes(`>Can I get a refund?</h3><p style="margin: 0;">${words.FAQ_ANSWER}</p>`), 'home visible answer');
  assert.match(read('legal.html'), new RegExp(`<h2>Refunds</h2>\\s*<p>\\s*${words.LEGAL_REFUNDS}\\s*</p>`));
});

test('/legal names Gumroad as the processor', () => {
  const legal = read('legal.html');
  assert.ok(legal.includes('purchases are processed by Gumroad,'));
  assert.ok(!/processed by <a/.test(legal));
});

test('no published file says sales are final without the legal exception', () => {
  const sources = [...published, ...fs.readdirSync(path.join(root, 'data/search-loop/drafts')).map((f) => `data/search-loop/drafts/${f}`)];
  const flat = [];
  let seen = 0;
  for (const f of sources) {
    for (const m of read(f).matchAll(/sales (?:are )?final/gi)) {
      seen += 1;
      const after = read(f).slice(m.index + m[0].length, m.index + m[0].length + 60);
      if (!after.startsWith(', except where the law gives you a right to cancel')) flat.push(`${f}: ${m[0]}${after}`);
    }
  }
  assert.ok(seen >= 10, `only ${seen} mentions read; the scan is looking in the wrong place`);
  assert.deepEqual(flat, []);
});

test('a priced button gets the line beside it, and the footer gets it once', () => {
  const page = `<body><div class="cta-row">${buy('Get BHPC · $49')}</div><p>after</p><footer><p class="footer__checkout">${buy('Get Instant Access')} — instant download after purchase.</p></footer></body>`;
  const out = words.stamp(page, 'x/index.html');
  assert.equal(lines(out), 1, 'one line beside the priced button, none for the unpriced one');
  assert.ok(out.includes(`${buy('Get BHPC · $49')}</div><p class="refund-line"`), 'after the button row, not inside the flex row');
  assert.ok(out.includes(`instant download after purchase. ${words.BUTTON_LINE_HTML}</p></footer>`), 'footer line');
  assert.equal(words.stamp(out, 'x/index.html'), out, 'stamping twice adds nothing');
});

test('a button inside a paragraph gets the line after the paragraph; two in one row share it', () => {
  const para = words.stamp(`<body><p class="book-cta">${buy('Buy — $49')} <a href="/join">app</a></p></body>`, 'a.html');
  assert.ok(para.includes('<a href="/join">app</a></p><p class="refund-line"'));
  const row = words.stamp(`<body><div class="btn-row">${buy('$49')}${buy('$49 again')}</div><footer></footer></body>`, 'a.html');
  assert.ok(row.includes(`</div><p class="refund-line"`));
  assert.equal(lines(row), 2, 'one for the row, one in the footer');
});

test('every button on the download page gets the line, priced or not', () => {
  const page = `<body><div class="download-buy-row">${buy('I need this now')}</div><footer></footer></body>`;
  assert.ok(words.stamp(page, 'download.html').includes(`</div><p class="refund-line"`));
  assert.ok(!words.stamp(page, 'other.html').includes(`</div><p class="refund-line"`));
});

test('a page with the sentence already beside the button is not doubled; a page that sells nothing is untouched', () => {
  const own = `<body><p>${words.SENTENCE}</p>${buy('$49')}</body>`;
  assert.equal(lines(words.stamp(own, 'a.html')), 1, 'footer fallback only');
  const none = '<body><a href="/download.html">Get it for $49</a><footer></footer></body>';
  assert.equal(words.stamp(none, 'a.html'), none);
});

test('every published page that sells carries the line, and every priced button has it beside it', () => {
  const missing = [];
  let selling = 0;
  let buttons = 0;
  for (const f of published.filter((p) => p.endsWith('.html'))) {
    const source = read(f);
    if (!BUY.test(source)) continue;
    selling += 1;
    const out = words.stamp(source, f);
    if (!/<footer[\s\S]*except where the law|except where the law/i.test(out)) missing.push(`${f}: no line`);
    for (const m of out.matchAll(words.BUY_LINK)) {
      const end = out.indexOf('</a>', m.index);
      const label = stripTags(out.slice(m.index + m[0].length, end), '');
      if (f !== 'download.html' && !label.includes('$49')) continue;
      buttons += 1;
      if (!/sales are final, except where the law/i.test(out.slice(Math.max(0, m.index - 900), end + 1600))) missing.push(`${f}: ${label}`);
    }
  }
  assert.ok(selling > 100 && buttons > 20, `read ${selling} selling pages and ${buttons} priced buttons`);
  assert.deepEqual(missing, []);
});

test('a script that closes as </script > does not hide the priced button after it', () => {
  const page = '<body><script>var a;</script ><p><a href="https://spry.gumroad.com/l/billionaire-high-performance-coach">Get it for $49</a></p><script>var b;</script><footer></footer></body>';
  const out = words.stamp(page, 'a.html');
  assert.match(out, /Get it for \$49<\/a><\/p><p class="refund-line"/);
});

test('aplayermode pages publish every link to our other domains with nofollow; the coach domain keeps its own followed', () => {
  const page = `<body><div class="cta-row">${buy('Get BHPC · $49')}</div><footer></footer></body>`;
  const inside = /<a ([^<>]*)href="https:\/\/billionairehighperformancecoach\.com\/#inside"/g;
  const apm = [...words.stamp(page, 'aplayermode/pages/founders.html').matchAll(inside)];
  assert.equal(apm.length, 2, 'beside the button and in the footer');
  assert.ok(apm.every((m) => m[1].includes('rel="nofollow"')));
  const coach = [...words.stamp(page, 'download.html').matchAll(inside)];
  assert.equal(coach.length, 2);
  assert.ok(coach.every((m) => !m[1].includes('nofollow')));

  const followed = [];
  let links = 0;
  for (const f of published.filter((p) => p.startsWith('aplayermode/') && p.endsWith('.html'))) {
    for (const [tag] of words.stamp(read(f), f).matchAll(/<a\s[^<>]*href="https:\/\/(?:www\.)?(?:billionairehighperformancecoach|spryexecutiveos)\.com[^"]*"[^<>]*>/g)) {
      links += 1;
      if (!/\srel="[^"]*\bnofollow\b/.test(tag)) followed.push(`${f}: ${tag}`);
    }
  }
  assert.ok(links >= 25, `read ${links} links; the scan is looking in the wrong place`);
  assert.deepEqual(followed, []);
});
