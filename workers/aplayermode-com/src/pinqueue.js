/**
 * aplayermode.com Pinterest daily drip: the pure half (owner-approved 16 Oct 2026).
 *
 * aplayermode/data/pinterest/queue.json holds the five launch items (#136) and every
 * dated pin variant. The Worker (./index.js) fetches that file from the Pages origin
 * and calls buildPinfeedXml() on every /pinfeed.xml request, so a variant appears the
 * day its release_date is reached in America/Chicago: no daily deploy, and a weekly
 * refill commit reaches the feed as soon as Pages publishes it (no Worker deploy).
 *
 * The weekly refill (scripts/aplayermode/pin_queue.mjs, run on Mondays by
 * scripts/aplayermode/weekly_pin_drip.sh in the aplayermode.com Pinterest drip lane) plans routine
 * pins (scripts/aplayermode/routine_pins.mjs) and dates them with scheduleVariants(). No I/O here: the Worker, the scripts, the validator and the
 * tests import these same functions (one definition).
 */
export const PIN_TIMEZONE = 'America/Chicago';
export const SITE = 'https://aplayermode.com/';
export const PIN_UTM = 'utm_source=pinterest&utm_medium=organic&utm_campaign=pinfeed';
export const SECTIONS = Object.freeze(['founding-100', 'how-it-works', 'app', 'modes', 'pillars']);

/** YYYY-MM-DD of `now` in America/Chicago. */
export function chicagoDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: PIN_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function addDays(isoDate, days) {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** A held variant (a `held` block) is never dated and never in a feed until it is released (scripts/aplayermode/release_held_pins.mjs). */
export const isHeld = (v) => Boolean(v && v.held);

/** The day a pin goes out: out_on when the owner's switch moved it (./posting-switch.js), else the day it was written for. */
export const outDate = (v) => v.out_on ?? v.release_date;

/** Variants released on or before `today`, newest first (id breaks ties), at most `max`. Held variants never. */
export function dueVariants(variants, today, max = 50) {
  return variants
    .filter((v) => !isHeld(v) && typeof v.release_date === 'string' && outDate(v) <= today && v.image)
    .sort((a, b) => (outDate(a) === outDate(b) ? (a.id < b.id ? 1 : -1) : outDate(a) < outDate(b) ? 1 : -1))
    .slice(0, max);
}

export function unreleasedCount(variants, today) {
  return variants.filter((v) => !v.release_date || v.release_date > today).length;
}

export function needsRefill(queue, today) {
  return unreleasedCount(queue.variants, today) < queue.config.refill_threshold;
}

/**
 * Date every undated variant: `pinsPerDay` a day from the day after the latest dated
 * variant (never before `firstDay`), never the same section on consecutive days or
 * twice in one day. Picks the section with the most undated variants left, so the
 * tail does not bunch up on one section. A variant that cannot be placed without
 * breaking the rule stays undated until the next refill. Mutates and returns.
 */
export function scheduleVariants(variants, { pinsPerDay, firstDay }) {
  if (!Number.isInteger(pinsPerDay) || pinsPerDay < 1) throw new Error(`pins_per_day must be a positive integer, got ${pinsPerDay}`);
  const dated = variants.filter((v) => v.release_date);
  const lastDate = dated.reduce((max, v) => (v.release_date > max ? v.release_date : max), '');
  let day = lastDate && addDays(lastDate, 1) > firstDay ? addDays(lastDate, 1) : firstDay;
  let previous = new Set(dated.filter((v) => v.release_date === addDays(day, -1)).map((v) => v.section));
  const pool = variants.filter((v) => !v.release_date && !isHeld(v)).sort((a, b) => a.seq - b.seq);
  while (pool.length) {
    const placed = new Set();
    for (let slot = 0; slot < pinsPerDay; slot += 1) {
      const remaining = new Map();
      for (const v of pool) remaining.set(v.section, (remaining.get(v.section) ?? 0) + 1);
      const candidates = [...remaining.entries()].filter(([s]) => !previous.has(s) && !placed.has(s));
      if (!candidates.length) break;
      candidates.sort((a, b) => b[1] - a[1] || SECTIONS.indexOf(a[0]) - SECTIONS.indexOf(b[0]));
      const section = candidates[0][0];
      const [variant] = pool.splice(pool.findIndex((v) => v.section === section), 1);
      variant.release_date = day;
      placed.add(section);
    }
    if (!placed.size) break;
    previous = placed;
    day = addDays(day, 1);
  }
  return variants;
}

// A routine pin (v.page, 7 Nov 2026) opens its routine page; older pins open a home-page section.
export const variantLink = (v) => (v.page
  ? `${SITE}${v.page.replace(/^\/+/, '')}?${PIN_UTM}&utm_content=${v.id}`
  : `${SITE}?${PIN_UTM}&utm_content=${v.id}#${v.section}`);
export const launchLink = (item) => `${SITE}?${PIN_UTM}&utm_content=${item.slug}#${item.anchor}`;
export const imageUrl = (rel) => new URL(`/${rel.replace(/^\/+/, '')}`, SITE).toString();
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// 06:00 America/Chicago in daylight time (05:00 in standard time) on the release day.
export const variantPubDate = (v) => new Date(`${outDate(v)}T11:00:00Z`).toUTCString();

/** Feed entries due on `today` (YYYY-MM-DD, America/Chicago): drip + launch, newest first, at most max_feed_items. */
// Topic boards (owner-approved 1 Nov 2026): queue.boards.list, one feed per board; a
// pin's board is its section; every pin is in exactly one feed. Pins released before
// queue.boards.split_from all went to the first board and stay in its feed.
export function boardsOf(queue) {
  const list = queue.boards?.list;
  if (!list?.length) return { list: [{ slug: 'main', feed: '/pinfeed.xml', sections: SECTIONS, keywords: [] }], split: '9999-12-31' };
  return { list, split: queue.boards.split_from };
}
export function boardForSection(queue, section) {
  const { list } = boardsOf(queue);
  return list.find((b) => b.sections.includes(section)) ?? list[0];
}
export function inBoardFeed(queue, board, v) {
  const { list, split } = boardsOf(queue);
  const own = boardForSection(queue, v.section).slug === board.slug;
  return board.slug === list[0].slug ? own || v.release_date < split : own && v.release_date >= split;
}
const clipTitle = (t, max = 100) => (t.length <= max ? t : `${t.slice(0, max - 1).replace(/\s+\S*$/, '')}…`);
/** Post-split titles lead with a real Pinterest search term when they name none of their board's. */
export function pinTitle(title, board) {
  const lower = String(title).toLowerCase();
  if (!board.keywords?.length || board.keywords.some((k) => lower.includes(k))) return clipTitle(title);
  return clipTitle(`${board.keywords[0].replace(/^./, (c) => c.toUpperCase())}: ${title}`);
}

export function feedEntries(queue, today, board = boardsOf(queue).list[0]) {
  const max = queue.config.max_feed_items;
  const { list, split } = boardsOf(queue);
  const mine = queue.variants.filter((v) => v.release_date && inBoardFeed(queue, board, v));
  const drip = dueVariants(mine, today, max).map((v) => ({
    guid: `aplayermode-pin-${v.id}`, title: v.release_date >= split ? pinTitle(v.title, board) : v.title, link: variantLink(v), description: v.description,
    date: Date.parse(`${outDate(v)}T11:00:00Z`), image: v.image,
  }));
  const launch = board.slug !== list[0].slug ? [] : [...queue.launch].sort((a, b) => Date.parse(b.pubDate) - Date.parse(a.pubDate)).map((i) => ({
    guid: `aplayermode-pin-${i.slug}`, title: i.title, link: launchLink(i), description: i.description,
    date: Date.parse(i.pubDate), image: i.image,
  }));
  return [...drip, ...launch].slice(0, max);
}

/** RSS 2.0 with media:content, the exact shape #136 shipped for the launch items. */
export function buildPinfeedXml(queue, today, board = boardsOf(queue).list[0], { allowEmpty = false } = {}) {
  const entries = feedEntries(queue, today, board);
  const main = board.slug === boardsOf(queue).list[0].slug;
  // Rule 0 for the first board's feed; a topic board is empty only before its first pin day.
  if (!entries.length && main && !allowEmpty) throw new Error('Rule 0: the pin feed has no items');
  const out = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">',
    '<channel>',
    `<title>${esc(main ? queue.channel.title : `${queue.channel.title}: ${board.name}`)}</title>`,
    `<link>${esc(SITE)}</link>`,
    `<description>${esc(queue.channel.description)}</description>`,
    '<language>en-us</language>',
    ...(entries.length ? [`<lastBuildDate>${new Date(Math.max(...entries.map((e) => e.date))).toUTCString()}</lastBuildDate>`] : []),
  ];
  for (const e of entries) {
    const img = imageUrl(e.image.path);
    out.push(
      '<item>',
      `<title>${esc(e.title)}</title>`,
      `<link>${esc(e.link)}</link>`,
      `<guid isPermaLink="false">${esc(e.guid)}</guid>`,
      `<description>${esc(e.description)}</description>`,
      `<pubDate>${new Date(e.date).toUTCString()}</pubDate>`,
      `<enclosure url="${esc(img)}" length="${e.image.length}" type="image/png"/>`,
      `<media:content url="${esc(img)}" type="image/png" medium="image" width="${e.image.width}" height="${e.image.height}"/>`,
      '</item>',
    );
  }
  out.push('</channel>', '</rss>', '');
  return out.join('\n');
}
