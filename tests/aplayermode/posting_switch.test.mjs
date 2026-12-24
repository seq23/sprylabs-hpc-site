/**
 * The owner's posting switch on the aplayermode.com pin feeds, through the real Worker
 * (workers/aplayermode-com/src/index.js). Held, lifted, on, and every way the switch can
 * fail to answer.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../workers/aplayermode-com/src/index.js';
import { SWITCH_URL, holdQueue, readSwitch } from '../../workers/aplayermode-com/src/posting-switch.js';

const pin = (id, date, section = 'app') => ({
  id, release_date: date, section, title: `Daily planner ${id}`, description: 'd', seq: 1,
  image: { path: `aplayermode/img/pins/${id}.png`, length: 10, width: 1000, height: 1500 },
});
const launch = (slug, pubDate) => ({
  slug, anchor: 'app', pubDate, title: slug, description: 'd',
  image: { path: `aplayermode/img/pins/${slug}.png`, length: 10, width: 1000, height: 1500 },
});
const QUEUE = {
  config: { max_feed_items: 50 },
  channel: { title: 'A Player Mode', description: 'd' },
  boards: {
    split_from: '2026-11-01',
    list: [
      { slug: 'main', name: 'Main', feed: '/pinfeed.xml', sections: ['app'], keywords: [] },
      { slug: 'modes', name: 'Modes', feed: '/pinfeed/modes.xml', sections: ['modes'], keywords: [] },
    ],
  },
  launch: [launch('first', '2026-10-16T14:00:00Z')],
  variants: [pin('old', '2026-12-20'), pin('due', '2026-12-26'), pin('later', '2027-01-03'), pin('mode', '2026-12-26', 'modes')],
};
const answer = (post, held = []) => () => Response.json({ v: 1, post, held });
const ids = (xml) => [...xml.matchAll(/aplayermode-pin-([\w-]+)</g)].map((m) => m[1]);

/** The real Worker at `now`, with a stubbed Pages origin and a stubbed switch. */
async function feed(switchAnswer, { path = '/pinfeed.xml', now = '2026-12-28T18:00:00Z', method = 'GET' } = {}) {
  const realFetch = globalThis.fetch;
  const RealDate = globalThis.Date;
  const asked = [];
  globalThis.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.url;
    if (url === SWITCH_URL) { asked.push(init); return switchAnswer(); }
    return Response.json(QUEUE);
  };
  globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return new RealDate(now).getTime(); } };
  try {
    const res = await worker.fetch(new Request(`https://aplayermode.com${path}`, { method }), {});
    const xml = await res.text();
    return { res, xml, ids: ids(xml), asked };
  } finally {
    globalThis.fetch = realFetch;
    globalThis.Date = RealDate;
  }
}

test('switch on: every due pin is in the feed, and the feed says it read "on"', async () => {
  const r = await feed(answer(true));
  assert.equal(r.res.status, 200);
  assert.deepEqual(r.ids, ['due', 'old', 'first']);
  assert.equal(r.res.headers.get('x-posting-switch'), 'on');
  assert.equal(r.res.headers.get('cache-control'), 'public, max-age=60');
  assert.equal(r.asked.length, 1);
  assert.ok(r.asked[0].signal instanceof AbortSignal, 'the read has a time limit');
});

test('held: pins dated from the hold on leave every board feed; earlier ones stay', async () => {
  const held = answer(false, [['2026-12-02', null]]);
  const main = await feed(held);
  assert.deepEqual(main.ids, ['old', 'first']);
  assert.equal(main.res.headers.get('x-posting-switch'), 'held');
  const modes = await feed(held, { path: '/pinfeed/modes.xml' });
  assert.equal(modes.res.status, 200);
  assert.deepEqual(modes.ids, []);
  const head = await feed(held, { method: 'HEAD' });
  assert.equal(head.res.headers.get('x-posting-switch'), 'held');
});

test('"may not post" with no open stretch still holds', async () => {
  const r = await feed(answer(false));
  assert.deepEqual(r.ids, ['old', 'first']);
  assert.equal(r.res.headers.get('x-posting-switch'), 'held');
});

test('lifted: what waited moves later by the length of the hold, so nothing comes out in a burst', async () => {
  const lifted = answer(true, [['2026-12-02', '2027-01-05']]); // 12 days from 24 Dec
  const atLift = await feed(lifted, { now: '2027-01-05T18:00:00Z' });
  assert.deepEqual(atLift.ids, ['old', 'first'], 'nothing on the day of the lift that was not already out');
  const next = await feed(lifted, { now: '2027-01-07T18:00:00Z' });
  assert.deepEqual(next.ids, ['due', 'old', 'first'], 'the 26 Dec pin goes out on 7 Jan');
  assert.match(next.xml, /<pubDate>Thu, 07 Jan 2027 11:00:00 GMT<\/pubDate>/);
});

test('a launch item written inside a hold waits too', () => {
  const q = { ...QUEUE, launch: [launch('new', '2026-12-28T14:00:00Z')] };
  assert.deepEqual(holdQueue(q, { post: false, held: [['2026-12-02', null]] }).launch, []);
  assert.equal(holdQueue(q, { post: true, held: [['2026-12-24', '2026-12-30']] }).launch[0].pubDate, '2027-01-03T14:00:00Z');
});

test('switch not readable: a valid feed with nothing in it, marked unreadable', async () => {
  const failures = {
    'network error': () => { throw new Error('down'); },
    500: () => new Response('{"v":1,"post":true,"held":[]}', { status: 500 }),
    404: () => new Response('not found', { status: 404 }),
    'not JSON': () => new Response('<html>', { status: 200 }),
    'wrong version': () => Response.json({ v: 2, post: true, held: [] }),
    'post not a boolean': () => Response.json({ v: 1, post: 'true', held: [] }),
    'held not a list': () => Response.json({ v: 1, post: true }),
    'bad window': () => Response.json({ v: 1, post: true, held: [['soon', null]] }),
  };
  for (const [name, sw] of Object.entries(failures)) {
    for (const path of ['/pinfeed.xml', '/pinfeed/modes.xml']) {
      const r = await feed(sw, { path });
      assert.equal(r.res.status, 200, name);
      assert.match(r.xml, /<\/channel>\n<\/rss>/, name);
      assert.deepEqual(r.ids, [], `${name} ${path}`);
      assert.equal(r.res.headers.get('x-posting-switch'), 'unreadable', name);
    }
  }
});

test('a switch that never answers is given up on at the time limit', async () => {
  const slow = (url, { signal }) => new Promise((resolve, reject) => {
    const late = setTimeout(() => resolve(Response.json({ v: 1, post: true, held: [] })), 2000);
    signal.addEventListener('abort', () => { clearTimeout(late); reject(signal.reason); });
  });
  assert.equal(await readSwitch(slow, 20), null);
});
