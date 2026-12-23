// The coaching site's page pause (22 Dec 2026). Uses the engine's own mode rules, so it proves what a run
// does, not what the config looks like. aplayermode.com must keep publishing.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolveMode, rulesFor } from '../node_modules/search-loop/src/mode.mjs';

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const BHPC = read('search-loop.config.json');
const APM = read('search-loop.aplayermode.config.json');
const run = async (cfg) => rulesFor((await resolveMode({ globalMode: 'normal', siteMode: cfg.mode })).mode);

test('billionairehighperformancecoach.com publishes no new page while paused, and still checks', async () => {
  const r = await run(BHPC);
  assert.equal(r.build, false, 'the daily run would still build pages');
  assert.equal(r.find, 'never');
  assert.equal(r.check, 'daily');
  assert.equal(BHPC.paused?.since, '2026-12-22');
  assert.match(BHPC.paused?.why || '', /Google stopped showing/);
  assert.match(BHPC.paused?.resume || '', /four straight weeks above 300/);
});

test('aplayermode.com still publishes', async () => {
  const r = await run(APM);
  assert.equal(APM.site, 'aplayermode.com');
  assert.equal(r.build, true);
  assert.equal(APM.paused, undefined);
  assert.ok((APM.cap?.max_per_day ?? 10) > 0, 'a zero daily cap publishes nothing'); // no cap block = the engine's 10 a day
});
