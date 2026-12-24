/**
 * The owner's posting switch for the aplayermode.com pin feeds. Boss OS answers whether this
 * sender may post and which days were held; the Worker asks on every feed request.
 *   held        pins and launch items dated from the hold on stay out; earlier ones stay.
 *   lifted      what waited moves later by the length of the hold, so none come out in a burst.
 *   not read    (no answer in 3 s, an error, another shape) a valid feed with nothing in it.
 */
import { addDays, boardsOf, buildPinfeedXml } from './pinqueue.js';

export const SWITCH_URL = 'https://boss.sequoiataylor.com/api/public/posting/a-player-mode-pins';
/** The day these feeds began reading the switch: a hold never reaches back before it. */
export const OBEYS_FROM = '2026-12-24';
export const TIMEOUT_MS = 3000;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isWindow = (w) => Array.isArray(w) && w.length === 2 && DAY.test(w[0]) && (w[1] === null || DAY.test(w[1]));
const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** The switch's answer, or null when it could not be read. */
export async function readSwitch(fetchImpl = fetch, timeoutMs = TIMEOUT_MS) {
  try {
    const res = await fetchImpl(SWITCH_URL, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return null;
    const a = await res.json();
    if (a?.v !== 1 || typeof a.post !== 'boolean' || !Array.isArray(a.held) || !a.held.every(isWindow)) return null;
    return { post: a.post, held: a.held };
  } catch {
    return null;
  }
}

/** The held stretches that apply here, oldest first. "May not post" is held even with no open stretch. */
function windows(answer) {
  const out = answer.held
    .map(([from, to]) => [from > OBEYS_FROM ? from : OBEYS_FROM, to])
    .filter(([from, to]) => to === null || to > from)
    .sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (!answer.post && !out.some(([, to]) => to === null)) out.push([OBEYS_FROM, null]);
  return out;
}

/** The day something dated `day` may go out, or null while a hold covers it. */
function outDay(day, holds) {
  let out = day;
  for (const [from, to] of holds) {
    if (out < from) continue;
    if (to === null) return null;
    out = addDays(out, daysBetween(from, to));
  }
  return out;
}

/** The queue as the switch allows it. A moved pin gets `out_on`, its later day. */
export function holdQueue(queue, answer) {
  const holds = windows(answer);
  const variants = [];
  for (const v of queue.variants) {
    if (!v.release_date) { variants.push(v); continue; }
    const day = outDay(v.release_date, holds);
    if (day !== null) variants.push(day === v.release_date ? v : { ...v, out_on: day });
  }
  const launch = [];
  for (const i of queue.launch) {
    const written = i.pubDate.slice(0, 10);
    const day = outDay(written, holds);
    if (day !== null) launch.push(day === written ? i : { ...i, pubDate: `${day}${i.pubDate.slice(10)}` });
  }
  return { ...queue, variants, launch };
}

/** One board's feed at `today` as the switch allows it, with the state it read. */
export async function switchedXml(queue, today, board = boardsOf(queue).list[0], fetchImpl, timeoutMs) {
  const answer = await readSwitch(fetchImpl, timeoutMs);
  const state = !answer ? 'unreadable' : windows(answer).some(([, to]) => to === null) ? 'held' : 'on';
  const allowed = answer ? holdQueue(queue, answer) : { ...queue, variants: [], launch: [] };
  return { state, xml: buildPinfeedXml(allowed, today, board, { allowEmpty: state !== 'on' }) };
}
