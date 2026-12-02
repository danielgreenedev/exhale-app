# Exhale Roadmap

Last updated: November 14, 2026 (status review after the July–November pause, tester audience tags, Round 1 plan)

Exhale is organized around learning gates, not feature batches. Each stage carries one question: do we have enough signal to invest in the next stage? Engineering effort follows validation.

Project goal: a free tool that helps people learn paced breathing as an anxiety coping skill. Always free. Monetization is conditional and intentionally deferred.

## Where We Are (2026-11-14)

- **Stage:** still Stage 0 (Validate). The gate was reviewed on 2026-11-14 (see "Stage 0 Gate Review" below). The tester-count and return-use criteria are met on paper. The audience mix is not: only about a third of the testers are confirmed target audience. The review also found two bigger problems: most sessions are not finished, and new-user growth has stalled. Next: target-audience Round 1 (plan under "Target-Audience Round 1" in `docs/USER_FEEDBACK.md`). Some Stage 1 polish and both promoted priorities (rhythms, provider sign-in) shipped alongside Stage 0.
- **Activity:** the 2026-07-11 Account page was the last feature commit. A maintenance release (Next.js security upgrade, Node 24) shipped on 2026-11-14. The last recorded tester note in `docs/USER_FEEDBACK.md` is dated 2026-06-21. The last session event outside the owner's signed-in account was on 2026-10-06.
- **Maintenance before new feature work:** (1) Done and deployed 2026-11-14: Next.js upgraded from 16.2.6 to 16.4.6, `npm audit fix` applied (0 advisories in production dependencies), Node pinned to 24.x, and a test type error fixed. (2) Still open: put the Apple Sign In client-secret renewal on the calendar. Apple secrets expire after at most six months, so it is due by about early January 2027.

## Stage 0, Validate (in progress, gate reviewed 2026-11-14)

Confirm the premise: does the right kind of person find this useful?

- Done: first iPhone tester (May 2026); rhythm, sound, and mobile control feedback addressed.
- Done: second unrelated tester reported it helpful.
- Done: 22 tester sessions logged between 2026-05-18 and 2026-06-21, including first-time users, a low-vision older adult, clinicians, a yoga teacher, and developers. The production build was also posted on the project owner's Facebook page.
- Note: Facebook link-preview scraping still has a 403/parser issue despite verified app-side Open Graph metadata. Facebook Messenger and Google Messages previews remain inconsistent (see `docs/SOCIAL_PREVIEW_TROUBLESHOOTING.md`). Treat this as non-blocking unless Facebook sharing becomes important to beta acquisition.
- Done (2026-11-14): the owner tagged all 22 logged testers (table under "Audience Tags" in `docs/USER_FEEDBACK.md`). 7 are confirmed target audience, plus one or two of a three-person family group. 7 looked at Exhale through a professional lens (designer, marketer, clinicians, developer, reviewer), and 5 are not confirmed.
- Shipped build-quality investment: optional Google, Apple, and email sign-in for history across devices, plus a quiet post-sign-in Account surface for contact preferences, subscription status, and future optional premium extras.

Gate: roughly ten testers, mostly target-audience, with at least one signal of return use. Count met. Audience mix not met: about a third of the 22 are confirmed target audience. Return use is met overall, but anonymous data cannot tie it to target-audience testers.

### Stage 0 Gate Review (2026-11-14)

Sources: Supabase `app_events` from 2026-05-18 to 2026-11-14, with the owner's signed-in account excluded (query: `supabase/queries/stage0-gate-review.sql`). Vercel Web Analytics from 2026-06-23 to 2026-11-14. The owner's anonymous browsers, and testers who were asked to come back for follow-ups, are still counted, so return and May figures are optimistic.

Usage:

- 86 people (browser identities) started at least one session; 33 finished at least one.
- 168 fresh session starts led to 51 completions (30%). 59 starts ended with an explicit Exit while breathing and 7 during Settling In. Roughly another 50 ended without completion or Exit (tab closed or left).
- Completion fell from 35% in May (44 of 127) to 17% from June to October (7 of 41).
- People who quit do so about a quarter of the way in (median 19–27% of the session, roughly 35–50 seconds into the 3-minute Quick session). Quits are spread across phases rather than clustered on one (Exhale 19, Inhale 14, Hold 14, the since-retired post-exhale rest phase 12).
- Quick (3 min) accounts for 136 of 168 starts. Since the 2026-06-22 rhythm set: Soft 15 starts and 2 completions, Box 9 and 3, Flow 1 and 0, Relax 0. That is too few to compare rhythms; nearly everyone keeps the default.

Return use:

- 18 people started sessions on 2 or more days, 5 on 3 or more days, and 6 came back 7 or more days after their first session. 17 of the 18 never signed in.
- 10 people completed 2 or more sessions (8 completed 2–3, 2 completed 4–9). No one completed 10 or more.

Reach:

- New people starting sessions, by month: May 65, June 9, July 5, August 5, September 2, October 0.
- Vercel counted about 195 home-page visitor-days and about 41 session-page visitor-days since 2026-06-23, so roughly 1 in 5 visitors starts a session. 202 of about 210 visits had no referrer (shared links). Search referrals: 1 Bing, 1 DuckDuckGo, 0 Google. About two-thirds of visits were on mobile and 97% were from the US.

Reading:

- The written gate is met on paper. There are more than ten testers, and there is return use, including 6 people who came back after a week or more.
- The evidence is thin. The audience mix is unknown, much of the May return activity was probably prompted retests, and unprompted use after the beta push is a handful of people.
- The bigger findings fall outside the gate's wording. About 7 in 10 sessions are not finished, and most quitters leave within the first minute. New-user growth has stalled since the June beta push, and organic search brings almost nobody.

Added after the review (2026-11-14):

- Audience tags: about a third of the 22 testers are confirmed target audience, so the "mostly target-audience" clause is not met. The confirmed target-audience notes include the log's three most serious failures: stopping because the next phase was unclear, gasping, and unreadable words.
- First-session completion, now measured directly by the query's `first_session` block: 23 of 86 people (27%) finished their first session, and 3 of the 21 people first seen since June (14%).

Decision (owner confirmed 2026-11-14): do not start Stage 1 build work (skins, PWA, monetization) yet. Extend Stage 0 with two focused goals, then re-run the review query:

1. First-session completion. Learn why people quit about 40 seconds in. Watch or debrief 3–5 target-audience first-timers. Look first at the leads already in the feedback log: phase uncertainty (T-2026-05-21-10) and pace feeling too fast (T-2026-05-23-14). Target: at least half of fresh starts completed. Report the query's `first_session` figure alongside it (baseline 27%).
2. One deliberate target-audience round. Recruit about 10 people who do not use self-care apps (not family, clinicians, or developers), then measure them with the same query two to three weeks later. The plan, screening question and messages are under "Target-Audience Round 1" in `docs/USER_FEEDBACK.md`. Watch 3–5 people first (goal 1), fix anything that breaks the first minute, then send the invitation to the rest. Set the query's `cohort_start` to the day the invitations go out.

## Promoted Priority, Optional Provider Sign In (Google complete 2026-05-20, expanded 2026-06-29, Apple verified 2026-07-11)

Pulled into the current phase for two reasons: product reliability and portfolio polish.

Product framing:

- Exhale still starts anonymous and local-first. No authentication before breathing and no OAuth prompt before first use.
- Google, Apple, and email sign-in are the visible paths for users who want history across devices. Email-code verification is retained only as a legacy/recovery bridge.
- The goal is reliable cross-device continuity for practice history, timer length, Circle Size, sound choice, and rhythm.
- The feature should be presented as "Sign In" with a practical history-across-devices description, not as a profile, social account, or onboarding step before breathing. After sign-in, a quiet Account page can handle preferences, support/privacy links, and optional premium status.

Technical/product rationale:

- Developer feedback from Shawn Beck recommended proper OAuth on Practice History so users can persist data more reliably.
- Google and Apple OAuth are handled through Supabase Auth provider support, and email sign-in uses Supabase magic links with legacy code-entry fallback.
- Optional OAuth creates a cleaner path if premium features or subscriptions become relevant, while monetization remains conditional and must never reduce the free breathing tool.
- From a portfolio/resume perspective, this demonstrates privacy-first auth architecture: anonymous local use by default, optional OAuth-backed persistence when the user asks for it.

Risks to guard:

- A "Sign in with Google" button can weaken the perceived anonymity promise if it appears too early or too loudly.
- OAuth adds third-party provider dependency for synced users. Non-synced users must remain unaffected.
- Do not add profile screens, avatars, password-first flows, or auth-first navigation. Account settings may exist only after sign-in and must stay practical: subscription status, contact preferences, privacy/support, and future optional premium controls.

Success shape:

- Complete: Practice History offers Google, Apple, and email sign-in as visible optional sign-in choices.
- Complete: existing anonymous/local data is preserved and merged when a user signs in.
- Complete: privacy copy states what syncs and makes clear that breathing remains usable without any sign-in.
- Complete: `/privacy` and `/terms` explain optional OAuth provider involvement and the anonymous-first philosophy in plain language.
- Complete: implementation uses Supabase Auth provider support rather than custom OAuth handshakes. App-side wiring uses normal provider sign-in from idle/anonymous states, and reserves `linkIdentity()` for already signed-in non-anonymous users.
- Complete 2026-07-11: Apple provider configured and smoke-tested in production. The `email_update_subscriptions` table exists in production with RLS.
- Complete 2026-07-11: signed-in `/account` page (subscription status, connected providers, Email Updates consent, privacy/deletion/support links, premium placeholders). Footer `Signed In` opens `/account`; anonymous `Sign In` opens `/stats#sync`.
- Pending: verify Supabase email magic-link templates and redirect URLs before relying on email sign-in for release.
- Recurring upkeep: the Apple client secret (a JWT signed with the `.p8` key) expires after at most six months. Regenerate it and paste it into Supabase before about early January 2027, then every five to six months after that, or Apple sign-in will fail for returning Apple users.

Account surface, unmerged alternative (status 2026-11-14):

- A fuller account implementation from 2026-07-05 was never pushed. It has `/account/onboarding`, an `account_profiles` table (`006-account-profiles.sql`), and a profile form. Production keeps the narrower `/account` page that shipped on 2026-07-11. The 2026-07-05 work is kept on the owner's desktop as the local, unpushed branch `account-onboarding-0705`, not merged or deployed. Do not apply `006-account-profiles.sql` unless that work is merged.

## Promoted Priority, Alternate Rhythm Options (complete 2026-05-19)

Pulled forward from Stage 1 after five of six recent beta testers reported rhythm-fit concerns (see `docs/USER_FEEDBACK.md`). T-2026-05-19-05 specifically could not follow the rhythm without gasping, which was treated as a comfort and capacity signal, not preference.

Shipped:

- Four selectable paces surfaced inside Session Setup, with concrete pattern cards that show proportional phase bars and seconds:
  - **Soft** (`gentle`) — 4-4, 8s cycle. Default for first-time users; no holds, just an easy in and out.
  - **Box** (`standard`) — 4-4-4-4, 16s cycle. Structured square-breathing option; the second Hold after Exhale stays at the exhaled orb scale.
  - **Flow** (`flow`) — 4-6, 10s cycle. No hold or pause, just inhale and longer exhale.
  - **Relax** (`box`) — 4-7-8, 19s cycle. Classic structured option; the storage id remains `box` for compatibility.
- Per-rhythm cycle counts recalibrated so all four minute labels stay close to their targets.
- Rhythm threads through `useBreathingSession`, `BreathingOrb`, `GameHUD`, `useAudioEngine`, and `game/page.tsx` via a Rhythm object captured at first render.
- Local persistence through `exhale-rhythm` localStorage key; cloud round-trip through `user_settings.rhythm` (Supabase migrations 002-004).
- Picking a pace shows the pattern inside the selected option; there is no separate `Show pattern` / `View timing` disclosure.

The next signal worth gathering: ask testers whether default Soft feels accessible and calming, whether Box feels clear as the structured option, whether Flow works for users who dislike holds but want a longer exhale, and whether Relax's 4-7-8 timing feels calming or too demanding. The rhythm-tagged `app_events` payloads can answer part of this without new testers.

## Stage 1, Ship-quality polish (partially started)

Make Exhale feel like a "v1 you would link publicly."

Already shipped:

- Privacy policy and terms pages with footer links on Home, Session Complete, Practice, and Account (2026-05-20, provider copy updated 2026-06-29).
- Baseline discoverability: title, meta description, canonical, Open Graph and Twitter cards, social image, JSON-LD (`WebSite`, `WebApplication`), sitemap, robots, Bing verification, and a crawler-visible home heading.
- Default low-vision HUD hardening (2026-06-08) and an Impeccable audit polish pass (2026-06-29).

Remaining:

- Garden warmer skin, with floral accents and a sun-through-leaves character. Toggle between this and the current "Still Water" aesthetic. Garden, Lantern, and Linen are currently placeholders in the Account theme selector, not built skins.
- Skin-system proposal pass: shape at least two alternative full-app skin or UI overhaul directions, including Garden as one candidate, before deciding which are free defaults, donation incentives, or future paid theme-pack unlocks. Each proposal must preserve a complete free app, the two-tap Begin path, and accessibility contrast rules.
- Discoverability and SEO intent pass, on top of the shipped baseline: keyword/intent fit for anxiety breathing and paced breathing, search-result copy, Google Search Console verification and sitemap submission, per-route titles for Practice and Account, `noindex` on `/game` and `/account`, and sitemap `lastModified` dates that track real content changes. Also check that the Vercel Firewall challenge (which currently answers generic non-browser requests with HTTP 429) does not block search, preview, or AI-answer crawlers that Exhale wants to reach it. Do not turn the home screen into a marketing page or add friction before the first breath.
- Full Impeccable product-design pass before public v1/distribution: rerun design critique and technical audit, then cover typography (`typeset`), spacing and hierarchy (`layout`), mobile/platform behavior (`adapt`), edge cases (`harden`), copy (`clarify`), and final ship polish (`polish`). Use `shape` for the two skin proposals before any skin build.
- Color contrast audit on text at low opacity (white/28 to 38 against forest-night). Still listed as a known gap in `PRODUCT.md`.
- In-session HUD readability audit by phase color: title/instruction text must remain readable over Inhale, Hold, and Exhale circles without becoming glaring. June 8 low-vision phone feedback promoted this from polish to accessibility. Default HUD text hardening is shipped. Same-device validation with the low-vision tester is still owed before deciding whether optional High Visual Contrast / Large Text is needed.
- Accessibility candidates, after targeted validation:
  - **High Visual Contrast**: optional visual mode that makes phase colors and cues easier to tell apart for colorblind users, low-vision users, and first-time users who cannot distinguish phase changes quickly enough. Prefer stronger color separation plus non-color cue differences over a generic "colorblind mode" label.
  - **Voice Cues**: optional Audio setting that speaks only phase names (`Inhale`, `Hold`, `Exhale`) for blind users, screen-reader users, or testers who need non-visual guidance. Keep off by default and separate from background sound. Validate human-recorded or very neutral voice treatment before shipping; beta feedback now includes explicit concern that an obviously AI voice could hurt trust.
- Auth/sync provider expansion is done (see the sign-in section above). Any future auth work must keep anonymous local use as the default and must update `/privacy` and `/terms` in the same change.
- Support and privacy contact: since 2026-12-02, Privacy and Terms have their own contact form (Turnstile-protected, delivered by Cloudflare Email Service), and Account links to it. The owner's personal email is no longer in the app.
- Ongoing polish in response to beta feedback.

## Stage 2, Distribution

Reach beyond direct URL sharing.

- Prerequisite (not started): installable PWA basics. The production site has no web app manifest, no `theme-color`, and no service worker. Android install and a Trusted Web Activity both need a manifest (name, icons, `display: standalone`, `start_url`, colors). A TWA also needs Digital Asset Links, and offline breathing needs a service worker.
- Android via Trusted Web Activity (Play Store), after the Garden skin and discoverability work land.
- PWA "Add to Home Screen" hint on iOS already exists as a quiet tip on `/stats` (2026-05-19). Pair it with the manifest/`appleWebApp` metadata so the installed app opens full screen with Exhale's name and colors. No native shell.
- Native iPhone/iOS Store release remains conditional. The current path is PWA-first on iOS because the Apple Developer fee, native shell work, and App Review risk are not justified for Stage 0/1. Revisit a Capacitor iOS shell only if reception, donations, or paid-theme demand clearly justify it.

## Stage 3, Operations And Monetization (conditional)

Only if Stage 0 and Stage 1 reception data justifies. Always preserve a fully featured free version.

Current state: the signed-in Account page already shows premium placeholders (Garden/Lantern/Linen themes marked Premium, a Breathing Pattern Creator, and a disabled Manage Billing control). Subscription status is hard-coded to Free and no purchase path exists. These placeholders are visible only after sign-in.

- Small private admin/support panel, only when Supabase Dashboard plus docs stop being enough. Preferred first version: a custom protected Next.js route backed by Supabase, not Payload. First useful scope: synced-user deletion/support lookup, beta/tester event review, retention/drop-off summaries, and lightweight content management if completion quotes or themes become hard to maintain manually. Revisit Payload only if CMS-style editing grows beyond what a small custom panel should own.
- Donation button/page, with PayPal Business link as the owner-preferred path once the business PayPal account exists. Stripe Payment Link remains a backup if PayPal adds friction. The donation affordance must be quiet, optional, and never appear before the user can start breathing.
- Freemium model exploration for two optional feature classes only: custom breathing patterns and alternative app skins/full UI overhauls. The free app must keep curated breathing patterns, Still Water, local history, sync, and the full breathing session experience. No account, payment, or subscription prompt before breathing.
- Theme-pack purchase option; the Stage 1 skin proposal/build work unlocks this. Paid skins can be aesthetic alternatives, not required accessibility fixes.
- Email marketing readiness for signed-in users, only with explicit opt-in consent. Auth email addresses are not automatically marketing permission. Consent capture exists (`email_update_subscriptions`), but privacy copy, unsubscribe handling, and an email-service decision are still needed before any campaign.
- B2B or therapist licensing, only if a clear customer surfaces.
- LLC formation: Green Phase Software LLC already owns the Vercel team and the Supabase organization (Pro plan). Confirm its readiness to take money before any payment work.

## Stage 4, Scale

Far future. Marketing, partnerships, content. Intentionally undefined until earlier stages produce evidence.

## Deliberately deferred

These have been considered and are not on the active roadmap unless something changes:

- iOS Store deployment. See Stage 2 reasoning.
- Required accounts, required login, or any authentication before breathing. Violates the anonymous-first promise in `PRODUCT.md`.
- Marketing email without explicit consent from the signed-in user.
- Push notifications, social features, streaks-as-pressure. Explicit anti-features in `PRODUCT.md`.
- Health, medical, or therapeutic claims. Exhale teaches a breathing pattern; it does not treat anything.
