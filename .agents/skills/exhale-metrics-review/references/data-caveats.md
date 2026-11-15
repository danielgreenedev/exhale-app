# Exhale Data Caveats

Read before interpreting a metrics review.

## Supabase `app_events`

- Every production visitor gets an anonymous Supabase user, so events cover anonymous use. Localhost uses local-only auth by default and logs nothing.
- One "user" is one browser identity. The same person on two browsers, or after clearing site data, counts twice. A signed-in user keeps one ID across devices.
- `session_started` is logged when guided breathing begins, after the 8-second Settling In. Visits that leave during Settling In without pressing Exit never log a start.
- `resumed: true` marks a restart within the 60-second resume window. The review query counts only fresh starts (`resumed` not true) as sessions.
- `session_exited` is logged only when the user presses Exit. Closing the tab, locking the phone or navigating away logs nothing. So `fresh_starts - completes - exits` roughly counts silent abandonment (approximate, because resumes shift counts).
- Events carry no session id. `first_session.completed` counts an identity's first fresh start as finished when a completion arrives before its next fresh start, or within an hour if there is none. It is an approximation, but a close one, because a completion cannot happen without a start.
- `cohort_start` (in the query's `params` CTE) keeps only identities whose first event is on or after that date. Use it to isolate a recruitment round. People watched before the round started are excluded automatically. Organic new users were near zero in late 2026 (2 in September, 0 in October), so a new cohort is almost all recruits. The owner trying production from a new browser during the round adds a false recruit.
- `median_fraction_done` is `elapsed / duration` at Exit. For a 3-minute Quick session, 0.25 is about 45 seconds.
- Phase names in exit events reflect the rhythm set at the time. `rest` is the post-exhale phase retired on 2026-06-21, so it still appears in older data.
- Rhythm IDs changed meaning over time. Compare rhythms only from 2026-06-22 onward, when Soft (`gentle`), Box (`standard`), Flow (`flow`) and Relax (`box`) took their current form.
- The owner's signed-in account is excluded by email. The owner's anonymous browsers and dev or QA runs on production are not excluded, so May 2026 numbers in particular include owner testing.
- Return use during the beta push (May–June 2026) includes testers who were asked to come back for follow-ups. Unprompted return is better read from months without active recruiting.

## Vercel Web Analytics

- Installed 2026-06-23. There is no data before that.
- "Visitors" are daily hashed identities. A person who returns on another day counts again, so Vercel cannot measure return use. Use `app_events` for that.
- `/game` visitor counts include anyone who opened the session page, including those who left during Settling In.
- It cannot exclude the owner's own visits.
- Visits with an empty referrer are mostly links opened from messaging apps, social in-app browsers, or typed URLs.

## Stage 0 gate wording (as of 2026-11-14)

"Roughly ten testers, mostly target-audience, with at least one signal of return use." Target audience means people who do not normally use self-care apps. The owner tagged the first 22 testers on 2026-11-14 (table under "Audience Tags" in `docs/USER_FEEDBACK.md`), and new testers are tagged at intake. If a tester has no tag, ask the owner rather than guessing. Anonymous `app_events` cannot be linked to tester IDs, so tie data to a group only by `cohort_start`, never to a person.
