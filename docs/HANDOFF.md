# Agent Handoff

Last updated: 2026-12-10 (Green Phase credit committed; session ending measurement, screen wake lock, and contact form pushed on 2026-12-02, ahead of Round 1)

This is the handoff for any agent working on Exhale: Claude Code, Codex, or another model. It is overwritten on each handoff. The durable record is the commit history plus `docs/ROADMAP.md`, `docs/TODO.md`, `docs/OPEN_QUESTIONS.md`, and `docs/USER_FEEDBACK.md`.

## Start Here

1. Read `CLAUDE.md`. Despite the name, it is the canonical project guide for every agent: mission, mechanics, invariants, storage keys, design rules, and agent tooling. Read `PRODUCT.md` and `DESIGN.md` before visual work.
2. Run `git status -sb` and `git log --oneline -10`. The owner works from a desktop and a laptop, and with both Claude Code and Codex, so the repo may have moved since this was written.
3. Read "Where We Are" in `docs/ROADMAP.md` for the strategic picture, then the next steps below.

## Current State

- **Stage:** still Stage 0 (Validate). The gate review on 2026-11-14 found the tester-count and return-use criteria met on paper, but not the audience mix. It also found that most sessions are not finished and new-user growth has stalled. The owner decided to extend Stage 0 rather than start Stage 1 build work.
- **Contact form (live 2026-12-02):** Privacy and Terms have a Turnstile-protected contact form delivered by Cloudflare Email Service, and the owner's personal email is gone from the app. Messages go to dan@greenphase.dev. The owner confirmed a production test message arrived, with Reply-To set to the sender. Setup is in `docs/DEPLOYMENT.md` ("Contact Form"), and history is at the top of `docs/TODO.md`.
- **Green Phase credit (committed 2026-12-10, not yet pushed):** "Developed by Green Phase Software LLC", linked to greenphase.dev, now sits at the bottom of Privacy, Terms, Practice, and Account. Details are at the top of `docs/TODO.md`.
- **Measurement change (pushed 2026-12-02):** the session screen keeps the phone awake with a Screen Wake Lock, logs sessions that end by hiding or leaving the page (`session_hidden`, `session_left`), and tags session events with a `session_id`. Details are at the top of `docs/TODO.md`. Before that, the last feature was the `/account` page (2026-07-11), and a maintenance release (Next.js 16.4.6, Node 24) shipped on 2026-11-14.
- **Round 1:** not started as of 2026-12-01. `app_events` shows no activity outside the owner's account since 2026-11-15, and no `cohort_start` is recorded.
- **Branch:** `master`. Docs commits may sit ahead of `origin/master` until the owner pushes. Pushing `master` deploys production through Vercel, so pushes always need the owner's approval.
- **Unmerged work:** the July 5 onboarding/profile variant lives only on the owner's desktop as the unpushed branch `account-onboarding-0705`. Do not apply `supabase/migrations/006-account-profiles.sql` unless that work is merged.

## Next Steps

In order. Steps 2 and 4 are the owner's to do; agents support them.

1. **Check the measurement change on a real phone before Part B.** It was pushed on 2026-12-02, with the `/privacy` copy corrected to match. Start a Quick session and confirm the screen stays on to the end. Start another, switch apps mid-session, and confirm that a `session_hidden` row with a `session_id` appears in `app_events` (read-only MCP). Part B is the measured cohort and cannot be re-run, so confirm this first. It can happen before or during Part A.
2. **Round 1, Part A: watched first sessions.** The owner watches 3–5 people who do not use self-care apps try Exhale for the first time. The plan, screening question, and script are under "Target-Audience Round 1" in `docs/USER_FEEDBACK.md`. When the owner reports back, log each person with the intake template (new IDs start at T-YYYY-MM-DD-23, tagged for target audience), then triage with `exhale-beta-triage`.
3. **Fix whatever breaks the first minute.** This is the next time app code should change. Goal: at least half of first sessions finished (baseline 27%, and 14% for people first seen since June). Existing leads are phase uncertainty (T-2026-05-21-10) and pace feeling too fast (T-2026-05-23-14). Parked TODO item 4b (tutorial or stronger orb cues) triggers if another first-timer reports phase uncertainty. Keep the durable invariants below: no onboarding gates, no required sign-in, nothing before the first breath.
4. **Round 1, Part B: invitations.** The owner sends the invitation in the Round 1 plan to about 6–8 more people, by text or email. Record the send date in the Round 1 section as `cohort_start`.
5. **Measure, two to three weeks after `cohort_start`.** Run `exhale-metrics-review` with `cohort_start` set, and include the query's new `session_endings` section. Write a dated review into `docs/ROADMAP.md` and recommend a gate decision, marked pending owner confirmation.

Owner calendar items:

- Apple Sign In client secret expires around early January 2027. Renew it by mid-December 2026. The key and renewal steps are kept outside the repo; never commit `.p8` keys or generated secrets.
- Laptop setup after pulling: `npm run skills:link`, then approve the Supabase MCP server and sign in through `/mcp` in Claude Code.

## When To Run exhale-ship

The measurement change and the contact form were pushed on 2026-12-02 after lint, type check, tests, production builds, and browser checks. Run `exhale-ship` in `precommit` or `prepush` mode whenever a change to `src/`, tests, auth/sync, styling, or visible copy is ready, such as a fix from step 3. For docs-only or tooling-only changes, `git diff --check` and a careful read-through are enough.

## Open Owner Decisions

Do not act on these without the owner:

- **Vercel Web Analytics on `/privacy`.** The page says Exhale does not use "third-party analytics" and has no third-party scripts on the breathing pages. Vercel Web Analytics has been installed since 2026-06-23. Its script is served from exhale.guide and sets no cookies, but Vercel is a third party. Decide whether to name it on the page.
- **Impeccable upgrade.** Upstream now installs through an installer that adds a hook and downloads a binary, so `npx skills update impeccable` was skipped. Decide before the next design pass.
- **Purging tester details from git history.** Names, family relationships, a city, an age, and a local path were scrubbed from the current docs on 2026-11-14, but older commits on GitHub still contain them. Rewriting history needs a force-push and breaks the laptop and Codex clones. Not recommended unless the owner wants it.
- **Merging `account-onboarding-0705`.** Superseded in practice by the shipped `/account` page.

## Still Open From Earlier Handoffs

Last recorded as open. Confirm before relying on them:

- Production smoke test of Google and email sign-in with Email Updates checked and unchecked. Apple passed on 2026-07-11.
- Supabase email magic-link templates and redirect URLs.
- Same-device retest with the older low-vision tester (T-2026-06-08-20). See the low-vision section of `docs/TODO.md`.
- iPhone Facebook/Messenger reproduction of the sound and fit issues (`docs/TODO.md` Stage 0 items 4c and 4d).

Unscheduled upkeep, recorded in `docs/TODO.md` items 9a–9c and in the `docs/ROADMAP.md` Stage 1 and 2 notes: security headers, automated browser smoke tests, an SEO and crawler pass, and PWA basics. None of these come before Round 1.

## Agent Tooling

- **Skills** live in `.agents/skills/` and are shared by Codex and Claude Code: `exhale-ship`, `exhale-sync-audit`, `exhale-device-qa`, `exhale-accessibility-lab`, `exhale-beta-triage`, `exhale-metrics-review`, and the vendored `impeccable`. Claude Code reads them through per-machine links created by `npm run skills:link`. History and rationale: `docs/AGENT_FACTORY_ROADMAP.md`.
- **Supabase:** `.mcp.json` defines a read-only, project-scoped Supabase MCP server for Claude Code. Use it for analytics such as `supabase/queries/stage0-gate-review.sql`. Codex has no equivalent configured, so use the query's clipboard fallback there. Never write production data. Substitute the owner's email for `OWNER_EMAIL` at run time only.
- **Vercel:** the Vercel plugin's MCP server (user-level, not in the repo) reads Web Analytics and deployment status for project `exhale-app`, team slug `green-phase-software-llc`. Command-line requests to `exhale.guide` usually get a Vercel Firewall 429 challenge, so check deploys through the MCP server or the dashboard.
- **Validation standard for app changes:** `git diff --check`, `npm.cmd run lint`, `npx tsc --noEmit`, `npm.cmd test -- --runInBand`, and `npm.cmd run build`. If `next build` rewrites `next-env.d.ts`, restore it with `git checkout -- next-env.d.ts`. `next dev` (Next.js 16.4) also appends a `nextjs-agent-rules` block to `AGENTS.md` every run; restore it with `git checkout -- AGENTS.md` until the owner decides whether to commit it.

## Durable Invariants

- Anonymous local use remains the default. Sign In is optional, the visible choices are Google, Apple, and email, and the framing is history across devices rather than an account gate.
- There is no internal or visible post-exhale `rest`, Relax, Pause, or natural-breathing phase. Box's fourth beat is a true `Hold` after Exhale and stays at the exhaled orb scale.
- Rhythm is fixed at session start.
- The center orb is the primary timing object. The outer guide ring and incoming-color lead stay quiet support.
- Game `main` keeps the `100dvh` inline style with an `h-screen` fallback, and `BreathingOrb` keeps the width-aware radius clamp.
- Supabase auth falls back to anonymous only on explicit 401/403. Transient errors preserve cached sessions.
- Footer `Sign In` opens `/stats#sync`. Footer `Signed In` opens `/account`.
- Do not add required sign-in, premium framing before breathing, external audio files, push reminders, social features, or profile/social-account theater. Keep `/account` practical and post-sign-in only.
- The repo is public. Tester notes stay anonymous: tester IDs only, with no names, relationships, health details, emails, or identifying context (Privacy Rules in `docs/USER_FEEDBACK.md`).

## Do Not Revert / Preserve

- `nextPhase`, `phaseLeadProgress`, and `getPhaseLookahead`.
- The local-only Supabase auth bypass on localhost, unless deliberately testing sync.
- Vercel firewall and `robots.txt` crawler allowances for social preview bots.
- Sitemap and Bing verification files, unless search-console ownership is intentionally changed.
- Sign In framing: no profile screen, no auth-first onboarding, no required sign-in before breathing.
- `PolicyFooter`'s anonymous Sign In role as the recovery path when Practice History is hidden. Signed-in state may open `/account`.
