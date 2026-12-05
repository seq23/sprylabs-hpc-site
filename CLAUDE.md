# sprylabs-hpc-site — rules for anyone working in this repo

This repository publishes two public hosts from one Cloudflare Pages deployment:
`billionairehighperformancecoach.com` and `spryexecutiveos.com`. Start with
[`REPO_IDENTITY.md`](REPO_IDENTITY.md) for the route/source/deploy contract, and
[`AGENTS.md`](AGENTS.md) for the inherited Repo Operator chassis. `download.html` is protected: read "The download page is protected" in
[`docs/OPERATIONS.md`](docs/OPERATIONS.md) before touching it.

## Company brain

Read `~/Brains/a-player-mode.md` (this app's facts, priorities, voice and settled decisions) and `~/Brains/spry.md` (what every Spry Labs app shares) before any work. New business facts go to the brain via Boss OS, not into this repo or memory. Repo how-tos stay in `docs/`.

## Nothing paid

**Nothing paid.** No lane in this repository spends money: every model call goes through the free
router at `$0`, and nothing on a schedule can reach a model-provider secret except the shared
search loop (`search-loop.yml`), which gets the OpenRouter key only through the pinned engine,
with no model list of its own in either engine config (owner ruling 1 Nov 2026).

The policy, the inventory of what used to be paid, and the named stops are in
[`docs/cost/zero-paid-llm.md`](docs/cost/zero-paid-llm.md). It lives in code in
`config/llm_routing.json` (`max_cost_usd: 0`, `fallback_to_paid: false`, and no model list), is
read by `scripts/lib/free_llm_router.mjs`, and is enforced by `zero-paid-llm` in `npm run validate`
(the merge gate). Which models run is the model plan (boss-os `src/shared/models/chains.json`),
read through the shared reader `search-loop/free-reader`; never add a model list here. A non-zero
`usage.cost`, or an answer from a model off the plan, throws `PaidCostError` and fails the run; no
free model answering is a named stop, never a paid retry.

A paid lane runs only when a human ticks `confirm_paid` on a manual workflow dispatch.

## Shape and merge gate

The page engine is Search Loop (`search-loop.yml`). The in-repo content engine and its ~250
page-format, citation and governance validators were retired on 7 Nov 2026 (owner ruling: "cull
down the validation to only what is needed"); the published pages are static files and nothing
regenerates them. The seven workflows, the merge gate (`npm run typecheck && npm test && npm run
validate`, about a minute) and what each lane does are in [`docs/OPERATIONS.md`](docs/OPERATIONS.md).

- **`npm run validate` holds safety checks only** (`scripts/validators/run_safety_checks.mjs`):
  secrets and personal mailbox addresses, zero paid LLM, claim safety, deploy safety (redirects,
  links, canonical hosts, sitemaps, what Pages publishes). Rule 0 (no stage exits 0 having done nothing) lives in each live lane's own named stops. Do not add a
  page-format or wording validator: fix the page, or the writer, instead.
- **Edge contracts, one definition each:** canonical host `functions/_lib/canonical_host.js`; one
  200 per route across hosts `functions/_lib/route_owner_host.js` (table: `npm run
  build:route-owner-table`); routes retired onto a bhpc page `functions/_lib/host_consolidation.js`;
  rescue redirects `functions/_lib/spry_rescue.js`. Each has a behaviour test in `tests/`.
- **Changing a published page** is a hand edit to that page's file, one page at a time; there is
  no generator to rerun.
