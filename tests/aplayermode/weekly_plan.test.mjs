// The free one-page plan at aplayermode.com/weekly-plan/: its sums, its privacy promise, what it says
// next to the store buttons, and that a person and a search engine can both find it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (p) => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const html = read('aplayermode/pages/weekly-plan.html');
const js = read('aplayermode/weekly-plan.js');

const sandbox = {};
sandbox.globalThis = sandbox;
vm.runInNewContext(js, sandbox);
const { sums, fit, asText } = sandbox.APM_PLAN;
const week = { 'hours-work': '45', 'hours-meet': '19', 'hours-admin': '5' };

test('box 2 takes meetings and admin off, then holds back a third to the half hour', () => {
  assert.deepEqual({ ...sums(week) }, { left: 21, held: 7, promise: 14 });
  assert.deepEqual({ ...sums({ 'hours-work': '40', 'hours-meet': '10', 'hours-admin': '5' }) }, { left: 25, held: 8.5, promise: 16.5 });
  assert.equal(sums({ 'hours-work': '  ' }), null);
  assert.deepEqual({ ...sums({ 'hours-work': '10', 'hours-meet': '15' }) }, { left: -5, held: 0, promise: 0 });
});

test('box 3 says when the plan does not fit, and only then', () => {
  const over = fit({ ...week, 'hrs-1': '10', 'hrs-2': '6', 'hrs-3': '3' });
  assert.equal(over.over, true);
  assert.equal(over.text, 'You planned 19 hours into 14. Move something to box 5.');
  assert.equal(fit({ ...week, 'hrs-1': '14' }).over, false);
  assert.equal(fit({ ...week, 'hrs-1': '14.5' }).over, true);
  assert.match(fit({ 'hrs-1': '2' }).text, /Fill in box 2/);
  assert.match(fit({ 'hours-work': '10', 'hours-meet': '10' }).text, /Cut a meeting/);
});

test('copy carries what was typed', () => {
  const text = asText({ ...week, result: 'Sign Northgate', 'outcome-1': 'Proposal', 'hrs-1': '6' });
  assert.match(text, /Sign Northgate/);
  assert.match(text, /- Proposal \| Hours: 6/);
  assert.match(text, /hours I can promise 14/);
});

test('"nothing you type leaves this page" is true: no form, no field name, no network or recording', () => {
  assert.match(html, /nothing you type leaves this page/);
  assert.doesNotMatch(html, /<form\b/i);
  assert.doesNotMatch(html, /<(input|textarea|select)\b[^>]*\sname=/i);
  assert.doesNotMatch(html, /clarity|session-recording|gtag|googletagmanager|sendBeacon/i);
  assert.doesNotMatch(js, /\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|new Image|\blocation\b|\.src\s*=|\.href\s*=|\.action\s*=|document\.cookie/);
  const scripts = [...html.matchAll(/<script\b[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1].split('/').pop());
  // A new script on this page has to be read for what it sends before it joins the list.
  assert.deepEqual(scripts, ['domain-context.js', 'config.js', 'qrcode-generator-1.4.4.js', 'app.js', 'preview-links.js', 'weekly-plan.js']);
});

test('by the store buttons: AI not a coach, the price and that it renews, both stores, no frozen count', () => {
  const aside = html.slice(html.indexOf('id="get-the-app"'), html.indexOf('</aside>'));
  const firstButton = aside.indexOf('data-store=');
  for (const line of ['is AI, not a human coach, therapist or licensed advisor', 'It can be wrong', '$9.99 a month for the first 100 members', '$24.99 a month from month four', 'Renews every month until cancelled']) {
    const at = aside.indexOf(line);
    assert.ok(at > -1 && at < firstButton, `"${line}" must come before the store buttons`);
  }
  assert.match(aside, /data-store="ios" href="https:\/\/apps\.apple\.com\/[^"]*id6834891654"/);
  assert.match(aside, /data-store="android" href="https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.aplayermode\.app/);
  assert.match(aside, /data-founding-left hidden><\/p>/);
});

test('the coaching price carries its year, scope, source and the limit of the comparison', () => {
  const at = html.indexOf('$272');
  assert.ok(at > -1);
  const near = html.slice(at, at + 420);
  assert.match(near, /2022 average, North America/);
  assert.match(near, /href="https:\/\/coachingfederation\.org\/[^"]+\.pdf"/);
  assert.match(near, /not the same service/);
});

test('the worked example is labelled fictional', () => {
  assert.match(html, /Example\. Dana is fictional\./);
});

test('the page can be found: route, preview map, sitemap, llms and links from the pages people arrive on', () => {
  assert.equal(JSON.parse(read('config/aplayermode_content_pages.json')).pages['/weekly-plan/'], '/aplayermode/pages/weekly-plan.html');
  assert.match(read('aplayermode/preview-links.js'), /'\/weekly-plan\/'/);
  assert.match(read('aplayermode/sitemap.xml'), /<loc>https:\/\/aplayermode\.com\/weekly-plan\/<\/loc>/);
  assert.match(read('aplayermode/llms.txt'), /https:\/\/aplayermode\.com\/weekly-plan\//);
  assert.doesNotMatch(html, /noindex/);
  for (const page of ['aplayermode/index.html', 'aplayermode/pages/founders.html', 'aplayermode/pages/coaching.html', 'aplayermode/pages/ai-chief-of-staff.html', 'aplayermode/pages/routines-weekly-planning-routine.html']) {
    assert.match(read(page), /href="\/weekly-plan\/"/, page);
  }
  const routine = read('aplayermode/pages/routines-weekly-planning-routine.html');
  assert.ok(routine.indexOf('href="/weekly-plan/"') < routine.indexOf('<h2'), 'the routine page links the plan near its top');
});

test('the plan page serves its own fonts, so typing fetches nothing from anyone else', () => {
  const css = read('aplayermode/weekly-plan.css');
  for (const [name, text] of [['page', read('aplayermode/pages/weekly-plan.html')], ['stylesheet', css]]) {
    assert.doesNotMatch(text, /fonts\.(?:googleapis|gstatic)\.com|url\(\s*['"]?(?:https?:)?\/\//, `the ${name} fetches from another site`);
  }
  const faces = [...css.matchAll(/@font-face \{[^}]*\}/g)].map((m) => m[0]);
  for (const family of ['Outfit', 'Nunito Sans']) {
    const own = faces.filter((f) => f.includes(`'${family}'`));
    assert.ok(own.some((f) => /U\+0000-00FF/.test(f)) && own.some((f) => /U\+0100-/.test(f)), `${family} lacks a plain or accented set`);
  }
  for (const face of faces) {
    const [, file] = face.match(/url\('([^']+)'\)/);
    assert.equal(fs.readFileSync(new URL(`../../aplayermode/${file}`, import.meta.url)).subarray(0, 4).toString(), 'wOF2', file);
  }
});
