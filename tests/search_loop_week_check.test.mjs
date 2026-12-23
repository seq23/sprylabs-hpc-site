import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { checkReport, expectedSite } from '../scripts/diagnostics/check_search_loop_week.mjs';

const NOW = new Date('2026-12-15T12:00:00Z');
const report = (o = {}) => JSON.stringify({ schema: 'search-loop-week-v1', week: '2026-W51', site: 'aplayermode.com', generated_at: '2026-12-15T11:43:16Z', ...o });
const APM = 'aplayermode.com';

test('this site fresh report passes', () => assert.equal(checkReport(report(), APM, NOW).ok, true));
test('the other site report is refused', () => assert.match(checkReport(report({ site: 'billionairehighperformancecoach.com' }), APM, NOW).stop, /REPORT_WRONG_SITE/));
test('a missing, empty or unreadable report is refused', () => {
  for (const t of [null, '', '{not json']) assert.equal(checkReport(t, APM, NOW).ok, false);
});
test('a wrong schema is refused', () => assert.match(checkReport(report({ schema: 'x' }), APM, NOW).stop, /REPORT_SCHEMA/));
test('a stale or undated report is refused, six hours is the edge', () => {
  assert.match(checkReport(report({ generated_at: '2026-12-14T08:00:00Z' }), APM, NOW).stop, /REPORT_STALE/);
  assert.match(checkReport(report({ generated_at: 'soon' }), APM, NOW).stop, /REPORT_UNDATED/);
  assert.equal(checkReport(report({ generated_at: '2026-12-15T06:00:00Z' }), APM, NOW).ok, true);
  assert.equal(checkReport(report({ generated_at: '2026-12-15T05:59:00Z' }), APM, NOW).ok, false);
});
test('no expected site is refused, never passed', () => assert.match(checkReport(report(), null, NOW).stop, /SITE_UNKNOWN/));
test('each schedule and a manual run map to their site; anything else is unknown', () => {
  assert.equal(expectedSite({ event: 'schedule', schedule: '41 11 * * *' }), 'billionairehighperformancecoach.com');
  assert.equal(expectedSite({ event: 'schedule', schedule: '41 14 * * 1,3,5' }), APM);
  assert.equal(expectedSite({ event: 'schedule', schedule: '41 14 * * 0,2,4,6' }), APM);
  assert.equal(expectedSite({ event: 'workflow_dispatch', inputSite: APM }), APM);
  assert.equal(expectedSite({ event: 'schedule', schedule: '0 0 * * *' }), null);
  assert.equal(expectedSite({ event: 'workflow_dispatch', inputSite: '' }), null);
});
test('the command exits 1 on a missing report and 0 on a good one', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slw-'));
  const run = () => spawnSync('node', ['scripts/diagnostics/check_search_loop_week.mjs', dir, APM, '--now', NOW.toISOString()], { encoding: 'utf8' });
  assert.equal(run().status, 1);
  fs.writeFileSync(path.join(dir, 'search-loop-week.json'), report());
  assert.equal(run().status, 0);
});
test('the workflow runs the check after both site jobs, on every non-PR run', () => {
  const wf = fs.readFileSync('.github/workflows/search-loop.yml', 'utf8');
  const job = wf.slice(wf.indexOf('\n  report-check:'));
  assert.match(job, /needs: \[search-loop, search-loop-aplayermode\]/);
  assert.match(job, /if: \$\{\{ always\(\) && github\.event_name != 'pull_request' \}\}/);
  assert.match(job, /name: search-loop-week/);
  assert.match(job, /check_search_loop_week\.mjs/);
});
