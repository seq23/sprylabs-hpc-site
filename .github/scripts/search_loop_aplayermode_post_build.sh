#!/usr/bin/env bash
# Search loop post-build for aplayermode.com (engine input post_build_command of the
# search-loop-aplayermode job; also run by the replay). Re-derives what a new
# /questions/ page on the apex needs before it is committed:
#   0. the fictional-character line on any page that names Cindy (scripts/aplayermode/ensure_cindy_line.mjs);
#   1. the /questions/ index (scripts/aplayermode/build_questions_index.mjs), which every
#      engine page's breadcrumb names and which links each page from the site;
#   2. the app ask on a new question page, after its answer and at its end (scripts/aplayermode/ask_block.mjs);
#   3. aplayermode/sitemap.xml and its lastmod record (scripts/aplayermode_sitemap_lastmod.mjs),
#      which list every committed question page.
# The route owner table needs no rebuild: it never lists files under aplayermode/.
set -Eeuo pipefail
node scripts/aplayermode/ensure_cindy_line.mjs
node scripts/aplayermode/build_questions_index.mjs
node scripts/aplayermode/ask_block.mjs
node scripts/aplayermode_sitemap_lastmod.mjs
