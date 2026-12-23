// Owner ruling, 23 Dec 2026: A Player Mode publishes at most 3 new search pages a week.
// The engine (seq23/search-loop) has no weekly setting; it has a per-day limit
// (cap.max_per_day) and a per-run stage. So the weekly number is the build days in
// this repo's workflow times that limit, and this test reads both.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { expectedSite } from '../scripts/diagnostics/check_search_loop_week.mjs';

const workflow = fs.readFileSync('.github/workflows/search-loop.yml', 'utf8');
const config = JSON.parse(fs.readFileSync('search-loop.aplayermode.config.json', 'utf8'));
const job = workflow.split('\n  search-loop-aplayermode:\n')[1].split(/\n  [a-z][\w-]*:\n/)[0];
const crons = [...workflow.matchAll(/^\s*- cron: "([^"]+)"/gm)].map((m) => m[1]);
const ours = crons.filter((c) => job.match(/^\s*if: (.*)$/m)[1].includes(`'${c}'`));
const stageLine = job.match(/^\s*stage: (.*)$/m)[1];
const checkOnly = (cron) => stageLine.includes(`github.event.schedule == '${cron}' && 'check'`);
const days = (cron) => {
  const [, , dom, month, dow] = cron.split(' ');
  assert.deepEqual([dom, month], ['*', '*'], `${cron}: this test counts days of the week only`);
  if (dow === '*') return [0, 1, 2, 3, 4, 5, 6];
  assert.match(dow, /^[0-6](,[0-6])*$/, `${cron}: write the days as a list`);
  return dow.split(',').map(Number);
};

test('A Player Mode never publishes more than 3 new pages in a week', () => {
  const buildRuns = ours.filter((c) => !checkOnly(c)).flatMap(days);
  const perDay = config.cap?.max_per_day ?? 10; // the engine's default
  assert.ok(buildRuns.length > 0, 'no run builds, so nothing would ever publish');
  assert.ok(new Set(buildRuns).size * perDay <= 3, `${new Set(buildRuns).size} build day(s) x ${perDay} a day`);
  assert.match(config.cap_reason ?? '', /23 Dec 2026/);
});

test('the live pages are still checked and repaired every day', () => {
  assert.deepEqual([...new Set(ours.flatMap(days))].sort(), [0, 1, 2, 3, 4, 5, 6]);
});

test('every A Player Mode schedule runs this job and is read as this site', () => {
  for (const cron of crons.filter((c) => c.startsWith('41 14 '))) {
    assert.ok(ours.includes(cron), `${cron} fires but the job does not run on it`);
    assert.equal(expectedSite({ event: 'schedule', schedule: cron }), 'aplayermode.com');
  }
});
