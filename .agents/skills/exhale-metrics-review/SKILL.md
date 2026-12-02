---
name: exhale-metrics-review
description: Run Exhale's usage and stage-gate review from real data. Pull session completion, return use, drop-off phase, rhythm and length mix from Supabase app_events, plus reach, funnel and referrers from Vercel Web Analytics, then write a dated, caveated review into docs/ROADMAP.md. Use when asked to re-run the Stage 0 gate review, check whether testers came back or finished sessions, measure a recruitment round, compare usage before and after a change, or answer "how is Exhale doing".
---

# Exhale Metrics Review

## Overview

Turn Exhale's production data into a short, honest read on whether people use it, finish it and come back. The roadmap is gated on evidence, so this review decides what gets built next. Report aggregates only, and say plainly what the data cannot show.

## Source Of Truth

- `docs/ROADMAP.md`: the stage gates, the latest "Stage 0 Gate Review" section and its decision. Compare against it.
- `supabase/queries/stage0-gate-review.sql`: the read-only review query. It returns one JSON cell.
- `references/data-caveats.md`: what each metric does and does not mean. Read it before interpreting numbers.
- `docs/USER_FEEDBACK.md`: tester IDs and notes, for the audience-mix part of the gate.

## Workflow

1. Check `git status -sb` so the doc edits do not overwrite unrelated work.
2. Supabase app_events:
   - If the `supabase` MCP server (read-only, project-scoped, in `.mcp.json`) is connected, run the query with its SQL tool. Substitute the owner's sign-in email for `OWNER_EMAIL` at run time only. Never write the email into the repo.
   - Otherwise copy the query to the clipboard (`clip.exe < supabase/queries/stage0-gate-review.sql` on Windows; replace `OWNER_EMAIL` first). Ask the owner to run it in the Supabase SQL editor and paste back the single result cell.
   - To measure a recruitment round, set `cohort_start` in the query's `params` CTE to the day the invitations went out (at run time, or in the clipboard copy). Round plans live in `docs/USER_FEEDBACK.md`. Report `first_session` (people who finished their first session) next to fresh-start completion.
   - For sessions from 2026-12 on, report `session_endings` too: how breathing sessions ended (completed, Exit, left the screen, hidden without coming back, no signal), and how many held a screen wake lock.
3. Vercel Web Analytics: query project `exhale-app` (team slug `green-phase-software-llc`) with the Vercel MCP `aggregate_pageviews` tool. Pull, for the review window:
   - by month, and by week for the recent trend;
   - by `requestPath` filtered to `/`, `/game` and `/stats` (the start funnel);
   - by `referrerHostname` (acquisition), `deviceType` and `country`.
   If access fails with a team-scope error, create a consent link with `authorize_team_access` and give it to the owner. It expires in 10 minutes.
4. Interpret with `references/data-caveats.md`. Compare against the previous dated review in `docs/ROADMAP.md`. Look for changes, not just levels.
5. Write the review into `docs/ROADMAP.md` as a new dated subsection under Stage 0 (or the current stage). Use the same shape: sources and caveats, usage, return use, reach, reading, then a recommended decision marked "pending owner confirmation". Keep the previous review for comparison. Update the "Where We Are" bullets.
6. Report the headline numbers, the comparison with the last review, and the recommended decision. Ask the owner to confirm the decision before you record it as confirmed.

## Rules

- Read-only. Never write to Supabase, change analytics settings, or touch production data.
- Aggregates only. Do not list user IDs, emails, or per-person timelines in docs or chat.
- Exclude the owner's signed-in account. Say that the owner's anonymous browsers and prompted tester retests are still counted.
- Do not compare rhythms on tiny samples. Fewer than about 20 starts per rhythm is "too few to compare".
- Separate what the written gate asks from other findings. Do not quietly move the goalposts. If the gate wording looks wrong, recommend changing it explicitly.
- Recommendations follow the roadmap's learning-gate posture: validation before build work, no monetization before the gates pass.
