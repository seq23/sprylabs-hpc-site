'use strict';

// Canonical route ownership contract shared by repair and validation.
// This is product/domain intent, not validator preference.

// Cloudflare Pages serves this repo with clean URLs:
//   foo.html        is answered 200 at /foo   and /foo.html 301s to /foo
//   foo/index.html  is answered 200 at /foo/  and /foo    308s to /foo/
// The canonical route is therefore the form that answers 200 without a hop.
// Declaring the .html form canonical made every canonical point at a redirect,
// which is what put ~2,500 URLs into Bing's "URLs redirecting" exclusion bucket.
//
// download.html's BYTES remain frozen at a known hash -- it is the revenue
// surface. What is no longer frozen is its route: the owner authorised one
// narrow edit (five characters, the `.html` removed from the canonical href)
// so the page finally declares the URL that actually serves 200. /download.html
// 301s; /download is the live page. Keeping .html here made the tag, sitemap and
// manifest agree with each other while all three disagreed with the server.
//
// The set stays, empty, because the byte-freeze contract still references it and
// a future frozen route may need routing held. Nothing routes to .html today.
const FROZEN_HTML_ROUTES = new Set();

function routeFor(rel) {
  const p = String(rel).replace(/\\/g, '/');
  if (p === 'index.html') return '/';
  if (p.endsWith('/index.html')) return '/' + p.slice(0, -'/index.html'.length) + '/';
  if (FROZEN_HTML_ROUTES.has(p)) return '/' + p;
  return '/' + p.replace(/\.html$/, '');
}

const REVIVED_ON_PRODUCT_HOST = new Set(["/how-to-stop-procrastinating/", "/executive-dysfunction-adhd/", "/how-to-stop-overthinking/", "/how-to-build-discipline/", "/task-paralysis/", "/ai-accountability-partner/", "/alternatives-to-hiring", "/minimum-viable-day/", "/never-miss-twice-rule/", "/author", "/library/"]);

function hostFor(route, publishedHostOverrides = new Map()) {
  if (publishedHostOverrides.has(route)) return publishedHostOverrides.get(route);
  const productRoutes = new Set(['/', '/download', '/what-is-this-system', '/faq', '/start-here', '/legal', '/product', '/sequoia-taylor', '/spry-labs', '/editorial-policy', '/billionaire-high-performance-coach', '/work-with-spry', '/ai-executive-coach', '/ai-coach-vs-human-coach', '/chatgpt-vs-executive-coach', '/best-ai-coaching-tools', '/how-to-build-a-coaching-system', '/is-ai-coaching-effective', '/what-is-an-ai-executive-coach', '/how-do-you-use-chatgpt-as-an-executive-coach', '/can-ai-replace-an-executive-coach', '/ai-executive-coach-for-founders', '/what-reddit-keeps-asking-about-ai-executive-coaching', '/chatgpt-accountability-partner', '/can-ai-keep-you-accountable', '/why-accountability-systems-fail', '/how-to-build-an-accountability-system-with-ai', '/what-reddit-keeps-asking-about-accountability-and-ai', '/why-do-i-overplan-and-do-nothing', '/how-to-stop-overplanning-with-ai', '/why-productivity-systems-collapse-after-missed-days', '/what-is-a-minimum-viable-day', '/what-reddit-keeps-asking-about-overplanning', '/what-should-a-daily-planning-system-include', '/how-founders-can-use-ai-for-daily-planning', '/how-to-build-a-daily-execution-loop', '/why-daily-plans-fail', '/what-reddit-keeps-asking-about-daily-planning', '/can-chatgpt-help-with-decision-making', '/how-to-use-ai-for-prioritization', '/decision-fatigue-and-structured-ai-support', '/why-better-prompts-do-not-fix-bad-decision-conditions', '/what-reddit-keeps-asking-about-decision-fatigue', '/ai-coach-vs-human-coach-for-founders', '/chatgpt-vs-a-productivity-app', '/ai-accountability-system-vs-habit-tracker', '/prompt-library-vs-operating-system', '/what-reddit-keeps-asking-when-comparing-ai-coaching-tools', '/how-to-recover-after-missing-a-day', '/how-to-stay-consistent-when-energy-is-low', '/why-all-or-nothing-planning-fails', '/burnout-recovery-and-execution-systems', '/what-reddit-keeps-asking-about-consistency', '/ai-workflow-for-founders', '/how-operators-use-chatgpt-with-structure', '/how-to-run-a-weekly-review-with-ai', '/how-to-use-ai-like-a-chief-of-staff', '/what-reddit-keeps-asking-about-founder-workflows', '/what-makes-an-ai-coaching-tool-good', '/why-most-ai-productivity-tools-feel-generic', '/how-to-evaluate-an-ai-execution-system', '/what-is-the-difference-between-ai-assistant-and-ai-operating-system', '/what-reddit-keeps-asking-about-the-best-ai-coaching-tools', '/what-is-continuity-architecture', '/what-is-the-scope-cap-rule', '/what-is-the-done-check-in-loop', '/what-is-low-resistance-execution', '/what-reddit-keeps-asking-about-structured-ai-systems', '/how-to-use-chatgpt-as-an-executive-coach', '/ai-accountability-coach-for-founders', '/best-chatgpt-prompts-for-productivity', '/chatgpt-for-high-performance-habits', '/chatgpt-accountability-system-for-founders', '/ai-daily-planning-prompt-for-busy-founders', '/how-to-build-a-performance-system-with-ai', '/how-to-use-chatgpt-as-a-productivity-coach', '/ai-accountability-system-for-entrepreneurs', '/how-to-use-chatgpt-for-better-decision-making-as-a-founder', '/chatgpt-prompts-for-weekly-review-and-planning', '/best-chatgpt-prompts-for-founders-to-stay-accountable', '/can-ai-replace-an-executive-coach-for-startups', '/chatgpt-as-accountability-partner-for-solopreneurs', '/ai-vs-human-executive-coach-pros-cons-for-entrepreneurs', '/ai-life-coach/', '/executive-coach-alternative/', '/how-to-be-a-better-man/', '/how-to-be-a-better-husband/', '/how-to-be-a-better-leader/', '/personal-development-plan-template/', '/ai-coach-vs-therapist/', '/ai-coach-for-entrepreneurs/', '/chatgpt-accountability-coach-setup/', '/what-is-an-ai-life-coach/', '/betterup-alternatives-ai-coaching/', '/betterup-individual-coaching-ending/', '/ai-business-coach/', '/executive-coach-cost/', '/chatgpt-accountability-coach-prompts', '/chatgpt-daily-planning-prompt-for-busy-founders', '/citation-methodology' ]);;
  if (route.startsWith('/answers/phase4/') || route.startsWith('/use-cases/phase4/') || route.startsWith('/platforms/phase4/') || route.startsWith('/brand-defense/')) return 'https://billionairehighperformancecoach.com';
  // /amazon/ holds the companion pages for the published books. They belong to
  // the product host: the book, the reader and the only product on sale are all
  // BHPC, and a canonical on the other host would split that attribution.
  if (route.startsWith('/amazon/')) return 'https://billionairehighperformancecoach.com';
  // /aplayermode/ is the A Player Mode landing page. Its canonical URL lives on
  // another domain (EXTERNAL_CANONICALS below); the files under it still ship
  // from the product host's deployment.
  if (route === '/aplayermode' || route.startsWith('/aplayermode/')) return 'https://billionairehighperformancecoach.com';
  // /questions/ holds the Search Loop pages. spryexecutiveos.com is sunset (8 Nov 2026),
  // so new pages are published on the product host only.
  if (route.startsWith('/questions/')) return 'https://billionairehighperformancecoach.com';
  // Brought back from the 3 Nov spry rescue onto the product host (8 Nov 2026): the
  // sales page links them, so they answer on billionairehighperformancecoach.com.
  if (REVIVED_ON_PRODUCT_HOST.has(route)) return 'https://billionairehighperformancecoach.com';
  if (route.startsWith('/synthesis-')) return 'https://billionairehighperformancecoach.com';
  if (route.startsWith('/comparisons/bhpc-vs-')) return 'https://billionairehighperformancecoach.com';
  if (route.startsWith('/whitepapers/')) return 'https://billionairehighperformancecoach.com';
  if (route.startsWith('/methods/') || route.startsWith('/glossary/') || route.startsWith('/vs/') || route.startsWith('/case-studies/')) return 'https://billionairehighperformancecoach.com';
  return productRoutes.has(route) ? 'https://billionairehighperformancecoach.com' : 'https://spryexecutiveos.com';
}

// Pages this repo builds whose public, canonical address is on a domain of its
// own. The owner, 8 Oct 2026: "move aplayermode.com entirely" - the A Player
// Mode landing page is served at https://aplayermode.com/ by the Worker in
// workers/aplayermode-com, and /aplayermode/ on both shared hosts 301s there
// (functions/aplayermode/index.js). host + route would name a URL that only
// redirects, so every canonical consumer asks canonicalUrlFor instead.
// Every page under aplayermode/ is published on aplayermode.com, not on a shared host: the
// landing page at /, the About page at /about/ (Search Readiness c6, 25 Oct 2026) and the error
// page, which is noindex and names the host's home page rather than a BHPC URL that does not
// exist. Without an entry here the repair pass stamps the shared host onto them.
const EXTERNAL_CANONICALS = new Map([
  ['/aplayermode/', 'https://aplayermode.com/'],
  ['/aplayermode/about', 'https://aplayermode.com/about/'],
  ['/aplayermode/404', 'https://aplayermode.com/404'],
  // The content pages (config/aplayermode_content_pages.json, the same list the Worker routes):
  // without them here the repair pass stamped billionairehighperformancecoach.com onto their
  // canonical and og:url, and main went red after #216 (6 Nov 2026).
  ...Object.entries(require('../../config/aplayermode_content_pages.json').pages)
    .map(([route, file]) => [file.replace(/\.html$/, ''), `https://aplayermode.com${route}`]),
]);

// The Search Loop question pages for aplayermode.com (search-loop.aplayermode.config.json, 27 Nov 2026):
// aplayermode/questions/<slug>/index.html is served at https://aplayermode.com/questions/<slug>/ by the
// Worker's /questions/ prefix route, so every file under it, now or added later by the engine, has
// its canonical there (a list here would miss each page the engine adds).
const APLAYERMODE_QUESTIONS = '/aplayermode/questions/';

function canonicalUrlFor(route, publishedHostOverrides = new Map()) {
  if (EXTERNAL_CANONICALS.has(route)) return EXTERNAL_CANONICALS.get(route);
  if (route.startsWith(APLAYERMODE_QUESTIONS)) return `https://aplayermode.com${route.slice('/aplayermode'.length)}`;
  return hostFor(route, publishedHostOverrides) + route;
}

module.exports = { REVIVED_ON_PRODUCT_HOST, routeFor, hostFor, canonicalUrlFor, EXTERNAL_CANONICALS, FROZEN_HTML_ROUTES };
