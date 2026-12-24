/**
 * aplayermode.com: serves the A Player Mode landing page at the apex.
 *
 * Owner, 8 Oct 2026: "keep the download page but move aplayermode.com
 * entirely". The page source lives in this repo at aplayermode/ and ships with
 * the sprylabs-hpc-site Pages project; this Worker (route aplayermode.com/*)
 * serves it at https://aplayermode.com/ so the address bar never shows the
 * BHPC domain.
 *
 *   /                      -> the page (fetched from the Pages origin)
 *   /aplayermode/<file>    -> the page's own files (CSS, JS, config.js, images)
 *   SHARED_ASSETS          -> the few site-wide files the page also loads
 *   ROOT_FILES             -> the domain's own crawl files (robots.txt,
 *                             sitemap.xml, llms.txt, site.webmanifest,
 *                             apple-touch-icon.png), committed under aplayermode/
 *                             and fetched from the Pages origin like any asset
 *                             (indexable since 10 Oct 2026, owner), and the
 *                             domain's own IndexNow key file /<INDEXNOW_KEY>.txt
 *                             (aplayermode/<key>.txt; its own key, so it is valid
 *                             on aplayermode.com only; distribution.config.json
 *                             indexnow.host_keys, submitted on every distribution
 *                             deploy; 16 Oct 2026)
 *   /pinfeed.xml           -> the Pinterest RSS feed, built HERE at request time
 *                             (./pinqueue.js buildPinfeedXml) from
 *                             aplayermode/data/pinterest/queue.json on the Pages
 *                             origin: the 5 launch items plus every drip variant
 *                             whose release_date <= today in America/Chicago,
 *                             newest 50. A new pin appears each day with no deploy,
 *                             and the weekly refill reaches it once Pages publishes.
 *                             application/rss+xml; /pinfeed and /pinfeed/ 301 to it.
 *                             Guarded by validate_aplayermode_pinterest.mjs.
 *   PIN_VISITS             -> a page request carrying utm_source=pinterest writes
 *                             one Analytics Engine data point (utm_content, campaign,
 *                             medium; no IP, no user agent, no cookie), skipping
 *                             crawlers. Read weekly by
 *                             scripts/aplayermode/collect_pin_metrics.mjs.
 *   /questions/<slug>/     -> a Search Loop question page (aplayermode/questions/<slug>/index.html,
 *                             written by the engine, seq23/search-loop, from
 *                             search-loop.aplayermode.config.json); /questions/ is their index
 *                             (scripts/aplayermode/build_questions_index.mjs). A prefix, not a
 *                             list, so a page the engine commits is live on the next Pages build
 *                             with no Worker deploy; a slug with no committed page answers the
 *                             apex 404 (route().missing). Hand-built pages under /questions/ stay
 *                             in CONTENT_PAGES and win.
 *   /about/                -> the About page (aplayermode/about.html); /about 301s to it.
 *                             Who publishes this and who built it, so an answer
 *                             engine has an author to cite (Search Readiness c6).
 *   /aplayermode/          -> 301 to / (one URL per page)
 *   /amazon/<book>/        -> a Kindle companion in CONTENT_PAGES: served here, slash or not
 *   /amazon/*              -> 301 to billionairehighperformancecoach.com/amazon/*
 *                             (zone Redirect Rule b4d8a48c answers first; this
 *                             mirrors it so the contract holds without the rule)
 *   /terms, /privacy       -> 301 to app.aplayermode.com/terms and /privacy (LEGAL_REDIRECTS):
 *                             the app repo holds the ONE copy of each policy; the
 *                             Disclaimer is a content page here (/disclaimer/).
 *   REDIRECT_HOME          -> 301 to /: the handful of sibling-host paths the
 *                             outside world links (/download, /guides/,
 *                             /sitemap-bhpc.xml, /llms-full.txt, /index.xml), so
 *                             an inbound link to a BHPC URL on this host lands on
 *                             the page rather than nowhere.
 *   anything else          -> 404 with aplayermode/404.html. It used to 301 home,
 *                             which is a soft 404: every typo and every dead
 *                             inbound link looked like the homepage to Google, so
 *                             nothing broken was ever reported (Search Readiness
 *                             a9, 25 Oct 2026). A 404 exposes no BHPC page either.
 *
 * LOOP GUARD: ORIGIN is the Pages project's own pages.dev host, never
 * billionairehighperformancecoach.com, whose /aplayermode/ now 301s here
 * (functions/aplayermode/index.js). An origin redirect is never followed; it is
 * answered 502 so a misconfiguration fails loudly instead of looping.
 *
 * EDGE CACHE (21 Oct 2026): the page and its files are answered from
 * caches.default (functions/_lib/edge_cache.js, x-edge-cache: HIT|MISS|BYPASS)
 * instead of a pages.dev round trip on every request. The key carries the Pages
 * build id (ORIGIN/build-id.txt, stamped by scripts/assemble_pages_output.js,
 * re-read at most once a minute) and this Worker's own version id, so a Pages
 * deploy is picked up within BUILD_ID_TTL_SECONDS and a Worker deploy at once.
 * The feed, redirects and anything non-200 are never cached.
 *
 * Deploy: npx wrangler deploy --config workers/aplayermode-com/wrangler.jsonc
 * Guarded by scripts/validators/validate_aplayermode_landing.mjs and
 * tests/edge_cache.test.mjs.
 */
import { boardsOf, chicagoDate } from './pinqueue.js';
import { switchedXml } from './posting-switch.js';
import contentPages from '../../../config/aplayermode_content_pages.json' with { type: 'json' };
import { serveWithEdgeCache } from '../../../functions/_lib/edge_cache.js';

export const ORIGIN = 'https://sprylabs-hpc-site.pages.dev';
// The CI render (ship-ready.json, 22 Nov 2026) runs this Worker under `wrangler dev` against a local
// `wrangler pages dev` of the pull request's own files, so the baseline judges what the PR would put
// on aplayermode.com rather than what is live. APM_ORIGIN names that local origin; it is honoured
// ONLY for a loopback http address, so a stray or hostile value can never point the live Worker at
// another site. Production sets no APM_ORIGIN and reads ORIGIN.
const LOOPBACK_ORIGIN = /^http:\/\/(?:127\.0\.0\.1|localhost):\d{2,5}$/;
export const originOf = (env) => (env && typeof env.APM_ORIGIN === 'string' && LOOPBACK_ORIGIN.test(env.APM_ORIGIN) ? env.APM_ORIGIN : ORIGIN);
export const PAGE_PATH = '/aplayermode/';
export const BHPC = 'https://billionairehighperformancecoach.com';
// Site-wide files the landing page loads from outside /aplayermode/.
export const SHARED_ASSETS = new Set([
  '/favicon.ico',
  '/assets/domain-context.js',
  '/assets/img/os-system-image.png',
  '/assets/img/manual-preview-mobile-1.webp',
  '/assets/img/manual-preview-mobile-2.webp',
  '/assets/img/manual-preview-mobile-3.webp',
  '/assets/img/manual-preview-mobile-4.webp',
  '/assets/img/manual-preview-mobile-5.webp',
]);

// aplayermode.com's own IndexNow key (distribution.config.json indexnow.host_keys).
export const INDEXNOW_KEY = '1cf2f6839abec33933cb3e6ea81027b8';

// aplayermode.com's own root-level crawl and icon files, served from aplayermode/.
export const ROOT_FILES = Object.freeze({
  [`/${INDEXNOW_KEY}.txt`]: `/aplayermode/${INDEXNOW_KEY}.txt`,
  '/robots.txt': '/aplayermode/robots.txt',
  '/sitemap.xml': '/aplayermode/sitemap.xml',
  '/llms.txt': '/aplayermode/llms.txt',
  '/site.webmanifest': '/aplayermode/site.webmanifest',
  '/apple-touch-icon.png': '/aplayermode/img/apple-touch-icon.png',
});

// The About page: its own file under aplayermode/, served at the apex root.
export const ABOUT_PATH = '/about/';
export const ABOUT_FILE = '/aplayermode/about.html';
// The content pages (6 Nov 2026, the search decision): generated into aplayermode/pages/ by
// scripts/aplayermode/build_content_pages.mjs and served at the apex root, like /about/.
// The list lives in config/aplayermode_content_pages.json, also read by
// scripts/lib/dual_domain_policy.cjs; aplayermode/preview-links.js mirrors it for a pages.dev preview.
export const CONTENT_PAGES = Object.freeze({ ...contentPages.pages });
// The page served with a 404 status for every path this host does not have.
export const NOT_FOUND_FILE = '/aplayermode/404.html';
// Sibling-host paths the outside world links to; they go home rather than 404,
// because a real page of that name exists on billionairehighperformancecoach.com.
// The Terms and Privacy Policy have ONE source, the app (seq23/aplayer-mode apps/mobile/public/),
// served at app.aplayermode.com; the apex answers their short URLs with a 301 there (13 Nov 2026,
// legal check: aplayermode.com/terms and /privacy were 404s).
export const APP_ORIGIN = 'https://app.aplayermode.com';
export const LEGAL_REDIRECTS = Object.freeze({ '/terms': `${APP_ORIGIN}/terms`, '/privacy': `${APP_ORIGIN}/privacy`, '/privacy/consumer-health': `${APP_ORIGIN}/privacy/consumer-health` });
export const REDIRECT_HOME = Object.freeze(['/download', '/guides', '/sitemap-bhpc.xml', '/llms-full.txt', '/index.xml']);

// route() names the COMMITTED FILE it serves (so the validator can check the file
// exists); this is the path that file is REQUESTED AT on the origin. Cloudflare
// Pages serves an .html file at its extensionless URL and 301s `/x.html` -> `/x`,
// and this Worker refuses to follow an origin redirect - so fetching the .html
// path verbatim answered 502 for /about/ and for every 404 (Search Readiness a5,
// a9, b1, c2; the pages landed 25 Oct 2026 and were unreachable until 26 Oct).
// One definition, used at every origin fetch below and read by
// scripts/validators/validate_aplayermode_landing.mjs.
// A directory page (x/index.html) is answered at x/ and its /index.html form 308s there.
export const originPath = (file) => {
  if (file.endsWith('/index.html')) return file.slice(0, -'index.html'.length);
  return file.endsWith('.html') ? file.slice(0, -'.html'.length) : file;
};

// Search Loop question pages (27 Nov 2026, her yes: "yes turn those searches into pages"): the engine
// writes aplayermode/questions/<slug>/index.html and the index aplayermode/questions/index.html.
export const QUESTIONS_PATH = '/questions/';
export const QUESTIONS_DIR = '/aplayermode/questions/';
export const QUESTION_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const QUESTION_SLUG = /^\/questions\/([a-z0-9]+(?:-[a-z0-9]+)*)\/$/;

export const FEED_PATH = '/pinfeed.xml';
export const QUEUE_PATH = '/aplayermode/data/pinterest/queue.json';
export const FEED_TYPE = 'application/rss+xml; charset=utf-8';
// Crawlers (Pinterest's own included) never count as a Pinterest-referred visit.
const BOT_UA = /bot|crawl|spider|slurp|preview|pinterest|facebookexternalhit|headless|lighthouse/i;

/** Pure routing decision, exported for the validator. */
export function route(pathname) {
  if (pathname === '/' || pathname === '/index.html') return { kind: 'page', upstream: PAGE_PATH };
  if (pathname === FEED_PATH) return { kind: 'feed', upstream: QUEUE_PATH };
  // One feed per Pinterest topic board (queue.boards.list); an unknown board answers 404 in serveFeed.
  if (/^\/pinfeed\/[a-z0-9-]+\.xml$/.test(pathname)) return { kind: 'feed', upstream: QUEUE_PATH, feed: pathname };
  // A Kindle companion page in CONTENT_PAGES (its URL is printed inside a book) is served here, with
  // or without the slash, because a reader types it by hand; every other /amazon/* path goes to BHPC.
  const book = `${pathname.replace(/\/+$/, '')}/`;
  if (book.startsWith('/amazon/') && Object.prototype.hasOwnProperty.call(CONTENT_PAGES, book)) return { kind: 'asset', upstream: CONTENT_PAGES[book], content: true };
  if (pathname === '/amazon' || pathname.startsWith('/amazon/')) return { kind: 'redirect', location: BHPC + pathname, keepQuery: true };
  if (pathname === '/pinfeed' || pathname === '/pinfeed/') return { kind: 'redirect', location: FEED_PATH, keepQuery: false };
  if (pathname === '/aplayermode' || pathname === PAGE_PATH || pathname === `${PAGE_PATH}index.html`) return { kind: 'redirect', location: '/', keepQuery: true };
  const legal = pathname.replace(/\/index\.html$/, '').replace(/\/+$/, '');
  if (Object.prototype.hasOwnProperty.call(LEGAL_REDIRECTS, legal)) return { kind: 'redirect', location: LEGAL_REDIRECTS[legal], keepQuery: false };
  if (pathname === ABOUT_PATH) return { kind: 'asset', upstream: ABOUT_FILE };
  // Cloudflare Pages answers 404.html at /404 on the shared hosts; the error page's canonical names
  // that URL, so this host answers it the same way rather than leaving the canonical pointing at a
  // path that does not exist. The page is noindex either way.
  if (pathname === '/404' || pathname === '/404.html') return { kind: 'asset', upstream: NOT_FOUND_FILE };
  if (pathname === '/about' || pathname === '/about/index.html') return { kind: 'redirect', location: ABOUT_PATH, keepQuery: true };
  if (Object.prototype.hasOwnProperty.call(CONTENT_PAGES, pathname)) return { kind: 'asset', upstream: CONTENT_PAGES[pathname], content: true };
  if (pathname === QUESTIONS_PATH) return { kind: 'asset', upstream: `${QUESTIONS_DIR}index.html`, content: true, missing: 'notfound' };
  const question = pathname.match(QUESTION_SLUG);
  if (question) return { kind: 'asset', upstream: `${QUESTIONS_DIR}${question[1]}/index.html`, content: true, missing: 'notfound' };
  if (pathname === '/questions' || pathname === '/questions/index.html') return { kind: 'redirect', location: QUESTIONS_PATH, keepQuery: true };
  const questionForm = pathname.match(/^\/questions\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/index\.html)?$/);
  if (questionForm) return { kind: 'redirect', location: `${QUESTIONS_PATH}${questionForm[1]}/`, keepQuery: true };
  // One URL per page: the bare and /index.html forms 301 to the trailing-slash URL.
  const slashed = `${pathname.replace(/\/index\.html$/, '').replace(/\/+$/, '')}/`;
  if (slashed !== pathname && Object.prototype.hasOwnProperty.call(CONTENT_PAGES, slashed)) return { kind: 'redirect', location: slashed, keepQuery: true };
  if (pathname.startsWith(PAGE_PATH) && !pathname.includes('..')) return { kind: 'asset', upstream: pathname };
  if (SHARED_ASSETS.has(pathname)) return { kind: 'asset', upstream: pathname };
  if (Object.prototype.hasOwnProperty.call(ROOT_FILES, pathname)) return { kind: 'asset', upstream: ROOT_FILES[pathname] };
  const bare = pathname.replace(/\/+$/, '') || '/';
  if (REDIRECT_HOME.includes(bare)) return { kind: 'redirect', location: '/', keepQuery: false };
  // Everything else is not a page on this host. 404, never a 301 home: a soft 404 hides every
  // dead inbound link and every typo from Search Console (Search Readiness a9, 25 Oct 2026).
  return { kind: 'notfound', upstream: NOT_FOUND_FILE };
}

/** One data point per Pinterest-referred page view: utm values only, never IP/UA/cookies. */
export function pinVisitPoint(url, userAgent) {
  if (url.searchParams.get('utm_source') !== 'pinterest' || BOT_UA.test(userAgent || '')) return null;
  const clip = (v) => String(v || '').slice(0, 96);
  const content = clip(url.searchParams.get('utm_content')) || '(none)';
  return { indexes: [content], blobs: [content, clip(url.searchParams.get('utm_campaign')), clip(url.searchParams.get('utm_medium'))], doubles: [1] };
}

// When the engine merges a question page into another (90 days with no impressions), it removes the
// page and writes { source, target } to this file (search-loop.aplayermode.config.json
// output.redirects). Read from the Pages origin at request time, like the pin queue, so a merge is
// live on the next Pages build with no Worker deploy.
export const QUESTION_REDIRECTS = '/aplayermode/questions/redirects.json';

/** The same-site path a removed question page 301s to, or null. Only a local path is ever a target. */
export function questionRedirectTarget(list, pathname) {
  const hit = (Array.isArray(list?.redirects) ? list.redirects : []).find((x) => x && x.source === pathname);
  const target = hit && typeof hit.target === 'string' ? hit.target : '';
  return /^\/(?![\/\\])[^\s]*$/.test(target) && target !== pathname ? target : null;
}

async function questionRedirect(pathname, origin = ORIGIN) {
  try {
    const res = await fetch(origin + QUESTION_REDIRECTS, { headers: { accept: 'application/json' }, redirect: 'manual', cf: { cacheTtl: 300 } });
    return res.status === 200 ? questionRedirectTarget(await res.json(), pathname) : null;
  } catch { return null; }
}

/** The apex's own 404 page, answered with a 404 status (never a 200, never a redirect home). */
async function serveNotFound(request, upstreamPath, origin = ORIGIN) {
  const upstream = await fetch(origin + originPath(upstreamPath), { headers: { accept: 'text/html' }, redirect: 'manual', cf: { cacheTtl: 300 } });
  const html = upstream.status === 200 ? await upstream.text() : '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Not found | A Player Mode</title></head><body><h1>Not found</h1><p><a href="/">Go to A Player Mode</a></p></body></html>';
  return new Response(request.method === 'HEAD' ? null : html, {
    status: 404,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' },
  });
}

async function serveFeed(request, upstreamPath, feedPath = FEED_PATH, origin = ORIGIN) {
  const upstream = await fetch(origin + originPath(upstreamPath), { headers: { accept: 'application/json' }, redirect: 'manual', cf: { cacheTtl: 300 } });
  if (upstream.status !== 200) return new Response(`pin queue unavailable (origin ${upstream.status})`, { status: 502 });
  const queue = await upstream.json();
  const board = boardsOf(queue).list.find((b) => b.feed === feedPath);
  if (!board) return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  const { xml, state } = await switchedXml(queue, chicagoDate(new Date()), board);
  // One minute, so the owner's stop reaches the feed within it (./posting-switch.js).
  return new Response(request.method === 'HEAD' ? null : xml, { status: 200, headers: { 'content-type': FEED_TYPE, 'cache-control': 'public, max-age=60', 'x-posting-switch': state } });
}

export const BUILD_ID_PATH = '/build-id.txt';
export const BUILD_ID_TTL_SECONDS = 60;
export const BUILD_ID_KEY = 'https://edge-cache.invalid/aplayermode/pages-build-id';
let memoBuild = { id: '', at: 0 };

/** The Pages build id, from memory, then the edge cache, then the origin (max BUILD_ID_TTL_SECONDS old). '' = unknown = no caching. */
export async function pagesBuildId(cache, now = Date.now(), origin = ORIGIN) {
  if (memoBuild.id && now - memoBuild.at < BUILD_ID_TTL_SECONDS * 1000) return memoBuild.id;
  try {
    const cached = cache ? await cache.match(BUILD_ID_KEY) : null;
    if (cached) { memoBuild = { id: (await cached.text()).trim(), at: now }; return memoBuild.id; }
  } catch { /* fall through to the origin */ }
  try {
    const res = await fetch(origin + BUILD_ID_PATH, { redirect: 'manual' });
    const id = res.status === 200 ? (await res.text()).trim() : '';
    if (!/^[\w.-]{4,80}$/.test(id)) return '';
    memoBuild = { id, at: now };
    if (cache) await cache.put(BUILD_ID_KEY, new Response(id, { headers: { 'cache-control': `public, max-age=${BUILD_ID_TTL_SECONDS}` } })).catch(() => {});
    return id;
  } catch { return ''; }
}

const FORWARD_HEADERS = ['accept', 'accept-encoding', 'accept-language', 'if-none-match', 'if-modified-since', 'range', 'user-agent'];

export default {
  async fetch(request, env = {}, ctx = {}) {
    const url = new URL(request.url);
    const origin = originOf(env);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    const r = route(url.pathname);
    if (r.kind === 'redirect') {
      const target = new URL(r.location, url);
      if (r.keepQuery) target.search = url.search;
      return new Response(null, { status: 301, headers: { Location: target.toString(), 'Cache-Control': 'public, max-age=3600' } });
    }
    if (r.kind === 'notfound') return serveNotFound(request, r.upstream, origin);
    if (r.kind === 'feed') return serveFeed(request, r.upstream, r.feed, origin);
    // Pin visits count on the home page and on every content page a pin can open (routine pins, 7 Nov 2026).
    if ((r.kind === 'page' || r.content) && env.PIN_VISITS) {
      const point = pinVisitPoint(url, request.headers.get('user-agent'));
      if (point) { try { env.PIN_VISITS.writeDataPoint(point); } catch { /* measurement never breaks the page */ } }
    }
    const fetchOrigin = async () => {
      // A merged question page answers its 301 from the list BEFORE the page is asked for: Cloudflare
      // Pages keeps a deleted file cached for up to a week, so the origin can still answer 200 for it
      // (23 Dec 2026, /questions/accountability-partner-app/ after #328).
      if (r.missing === 'notfound') {
        const target = await questionRedirect(url.pathname, origin);
        if (target) return new Response(null, { status: 301, headers: { Location: new URL(target, url).toString(), 'Cache-Control': 'public, max-age=3600' } });
      }
      const headers = new Headers();
      for (const h of FORWARD_HEADERS) { const v = request.headers.get(h); if (v) headers.set(h, v); }
      const upstream = await fetch(origin + originPath(r.upstream) + url.search, { method: request.method, headers, redirect: 'manual' });
      if (upstream.status >= 300 && upstream.status < 400 && upstream.status !== 304) {
        return new Response(`origin redirected ${r.upstream} (status ${upstream.status}); refusing to follow`, { status: 502 });
      }
      // A question slug with no committed page answers the apex 404, never the Pages project's own 404 page.
      if (r.missing === 'notfound' && upstream.status === 404) return serveNotFound(request, NOT_FOUND_FILE, origin);
      const out = new Response(upstream.body, upstream);
      out.headers.delete('location');
      return out;
    };
    const cache = typeof caches !== 'undefined' ? caches.default : null;
    const pagesBuild = request.method === 'GET' ? await pagesBuildId(cache, Date.now(), origin) : '';
    const workerVersion = (env.CF_VERSION_METADATA && env.CF_VERSION_METADATA.id) || 'v0';
    return serveWithEdgeCache({
      request,
      buildId: pagesBuild ? `${pagesBuild}.${workerVersion}` : '',
      cache,
      waitUntil: typeof ctx.waitUntil === 'function' ? (p) => ctx.waitUntil(p) : null,
      fetchOrigin,
      htmlOnly: false,
    });
  },
};
