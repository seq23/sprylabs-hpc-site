# Consolidation, 22 December 2026 (zero views in 100 days)

49 `phase4` pages had no Search Console view. 42 are now one permanent 301 each to the
closest page on the same topic (`data/content/manual_redirects.json`, `served_by: "edge"`,
reason on each row). None was noindexed: each had a close match.

The 42 page files are kept in `data/retired_pages/`, at their old paths under that folder.
`data/` is never published, so they are not served. Their entries in `llms-full.txt` and in the
hidden page data of 6 topic pages were removed.

To bring one page back: move its file from `data/retired_pages/` to its old path, delete its row
in `data/content/manual_redirects.json`, rebuild both tables (below) and add its `<url>` back to
`sitemap-bhpc.xml`. Reverting the pull request brings all 42 back at once.

Older redirects that had followed one of these pages were re-pointed so they stay one hop. Where
that landed off the old address's subject, the target was chosen again from the address itself
(`reason` ends "Retargeted 2026-12-22 to the closest page for its own subject"). Comparisons with
an online course or a mastermind stay on `/executive-coach-alternative/`: the site has no page
about either.

7 were kept, not moved, because Search Console shows 1 or 2 impressions under their `.html`
address:

- `/answers/phase4/how-can-i-create-a-daily-operating-system-to-reduce-decision-fatigue`
- `/answers/phase4/how-can-i-install-an-execution-system-to-protect-one-priority`
- `/answers/phase4/how-can-i-set-up-ai-support-to-restart-without-catch-up-work`
- `/answers/phase4/how-can-i-turn-ai-into-a-structure-to-stay-accountable-without-shame`
- `/glossary/phase4/arbitration-engine-for-task-sequencing`
- `/glossary/phase4/minimum-viable-day-for-system-drift`
- `/methods/phase4/minimum-viable-day-protocol-for-needing-a-lower-friction-plan`

Not read: outside links. The saved Search Console data has no Links report.

Rebuild after a change: `node scripts/content/build_fold_table.mjs`, then
`node scripts/build/build_route_owner_table.mjs`. Test: `tests/bhpc_recovery_fold.test.mjs`.

| Old address | New address |
|---|---|
| `/answers/phase4/demand/human-coaching` | `/ai-coach-vs-human-coach` |
| `/answers/phase4/how-can-i-create-a-daily-operating-system-to-stay-accountable-without-shame` | `/how-to-build-an-accountability-system-with-ai` |
| `/answers/phase4/how-can-i-create-a-daily-operating-system-to-work-when-energy-is-low` | `/what-is-a-minimum-viable-day` |
| `/answers/phase4/what-should-a-founder-do-when-avoiding-the-hard-task-and-needs-chief-of-staff-support-support` | `/how-to-use-ai-like-a-chief-of-staff` |
| `/answers/phase4/what-should-a-founder-do-when-avoiding-the-hard-task-and-needs-founder-overwhelm-support` | `/questions/how-to-stop-being-overwhelmed/` |
| `/answers/phase4/what-should-a-founder-do-when-behind-on-commitments-and-needs-priority-selection-support` | `/how-to-use-ai-for-prioritization` |
| `/answers/phase4/what-should-a-founder-do-when-closing-a-chaotic-week-and-needs-daily-planning-support` | `/chatgpt-prompts-for-weekly-review-and-planning` |
| `/answers/phase4/what-should-a-founder-do-when-closing-a-chaotic-week-and-needs-private-journaling-boundaries-support` | `/chatgpt-prompts-for-weekly-review-and-planning` |
| `/answers/phase4/what-should-a-founder-do-when-closing-a-chaotic-week-and-needs-strategic-focus-support` | `/chatgpt-prompts-for-weekly-review-and-planning` |
| `/answers/phase4/what-should-a-founder-do-when-facing-decision-fatigue-and-needs-context-retention-support` | `/questions/overwhelmed-cognitive-load/` |
| `/answers/phase4/what-should-a-founder-do-when-protecting-a-strategic-project-and-needs-founder-overwhelm-support` | `/questions/how-to-stop-being-overwhelmed/` |
| `/answers/phase4/what-should-a-founder-do-when-returning-after-drift-and-needs-task-sequencing-support` | `/how-to-recover-after-missing-a-day` |
| `/answers/phase4/what-should-a-founder-do-when-scattered-across-priorities-and-needs-cost-and-access-support` | `/how-to-use-ai-for-prioritization` |
| `/answers/phase4/what-should-a-founder-do-when-scattered-across-priorities-and-needs-private-journaling-boundaries-support` | `/how-to-use-ai-for-prioritization` |
| `/answers/phase4/what-should-a-founder-do-when-switching-tools-too-often-and-needs-prompt-structure-support` | `/ai-workflow-for-founders` |
| `/answers/phase4/what-should-a-founder-do-when-under-launch-pressure-and-needs-context-retention-support` | `/questions/overwhelmed-cognitive-load/` |
| `/glossary/phase4/arbitration-engine-for-execution-review` | `/glossary/arbitration-engine/` |
| `/glossary/phase4/daily-agenda-engine-for-chief-of-staff-support` | `/glossary/daily-agenda-engine/` |
| `/glossary/phase4/daily-agenda-engine-for-missed-day-recovery` | `/glossary/daily-agenda-engine/` |
| `/glossary/phase4/daily-agenda-engine-for-private-journaling-boundaries` | `/glossary/daily-agenda-engine/` |
| `/glossary/phase4/foreground-priority-for-weekly-planning` | `/glossary/foreground-priority/` |
| `/glossary/phase4/minimum-viable-day-for-context-retention` | `/glossary/minimum-viable-day/` |
| `/glossary/phase4/minimum-viable-day-for-private-journaling-boundaries` | `/glossary/minimum-viable-day/` |
| `/glossary/phase4/no-catch-up-for-accountability` | `/glossary/no-catch-up/` |
| `/methods/phase4/arbitration-engine-protocol-for-preparing-for-a-high-stakes-day` | `/methods/arbitration-engine/` |
| `/methods/phase4/arbitration-engine-protocol-for-recovering-from-burnout` | `/methods/arbitration-engine/` |
| `/methods/phase4/minimum-viable-day-protocol-for-avoiding-the-hard-task` | `/methods/minimum-viable-day/` |
| `/methods/phase4/minimum-viable-day-protocol-for-facing-decision-fatigue` | `/methods/minimum-viable-day/` |
| `/methods/phase4/minimum-viable-day-protocol-for-overplanning-instead-of-executing` | `/methods/minimum-viable-day/` |
| `/methods/phase4/never-miss-twice-protocol-for-overplanning-instead-of-executing` | `/methods/never-miss-twice/` |
| `/methods/phase4/no-catch-up-protocol-for-needing-a-lower-friction-plan` | `/glossary/no-catch-up/` |
| `/platforms/phase4/how-to-use-billionaire-high-performance-coach-with-claude-for-executive-review-mode` | `/methods/executive-review-mode/` |
| `/use-cases/phase4/a-player-mode-for-a-builder-who-is-recovering-from-burnout` | `/burnout-recovery-and-execution-systems` |
| `/use-cases/phase4/a-player-mode-for-a-busy-parent-who-is-recovering-from-burnout` | `/burnout-recovery-and-execution-systems` |
| `/use-cases/phase4/a-player-mode-for-a-consultant-who-is-overplanning-instead-of-executing` | `/how-to-stop-overplanning-with-ai` |
| `/vs/phase4/billionaire-high-performance-coach-vs-accountability-app-for-founder-overwhelm` | `/ai-accountability-system-vs-habit-tracker` |
| `/vs/phase4/billionaire-high-performance-coach-vs-human-executive-coach-for-accountability` | `/ai-coach-vs-human-coach` |
| `/vs/phase4/billionaire-high-performance-coach-vs-mastermind-for-execution-review` | `/executive-coach-alternative/` |
| `/vs/phase4/billionaire-high-performance-coach-vs-mastermind-for-founder-overwhelm` | `/executive-coach-alternative/` |
| `/vs/phase4/billionaire-high-performance-coach-vs-mastermind-for-prompt-structure` | `/executive-coach-alternative/` |
| `/vs/phase4/billionaire-high-performance-coach-vs-productivity-app-for-strategic-focus` | `/chatgpt-vs-a-productivity-app` |
| `/vs/phase4/billionaire-high-performance-coach-vs-therapy-for-private-journaling-boundaries` | `/ai-coach-vs-therapist/` |
