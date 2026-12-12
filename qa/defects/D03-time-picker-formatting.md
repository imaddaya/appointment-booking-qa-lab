# D03 · Time picker repeatedly formats the entire candidate list

Observed during the real-life expansion's local QA, before publication. Severity Major; priority P1; fixed and retested.

## Reproduction

1. Sign in as a demo customer with no date selected.
2. Load availability, whose compatibility API returns up to 200 candidate starts across upcoming dates.
3. Select a time, book, reload, and try Reschedule. Also try rapidly changing providers while an availability response is held.

Expected: show one day's start times promptly; changing choices remains responsive; repeated daylight saving labels are disambiguated only within the displayed day.

Actual: the initial UI scanned all candidates for every candidate, creating Intl formatters in both sides of every comparison. This caused tens of thousands of formatting operations per render. It also treated ordinary repeated clock times on different dates as if they were daylight saving duplicates. W01 failed waiting for usable reschedule times (48.7 seconds observed); the slow-response case also timed out during the initial investigation.

## Fix and regression

Filter to the selected/first eligible date, memoize one formatted label per visible slot, and count those labels in a single pass. Preserve AbortController checks and hide stale loading results. Normal dates no longer gain misleading UTC-offset suffixes; genuinely repeated local times retain their offset.

The post-fix browser run passed all 36 checks (W01–W12 across Chromium, Firefox and phone emulation) in 2.2 minutes. The observed phone W01 completed in4.2 seconds. Subsequent full-release results, including added staff/registration cases, are recorded in docs/VERIFICATION.md. These elapsed times are local observations, not a capacity benchmark.

Raw initial/retest logs and traces remain ignored in .local (v2-new-web.log, v2-web-all.log). Traces are not uploaded because sign-in traffic may include local credentials. The fix is in frontend/src/Booking.tsx. Jira onboarding was subsequently completed; see the record below.


## Jira onboarding follow-up · 2026-12-12

[KAN-6](https://imadeddindaya.atlassian.net/browse/KAN-6) was created as a retrospective Bug in QA Testing (KAN). Fresh retests passed33 PostgreSQL/backend cases and9 browser cases (W01/W05/W08 across three projects); evidence was saved and the real To Do → Done transition was verified. [Workflow and provenance](../../docs/JIRA.md) · [Sanitized evidence](../../docs/evidence/jira-verification.json). No earlier Jira history or newly discovered failure is implied.
