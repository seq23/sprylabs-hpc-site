#!/usr/bin/env node
// The App Store switch for aplayermode.com (4 Dec 2026). Her words: "apple isnt live yet but we
// have switch to flip it on right when apple is live?" and "every day makes more sense".
//
// Once a day (.github/workflows/apm-store-live.yml, 08:00 Central) this reads Apple's public
// lookup for the app's bundle id in the US store. When Apple returns OUR app (bundle id AND
// Apple id both match, US storefront URL), it writes that https App Store URL into
// aplayermode/config.js stores.appStore, only ever from '' to the URL, and the workflow commits
// it so Pages ships it. Both listings are public and the pages carry the two store links in their
// HTML (22 Dec 2026), so no button waits on this run; with the URL already set it writes nothing.
//
// Census, every run: `OUTPUT <0|1> app_store_url_written` plus `APPLE: <state>`.
// Named stops (exit 1, red): APPLE_LOOKUP_UNREADABLE (network, HTTP, not JSON, no resultCount),
// APPLE_LOOKUP_UNEXPECTED (results, but none is our app in the US store), CONFIG_SHAPE_CHANGED.
// "Not live yet" and "already set" are real reads and exit 0 with OUTPUT 0.
// Proof: tests/aplayermode/store_live_switch.test.mjs (fixtures: live, not live, down, wrong app,
// wrong country) and `node scripts/aplayermode/store_live_switch.mjs --self-test`.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const BUNDLE_ID = 'com.aplayermode.app';
export const APPLE_ID = 6834891654; // App Store Connect app id (spry brain, Apps table)
export const COUNTRY = 'us';
export const LOOKUP_URL = `https://itunes.apple.com/lookup?bundleId=${BUNDLE_ID}&country=${COUNTRY}`;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const CONFIG = path.join(ROOT, 'aplayermode/config.js');

export class NamedStop extends Error {
  constructor(reason, detail) { super(`NAMED STOP [${reason}] ${detail}`); this.reason = reason; }
}

/** Apple's answer -> { live:false } or { live:true, url }. Anything unreadable is a NamedStop, never "not live". */
export function readLookup(status, body) {
  if (status !== 200) throw new NamedStop('APPLE_LOOKUP_UNREADABLE', `HTTP ${status} from ${LOOKUP_URL}`);
  let json;
  try { json = JSON.parse(body); } catch { throw new NamedStop('APPLE_LOOKUP_UNREADABLE', `answer is not JSON (${String(body).slice(0, 80)})`); }
  if (!json || typeof json.resultCount !== 'number' || !Array.isArray(json.results) || json.results.length !== json.resultCount) {
    throw new NamedStop('APPLE_LOOKUP_UNREADABLE', 'answer has no resultCount/results pair');
  }
  if (json.resultCount === 0) return { live: false };
  const ours = json.results.find(r => r && r.bundleId === BUNDLE_ID && r.trackId === APPLE_ID);
  if (!ours) throw new NamedStop('APPLE_LOOKUP_UNEXPECTED', `${json.resultCount} result(s), none is ${BUNDLE_ID} / ${APPLE_ID}`);
  let u;
  try { u = new URL(ours.trackViewUrl); } catch { throw new NamedStop('APPLE_LOOKUP_UNEXPECTED', `trackViewUrl is not a URL: ${ours.trackViewUrl}`); }
  const m = u.pathname.match(/^\/([a-z]{2})\/app\/(?:[a-z0-9-]+\/)?id(\d+)$/);
  if (u.protocol !== 'https:' || u.hostname !== 'apps.apple.com' || !m) {
    throw new NamedStop('APPLE_LOOKUP_UNEXPECTED', `trackViewUrl is not an App Store app page: ${ours.trackViewUrl}`);
  }
  if (m[1] !== COUNTRY) throw new NamedStop('APPLE_LOOKUP_UNEXPECTED', `storefront is "${m[1]}", not "${COUNTRY}": ${ours.trackViewUrl}`);
  if (Number(m[2]) !== APPLE_ID) throw new NamedStop('APPLE_LOOKUP_UNEXPECTED', `URL id ${m[2]} is not ${APPLE_ID}`);
  return { live: true, url: `https://apps.apple.com${u.pathname}` }; // query (?uo=4) dropped
}

export function storesOf(configText) {
  const sandbox = { window: {} };
  vm.runInNewContext(configText, sandbox);
  return sandbox.window.APM_LINKS && sandbox.window.APM_LINKS.stores;
}

/** The config text after the switch: only '' -> url. Returns { text, written, state }. */
export function applySwitch(configText, result) {
  const before = storesOf(configText);
  if (!before || typeof before.appStore !== 'string') throw new NamedStop('CONFIG_SHAPE_CHANGED', 'APM_LINKS.stores.appStore not found in config.js');
  if (!result.live) return { text: configText, written: 0, state: before.appStore ? 'not-live (config already has a URL, kept)' : 'not-live' };
  if (before.appStore !== '') return { text: configText, written: 0, state: before.appStore === result.url ? 'already-set' : `live, config holds a different URL (kept): ${before.appStore}` };
  const re = /(\n\s*appStore:\s*)''/g;
  const hits = configText.match(re) || [];
  if (hits.length !== 1) throw new NamedStop('CONFIG_SHAPE_CHANGED', `expected one "appStore: ''" line, found ${hits.length}`);
  const text = configText.replace(re, `$1'${result.url}'`);
  const after = storesOf(text);
  if (after.appStore !== result.url || after.googlePlay !== before.googlePlay) throw new NamedStop('CONFIG_SHAPE_CHANGED', 'the edit did not land as exactly one appStore change');
  return { text, written: 1, state: `live, wrote ${result.url}` };
}

export async function fetchLookup(fetchImpl = fetch, attempts = 3, waitMs = 5000) {
  let last;
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetchImpl(LOOKUP_URL, { signal: AbortSignal.timeout(20000), headers: { accept: 'application/json' } });
      const body = await res.text();
      if (res.status === 200) return { status: 200, body };
      last = { status: res.status, body };
    } catch (e) { last = { status: 0, body: String(e && e.message || e) }; }
    if (i < attempts) await new Promise(r => setTimeout(r, waitMs * i));
  }
  return last;
}

export async function run({ fetchImpl = fetch, configPath = CONFIG, write = true, log = console.log, waitMs } = {}) {
  const { status, body } = await fetchLookup(fetchImpl, 3, waitMs);
  const result = readLookup(status, body);
  const out = applySwitch(fs.readFileSync(configPath, 'utf8'), result);
  if (out.written && write) fs.writeFileSync(configPath, out.text);
  log(`APPLE: ${out.state}`);
  log(`OUTPUT ${out.written} app_store_url_written`);
  return out;
}

const FIXTURES = path.join(ROOT, 'tests/aplayermode/fixtures/apple-lookup');
async function selfTest() {
  const cfg = fs.readFileSync(CONFIG, 'utf8').replace(/(\n\s*appStore:\s*)'[^']*'/, "$1''");
  const tmp = fs.mkdtempSync(path.join((await import('node:os')).tmpdir(), 'store-live-'));
  const file = path.join(tmp, 'config.js');
  const fx = (name) => async () => ({ status: 200, text: async () => fs.readFileSync(path.join(FIXTURES, name), 'utf8') });
  const cases = [
    ['live', fx('live.json'), 1, null],
    ['not live', fx('not-live.json'), 0, null],
    ['down', async () => { throw new Error('ECONNRESET'); }, null, 'APPLE_LOOKUP_UNREADABLE'],
    ['wrong country', fx('wrong-country.json'), null, 'APPLE_LOOKUP_UNEXPECTED'],
  ];
  for (const [name, fetchImpl, want, stop] of cases) {
    fs.writeFileSync(file, cfg);
    let got, err;
    try { got = await run({ fetchImpl, configPath: file, log: () => {}, waitMs: 1 }); } catch (e) { err = e; }
    const ok = stop ? err && err.reason === stop && fs.readFileSync(file, 'utf8') === cfg : !err && got.written === want;
    if (!ok) { console.error(`SELF-TEST FAIL ${name}: ${err ? err.message : JSON.stringify(got)}`); process.exit(1); }
    console.log(`self-test ${name}: ok`);
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('OUTPUT 4 self_tests_passed');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const main = process.argv.includes('--self-test') ? selfTest() : run().then(out => {
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `written=${out.written}\n`);
  });
  main.catch(e => { console.error(e instanceof NamedStop ? e.message : `NAMED STOP [STORE_SWITCH_CRASHED] ${e && e.stack || e}`); console.log('OUTPUT 0 app_store_url_written'); process.exit(1); });
}
