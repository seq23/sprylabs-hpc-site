// The daily App Store switch (scripts/aplayermode/store_live_switch.mjs, apm-store-live.yml).
// It may only ever write our own US App Store URL into an empty stores.appStore, and an
// unreadable Apple answer must stop red, never read as "not live" or "live".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { readLookup, applySwitch, storesOf, run, CONFIG, LOOKUP_URL } from '../../scripts/aplayermode/store_live_switch.mjs';

const FX = new URL('./fixtures/apple-lookup/', import.meta.url);
const fx = (name) => fs.readFileSync(new URL(name, FX), 'utf8');
const URL_LIVE = 'https://apps.apple.com/us/app/a-player-mode/id6834891654';
const emptyConfig = () => fs.readFileSync(CONFIG, 'utf8').replace(/(\n\s*appStore:\s*)'[^']*'/, "$1''");
const reply = (status, body) => async () => ({ status, text: async () => body });

test('the lookup asks the US store for our bundle id', () => {
  const u = new URL(LOOKUP_URL);
  assert.equal(u.origin + u.pathname, 'https://itunes.apple.com/lookup');
  assert.equal(u.searchParams.get('bundleId'), 'com.aplayermode.app');
  assert.equal(u.searchParams.get('country'), 'us');
});

test('live: our app in the US store gives the clean https App Store URL', () => {
  assert.deepEqual(readLookup(200, fx('live.json')), { live: true, url: URL_LIVE });
});

test('not live: resultCount 0 (the real answer today) is a read, not a stop', () => {
  assert.deepEqual(readLookup(200, fx('not-live.json')), { live: false });
});

test('down or garbled: every unreadable answer is a named stop, never not-live', () => {
  for (const [status, body] of [[0, 'ECONNRESET'], [503, 'Service Unavailable'], [200, '<html>maintenance</html>'], [200, '{}'], [200, '{"resultCount":1,"results":[]}'], [200, '']]) {
    assert.throws(() => readLookup(status, body), e => e.reason === 'APPLE_LOOKUP_UNREADABLE', `${status} ${body}`);
  }
});

test('another country or another app is refused, never written', () => {
  assert.throws(() => readLookup(200, fx('wrong-country.json')), e => e.reason === 'APPLE_LOOKUP_UNEXPECTED');
  assert.throws(() => readLookup(200, fx('wrong-app.json')), e => e.reason === 'APPLE_LOOKUP_UNEXPECTED');
  // Each identity field is checked on its own: a matching URL never vouches for another bundle or id.
  assert.throws(() => readLookup(200, fx('live.json').replace('"com.aplayermode.app"', '"com.example.other"')), e => e.reason === 'APPLE_LOOKUP_UNEXPECTED');
  assert.throws(() => readLookup(200, fx('live.json').replace('"trackId": 6834891654', '"trackId": 111111111')), e => e.reason === 'APPLE_LOOKUP_UNEXPECTED');
  const httpUrl = fx('live.json').replace('https://apps.apple.com/us/', 'http://apps.apple.com/us/');
  assert.throws(() => readLookup(200, httpUrl), e => e.reason === 'APPLE_LOOKUP_UNEXPECTED');
  const otherHost = fx('live.json').replace('https://apps.apple.com/us/', 'https://apps.apple.com.evil.test/us/');
  assert.throws(() => readLookup(200, otherHost), e => e.reason === 'APPLE_LOOKUP_UNEXPECTED');
});

test('the switch writes only from empty to the URL, and touches nothing else', () => {
  const cfg = emptyConfig();
  const out = applySwitch(cfg, { live: true, url: URL_LIVE });
  assert.equal(out.written, 1);
  const before = storesOf(cfg), after = storesOf(out.text);
  assert.equal(after.appStore, URL_LIVE);
  assert.equal(after.googlePlay, before.googlePlay);
  assert.equal(out.text.replace(URL_LIVE, ''), cfg, 'more than the one value changed');
  // Already set (same or different URL): never overwritten.
  assert.equal(applySwitch(out.text, { live: true, url: URL_LIVE }).written, 0);
  const other = out.text.replace(URL_LIVE, 'https://apps.apple.com/us/app/x/id6834891654');
  assert.equal(applySwitch(other, { live: true, url: URL_LIVE }).text, other);
  // Not live: nothing changes, and a URL already there is never removed.
  assert.equal(applySwitch(out.text, { live: false }).text, out.text);
  assert.equal(applySwitch(cfg, { live: false }).written, 0);
});

test('a config without the appStore line is a named stop', () => {
  assert.throws(() => applySwitch('window.APM_LINKS = {};', { live: true, url: URL_LIVE }), e => e.reason === 'CONFIG_SHAPE_CHANGED');
});

test('run(): live writes the file; outage leaves it byte-identical and throws', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'store-live-run-'));
  const file = path.join(dir, 'config.js');
  const lines = [];
  try {
    fs.writeFileSync(file, emptyConfig());
    const out = await run({ fetchImpl: reply(200, fx('live.json')), configPath: file, log: l => lines.push(l), waitMs: 1 });
    assert.equal(out.written, 1);
    assert.equal(storesOf(fs.readFileSync(file, 'utf8')).appStore, URL_LIVE);
    assert.ok(lines.includes('OUTPUT 1 app_store_url_written'), lines.join('\n'));

    fs.writeFileSync(file, emptyConfig());
    let calls = 0;
    const down = async () => { calls++; throw new Error('ECONNRESET'); };
    await assert.rejects(run({ fetchImpl: down, configPath: file, log: () => {}, waitMs: 1 }), e => e.reason === 'APPLE_LOOKUP_UNREADABLE');
    assert.equal(calls, 3, 'the lookup is retried before stopping');
    assert.equal(fs.readFileSync(file, 'utf8'), emptyConfig());

    await assert.rejects(run({ fetchImpl: reply(500, 'oops'), configPath: file, log: () => {}, waitMs: 1 }), e => e.reason === 'APPLE_LOOKUP_UNREADABLE');
    assert.equal(fs.readFileSync(file, 'utf8'), emptyConfig());
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('--self-test passes end to end (live, not live, down, wrong country)', () => {
  const out = execFileSync(process.execPath, ['scripts/aplayermode/store_live_switch.mjs', '--self-test'], { encoding: 'utf8' });
  assert.match(out, /OUTPUT 4 self_tests_passed/);
});

test('the workflow runs it daily at 08:00 Central and on demand, then commits through the shared helper', () => {
  const wf = fs.readFileSync('.github/workflows/apm-store-live.yml', 'utf8');
  assert.match(wf, /cron: "0 14 \* \* \*"/);
  assert.match(wf, /workflow_dispatch:/);
  assert.match(wf, /node scripts\/aplayermode\/store_live_switch\.mjs\n/);
  assert.match(wf, /commit_and_push_if_changed\.sh/);
  assert.match(wf, /gh workflow run deploy-aplayermode-worker\.yml/);
});
