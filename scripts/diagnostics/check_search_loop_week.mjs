// After each Search Loop run, its "search-loop-week" artifact must exist and belong to the site that just ran.
// (#302 ran one site per run; the 13 Dec proof saw one artifact and the other site's job skipped, and nothing
// checked either.) The engine uploads the report with if-no-files-found: error; this closes the other gaps:
// the wrong site's report, a stale one, an unreadable one, or no job having run for the expected site.
// Usage: node check_search_loop_week.mjs <dir with search-loop-week.json> <expected site> [--now <iso>]
// Exit 0 = the report is this site's and fresh; exit 1 = a named stop (never a quiet pass on a missing read).
import fs from 'node:fs';
import path from 'node:path';

export const MAX_AGE_HOURS = 6;

/** The site a trigger is expected to have run: the schedule it came from, or the site typed on a manual run. */
export function expectedSite({ event, schedule, inputSite }) {
  if (event === 'schedule') {
    if (schedule === '41 11 * * *') return 'billionairehighperformancecoach.com';
    if (schedule === '41 14 * * 1,3,5' || schedule === '41 14 * * 0,2,4,6') return 'aplayermode.com';
    return null;
  }
  if (event === 'workflow_dispatch') return inputSite || null;
  return null;
}

/** {ok:true} or {ok:false, stop} for one report text. An unreadable or unknown report is never ok. */
export function checkReport(text, site, now = new Date()) {
  if (!site) return { ok: false, stop: 'SITE_UNKNOWN: no expected site for this trigger' };
  if (text === null || text === undefined || text === '') return { ok: false, stop: 'REPORT_MISSING: no search-loop-week.json' };
  let report;
  try { report = JSON.parse(text); } catch { return { ok: false, stop: 'REPORT_UNREADABLE: not JSON' }; }
  if (report?.schema !== 'search-loop-week-v1') return { ok: false, stop: `REPORT_SCHEMA: ${report?.schema ?? 'none'}` };
  if (report.site !== site) return { ok: false, stop: `REPORT_WRONG_SITE: got ${report.site ?? 'none'}, expected ${site}` };
  const at = Date.parse(report.generated_at);
  if (!Number.isFinite(at)) return { ok: false, stop: 'REPORT_UNDATED: generated_at is not a date' };
  const ageH = (now.getTime() - at) / 3600000;
  if (ageH > MAX_AGE_HOURS || ageH < -1) return { ok: false, stop: `REPORT_STALE: generated ${ageH.toFixed(1)} h ago` };
  return { ok: true };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [dir, site] = process.argv.slice(2);
  const nowArg = process.argv.indexOf('--now');
  const now = nowArg > 0 ? new Date(process.argv[nowArg + 1]) : new Date();
  let text = null;
  try { text = fs.readFileSync(path.join(dir ?? '', 'search-loop-week.json'), 'utf8'); } catch { /* missing = a named stop below */ }
  const r = checkReport(text, site, now);
  if (!r.ok) { console.error(`SEARCH LOOP REPORT FAIL ${r.stop}`); process.exit(1); }
  console.log(`SEARCH LOOP REPORT OK ${site}`);
}
